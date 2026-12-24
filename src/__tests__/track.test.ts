import { fetchEverything } from '../api';
import { normalize, rupees, totals } from '../money';

const base = { id: '1', updated_at: '2026-01-01T00:00:00Z', occurred_at: '2026-01-01T00:00:00Z' };
const debit = { ...base, direction: 'debit', amount_minor: 1000 };

const reply = (body: object, status = 200) => ({
  ok: status === 200,
  status,
  headers: { get: () => null },
  json: async () => body,
});

test('old and new formats give the same exact amount', () => {
  const old = normalize({ id: '2', txn_time: 1767225600, amount: '516.49', type: 'DR' } as any);
  const fresh = normalize({ ...base, direction: 'debit', amount_minor: 51649 });
  expect(old.paise).toBe(51649);
  expect(fresh.paise).toBe(51649);
});

test('months follow Indian time', () => {
  const item = normalize({ ...debit, occurred_at: '2026-03-31T18:40:00Z' });
  expect(item.month).toBe('2026-04');
});

test('own transfers are neither spent nor earned', () => {
  const item = normalize({ ...debit, counterparty: { type: 'OWN_ACCOUNT' } });
  expect(totals([item])).toEqual({ spend: 0, income: 0 });
});

test('foreign payments use the rupee value', () => {
  expect(normalize({ ...debit, fx: { inr_minor: 86661 } }).paise).toBe(86661);
});

test('rupees use Indian digit grouping', () => {
  expect(rupees(12345678)).toBe('₹1,23,456.78');
});

test('sync removes repeats and deleted records', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(reply({ items: [debit, debit, { ...debit, id: '2' }], next_cursor: null, sync_token: 'a' }))
    .mockResolvedValueOnce(reply({ items: [{ id: '2', deleted: true, updated_at: '2026-02-01T00:00:00Z' }], next_cursor: null, sync_token: 'b' }));
  const result = await fetchEverything('http://test');
  expect(result.transactions.map((t) => t.id)).toEqual(['1']);
});

test('sync retries after a server error', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValueOnce(reply({}, 500))
    .mockResolvedValueOnce(reply({ items: [debit], next_cursor: null, sync_token: 'a' }))
    .mockResolvedValueOnce(reply({ items: [], next_cursor: null, sync_token: 'b' }));
  const result = await fetchEverything('http://test');
  expect(result.transactions).toHaveLength(1);
});

test('a failed sync throws an error', async () => {
  global.fetch = jest.fn().mockResolvedValue(reply({}, 400));
  await expect(fetchEverything('http://test')).rejects.toThrow('HTTP 400');
});
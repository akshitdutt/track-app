import type { Txn } from './api';

// The API sends two record shapes (older and newer). Convert both to one.
export function normalize(t: Txn) {
  const isOld = t.txn_time !== undefined;
  const time = isOld ? t.txn_time * 1000 : Date.parse(t.occurred_at);
  let paise: number = t.fx ? t.fx.inr_minor : t.amount_minor;
  if (isOld) {
    const [whole, fraction = ''] = String(t.amount).split('.');
    paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  }
  return {
    id: t.id,
    time,
    // India is 5 hours 30 minutes ahead of UTC
    month: new Date(time + 330 * 60000).toISOString().slice(0, 7),
    paise,
    isDebit: isOld ? t.type === 'DR' : t.direction === 'debit',
    merchant: String((isOld ? t.merchant_name : t.merchant) ?? 'Unknown'),
    ownTransfer: Boolean(t.linked_account) || t.counterparty?.type === 'OWN_ACCOUNT',
  };
}

export type Item = ReturnType<typeof normalize>;

export function totals(items: Item[]) {
  let spend = 0;
  let income = 0;
  for (const t of items) {
    if (t.ownTransfer) continue;
    if (t.isDebit) spend += t.paise;
    else income += t.paise;
  }
  return { spend, income };
}

export const rupees = (paise: number) =>
  `₹${Math.floor(paise / 100).toLocaleString('en-IN')}.${String(paise % 100).padStart(2, '0')}`;
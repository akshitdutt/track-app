export type Txn = {
  id: string;
  updated_at: string;
  deleted?: boolean;
  [key: string]: any;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string, attempt = 1): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let wait = attempt * 1000;
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) return await res.json();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable) throw Object.assign(new Error(`HTTP ${res.status}`), { final: true });
    const header = Number(res.headers.get('Retry-After'));
    if (header) wait = header * 1000;
    throw new Error(`HTTP ${res.status}`);
  } catch (error: any) {
    if (error.final || attempt >= 4) throw error;
  } finally {
    clearTimeout(timer);
  }
  await sleep(wait);
  return getJson(url, attempt + 1);
}

// Keep only the newest version of each transaction
function merge(map: Map<string, Txn>, items: Txn[]) {
  for (const item of items) {
    const old = map.get(item.id);
        if (!old || !(Date.parse(item.updated_at) < Date.parse(old.updated_at))) {
      map.set(item.id, item);
    }
  }
}

export async function fetchEverything(server: string) {
  const map = new Map<string, Txn>();
  let cursor: string | null = null;
  let token = '';

  do {
    const q: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const page: any = await getJson(`${server}/v1/transactions?limit=100${q}`);
    merge(map, page.items);
    token = page.sync_token;
    cursor = page.next_cursor;
  } while (cursor);

  do {
    const q: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
    const page: any = await getJson(
      `${server}/v1/transactions/changes?since=${encodeURIComponent(token)}&limit=100${q}`
    );
    merge(map, page.items);
    cursor = page.next_cursor;
    if (!cursor) token = page.sync_token;
  } while (cursor);

  const transactions = [...map.values()].filter((t) => !t.deleted);
  return { transactions, token };
}
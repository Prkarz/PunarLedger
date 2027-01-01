import { NetworkError } from './client';
import type { Change, PullResponse, PushOp, PushResponse } from './sync';

const KEY = 'punarledger.mockserver';

interface State {
  seq: number;
  accepted: string[];
  log: { seq: number; change: Change }[];
}

function load(): State {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as State;
  } catch {
    return { seq: 0, accepted: [], log: [] };
  }
}
function save(s: State) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

async function network() {
  if (!navigator.onLine) throw new NetworkError();
  await new Promise((r) => setTimeout(r, 300));
}

function toChanges(op: PushOp): { table: string; row: Record<string, unknown> }[] {
  const p = op.payload as Record<string, unknown> & { items?: Record<string, unknown>[] };
  const { items, ...parent } = p;
  switch (op.type) {
    case 'collection.create':
      return [
        { table: 'collections', row: parent },
        ...(items ?? []).map((row) => ({ table: 'collection_items', row })),
      ];
    case 'sale.create':
      return [
        { table: 'sales', row: parent },
        ...(items ?? []).map((row) => ({ table: 'sale_items', row })),
      ];
    case 'payment.create':
      return [{ table: 'payments', row: p }];
    case 'correction.create':
      return [{ table: 'corrections', row: p }];
    default:
      return [];
  }
}

function validate(op: PushOp): string | null {
  if (toChanges(op).length === 0) return `Unknown op type ${op.type}`;
  const items = (op.payload as { items?: { weight_grams?: number }[] }).items ?? [];
  if (op.type === 'collection.create' && items.some((i) => (i.weight_grams ?? 0) > 1_000_000))
    return 'Weight over 1000 kg (mock rule)';
  return null;
}

export async function mockPush(ops: PushOp[]): Promise<PushResponse> {
  await network();
  const s = load();
  const res: PushResponse = { accepted: [], rejected: [] };

  for (const op of ops) {
    if (s.accepted.includes(op.op_id)) {
      res.accepted.push(op.op_id); // already stored: retries are harmless
      continue;
    }
    const reason = validate(op);
    if (reason) {
      res.rejected.push({ op_id: op.op_id, reason });
      continue;
    }
    for (const c of toChanges(op)) {
      s.seq += 1;
      s.log.push({ seq: s.seq, change: { table: c.table, row: { ...c.row, seq: s.seq } } });
    }
    s.accepted.push(op.op_id);
    res.accepted.push(op.op_id);
  }
  save(s);
  return res;
}

export async function mockPull(since: number, limit: number): Promise<PullResponse> {
  await network();
  const s = load();
  const newer = s.log.filter((e) => e.seq > since);
  const page = newer.slice(0, limit);
  return {
    changes: page.map((e) => e.change),
    next_seq: page.length ? page[page.length - 1].seq : since,
    has_more: newer.length > limit,
  };
}
import { liveQuery } from 'dexie';
import { db } from '../db/schema';
import { getDeviceId } from '../db/repo';
import { pushOps, pullChanges } from '../api/sync';
import { ApiError, NetworkError } from '../api/client';
import { setStatus } from './status';

const PUSH_BATCH = 50;

// Only these tables may be written by a pull
const SYNCED_TABLES = new Set([
  'materials', 'sources', 'recyclers',
  'collections', 'collection_items',
  'sales', 'sale_items', 'payments', 'corrections',
]);

let running = false;
let again = false;

// Safe to call from anywhere, any number of times: runs never overlap,
// and a call during a run makes it go round once more.
export async function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      await runOnce();
    } while (again);
  } finally {
    running = false;
  }
}

async function runOnce() {
  if (!navigator.onLine) {
    setStatus({ state: 'offline', message: 'No connection' });
    return;
  }
  setStatus({ state: 'syncing', message: '' });
  try {
    await push();
    await pull();
    setStatus({ state: 'idle', lastSyncedAt: new Date().toISOString(), message: '' });
  } catch (e) {
    if (e instanceof NetworkError) {
      setStatus({ state: 'offline', message: 'No connection' });
    } else if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      setStatus({ state: 'auth', message: 'Please log in again' });
    } else {
      setStatus({ state: 'error', message: (e as Error).message });
    }
  }
}

// Push: send outbox ops in order. Accepted ops are removed; rejected ops move
// to rejected_ops so they are never retried and never silently lost.
async function push() {
  const device_id = await getDeviceId();
  for (;;) {
    const batch = await db.outbox.orderBy('seq').limit(PUSH_BATCH).toArray();
    if (batch.length === 0) return;

    const res = await pushOps(
      device_id,
      batch.map(({ op_id, type, payload }) => ({ op_id, type, payload }))
    );
    const accepted = new Set(res.accepted);
    const rejected = new Map(res.rejected.map((r) => [r.op_id, r.reason]));
    const now = new Date().toISOString();

    await db.transaction('rw', db.outbox, db.rejected_ops, async () => {
      for (const op of batch) {
        if (accepted.has(op.op_id)) {
          await db.outbox.delete(op.seq!);
        } else if (rejected.has(op.op_id)) {
          await db.rejected_ops.put({
            op_id: op.op_id,
            type: op.type,
            payload: op.payload,
            reason: rejected.get(op.op_id)!,
            rejected_at: now,
          });
          await db.outbox.delete(op.seq!);
        }
      }
    });

    const handled = batch.filter((o) => accepted.has(o.op_id) || rejected.has(o.op_id)).length;
    if (handled === 0) throw new Error('Server gave no answer for the pushed ops');
  }
}

// Pull: apply everything after last_seq. Rows and the new last_seq are saved
// in one transaction, so a crash can never leave them out of step.
async function pull() {
  let since = ((await db.meta.get('last_seq'))?.value as number | undefined) ?? 0;
  for (;;) {
    const res = await pullChanges(since);
    await db.transaction('rw', db.tables, async () => {
      for (const ch of res.changes) {
        if (SYNCED_TABLES.has(ch.table)) await db.table(ch.table).put(ch.row);
      }
      await db.meta.put({ key: 'last_seq', value: res.next_seq });
    });
    since = res.next_seq;
    if (!res.has_more) return;
  }
}

// Start in Layout. Syncs on start, when the network returns, every minute,
// and whenever something new lands in the outbox (i.e. after every save).
export function startAutoSync(): () => void {
  const trigger = () => {
    void syncNow();
  };
  window.addEventListener('online', trigger);
  const timer = window.setInterval(trigger, 60_000);
  const sub = liveQuery(() => db.outbox.count()).subscribe({
    next: (count) => {
      if (count > 0) trigger();
    },
    error: () => {},
  });
  trigger();

  return () => {
    window.removeEventListener('online', trigger);
    window.clearInterval(timer);
    sub.unsubscribe();
  };
}
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './schema';

// IDs are UUIDs, so one set covers collections, sales and payments
export function useVoidedIds() {
  return useLiveQuery(
    async () => new Set((await db.corrections.toArray()).map((c) => c.target_id)),
    []
  );
}
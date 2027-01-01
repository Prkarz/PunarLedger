import { db, type RejectedOp } from '../db/schema';

// The server never accepted a rejected op, so its entry is not part of the
// ledger. Discarding removes the local copy so it can be re-entered correctly.
export async function discardRejected(op: RejectedOp) {
  const p = op.payload as { id: string; items?: { id: string }[] };
  const itemIds = (p.items ?? []).map((i) => i.id);

  await db.transaction(
    'rw',
    [db.collections, db.collection_items, db.sales, db.sale_items,
     db.payments, db.corrections, db.rejected_ops],
    async () => {
      switch (op.type) {
        case 'collection.create':
          await db.collection_items.bulkDelete(itemIds);
          await db.collections.delete(p.id);
          break;
        case 'sale.create':
          await db.sale_items.bulkDelete(itemIds);
          await db.sales.delete(p.id);
          break;
        case 'payment.create':
          await db.payments.delete(p.id);
          break;
        case 'correction.create':
          await db.corrections.delete(p.id);
          break;
      }
      await db.rejected_ops.delete(op.op_id);
    }
  );
}
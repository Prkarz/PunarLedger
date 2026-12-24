import { db } from './schema';
import { computeStock } from '../domain/stock';
import { loadBalances } from './balances';

export async function loadSummary() {
  const [collections, collectionItems, saleItems, corrections, materials, balances, pendingSync] =
    await Promise.all([
      db.collections.toArray(),
      db.collection_items.toArray(),
      db.sale_items.toArray(),
      db.corrections.toArray(),
      db.materials.toArray(),
      loadBalances(),
      db.outbox.count(),
    ]);

  // IDs are UUIDs, so one set covers collections, sales and payments
  const voided = new Set(corrections.map((c) => c.target_id));

  const stock = computeStock({
    collectionItems,
    saleItems,
    voidedCollectionIds: voided,
    voidedSaleIds: voided,
  });

  // Today's collections (device-local midnight onwards), excluding voided ones
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayIds = new Set(
    collections
      .filter((c) => c.collected_at >= startOfToday.toISOString() && !voided.has(c.id))
      .map((c) => c.id)
  );
  const todayByMaterial = new Map<string, number>();
  for (const i of collectionItems) {
    if (todayIds.has(i.collection_id)) {
      todayByMaterial.set(i.material_id, (todayByMaterial.get(i.material_id) ?? 0) + i.weight_grams);
    }
  }

  let totalOutstanding = 0;
  for (const b of balances.values()) {
    if (b.outstanding > 0) totalOutstanding += b.outstanding;
  }

  const sum = (m: Map<string, number>) => [...m.values()].reduce((s, g) => s + g, 0);

  return {
    materials,
    stock,
    todayByMaterial,
    todayTotalGrams: sum(todayByMaterial),
    stockTotalGrams: sum(stock),
    totalOutstanding,
    pendingSync,
  };
}
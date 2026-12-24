import { db } from './schema';
import { computeOutstanding } from '../domain/outstanding';

export async function loadBalances() {
  const [sales, saleItems, payments, corrections] = await Promise.all([
    db.sales.toArray(),
    db.sale_items.toArray(),
    db.payments.toArray(),
    db.corrections.toArray(),
  ]);
  const voided = (table: string) =>
    new Set(corrections.filter((c) => c.target_table === table).map((c) => c.target_id));

  return computeOutstanding({
    sales,
    saleItems,
    payments,
    voidedSaleIds: voided('sales'),
    voidedPaymentIds: voided('payments'),
  });
}
import { lineAmountPaise } from './money';

export interface OutstandingInput {
  sales: { id: string; recycler_id: string }[];
  saleItems: { sale_id: string; weight_grams: number; rate_paise_per_kg: number }[];
  payments: { id: string; recycler_id: string; amount_paise: number }[];
  voidedSaleIds: Set<string>;
  voidedPaymentIds: Set<string>;
}

export interface Balance {
  billed: number;
  paid: number;
  outstanding: number;
}

// Returns paise per recycler_id: billed (sales) minus paid (payments), excluding voided entries
export function computeOutstanding(input: OutstandingInput): Map<string, Balance> {
  const map = new Map<string, Balance>();
  const get = (id: string): Balance => {
    let b = map.get(id);
    if (!b) {
      b = { billed: 0, paid: 0, outstanding: 0 };
      map.set(id, b);
    }
    return b;
  };

  const saleRecycler = new Map(input.sales.map((s) => [s.id, s.recycler_id]));

  for (const i of input.saleItems) {
    if (input.voidedSaleIds.has(i.sale_id)) continue;
    const recyclerId = saleRecycler.get(i.sale_id);
    if (!recyclerId) continue;
    get(recyclerId).billed += lineAmountPaise(i.weight_grams, i.rate_paise_per_kg);
  }
  for (const p of input.payments) {
    if (input.voidedPaymentIds.has(p.id)) continue;
    get(p.recycler_id).paid += p.amount_paise;
  }
  for (const b of map.values()) b.outstanding = b.billed - b.paid;
  return map;
}
export interface StockInput {
  collectionItems: { collection_id: string; material_id: string; weight_grams: number }[];
  saleItems: { sale_id: string; material_id: string; weight_grams: number }[];
  voidedCollectionIds: Set<string>;
  voidedSaleIds: Set<string>;
}

// Returns grams per material_id: collected minus sold, excluding voided entries
export function computeStock(input: StockInput): Map<string, number> {
  const stock = new Map<string, number>();
  const add = (id: string, grams: number) =>
    stock.set(id, (stock.get(id) ?? 0) + grams);

  for (const i of input.collectionItems) {
    if (!input.voidedCollectionIds.has(i.collection_id)) add(i.material_id, i.weight_grams);
  }
  for (const i of input.saleItems) {
    if (!input.voidedSaleIds.has(i.sale_id)) add(i.material_id, -i.weight_grams);
  }
  return stock;
}
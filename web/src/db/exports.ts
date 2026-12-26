import { db } from './schema';
import { loadBalances } from './balances';
import { computeStock } from '../domain/stock';
import { lineAmountPaise } from '../domain/money';
import { gramsToKgDecimal, paiseToDecimal, toCsv } from '../domain/csv';

export interface DateRange {
  from?: string; // YYYY-MM-DD, the phone's local day
  to?: string;   // inclusive
}
export interface CsvFile {
  filename: string;
  csv: string;
}

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
const local = (iso: string) => new Date(iso).toLocaleString('sv-SE'); // 2026-12-26 14:10:20
const file = (name: string, csv: string): CsvFile => ({
  filename: `punarledger-${name}-${today()}.csv`,
  csv,
});

function inRange(r: DateRange) {
  const start = r.from ? new Date(`${r.from}T00:00:00`).toISOString() : '';
  let end = '';
  if (r.to) {
    const d = new Date(`${r.to}T00:00:00`);
    d.setDate(d.getDate() + 1);
    end = d.toISOString();
  }
  return (iso: string) => (!start || iso >= start) && (!end || iso < end);
}

// target_id -> reason. IDs are UUIDs, so one map covers every table.
async function voidReasons() {
  const corrections = await db.corrections.toArray();
  return new Map(corrections.map((c) => [c.target_id, c.reason]));
}

export function downloadCsv({ filename, csv }: CsvFile) {
  // The BOM makes Excel read names in any language correctly
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportStock(): Promise<CsvFile> {
  const [materials, collectionItems, saleItems, voided] = await Promise.all([
    db.materials.orderBy('name').toArray(),
    db.collection_items.toArray(),
    db.sale_items.toArray(),
    voidReasons(),
  ]);
  const ids = new Set(voided.keys());
  const base = { voidedCollectionIds: ids, voidedSaleIds: ids };
  const stock = computeStock({ ...base, collectionItems, saleItems });
  const collected = computeStock({ ...base, collectionItems, saleItems: [] });
  const sold = computeStock({ ...base, collectionItems: [], saleItems }); // sales count as negative

  const rows = materials.map((m) => [
    m.name,
    gramsToKgDecimal(collected.get(m.id) ?? 0),
    gramsToKgDecimal(-(sold.get(m.id) ?? 0)),
    gramsToKgDecimal(stock.get(m.id) ?? 0),
  ]);
  return file('stock', toCsv(['material', 'collected_kg', 'sold_kg', 'stock_kg'], rows));
}

export async function exportBalances(): Promise<CsvFile> {
  const [recyclers, balances] = await Promise.all([
    db.recyclers.orderBy('name').toArray(),
    loadBalances(),
  ]);
  const rows = recyclers.map((r) => {
    const b = balances.get(r.id) ?? { billed: 0, paid: 0, outstanding: 0 };
    return [
      r.name,
      paiseToDecimal(b.billed),
      paiseToDecimal(b.paid),
      paiseToDecimal(b.outstanding),
    ];
  });
  return file(
    'recycler-balances',
    toCsv(['recycler', 'billed_rupees', 'paid_rupees', 'outstanding_rupees'], rows)
  );
}

export async function exportCollections(range: DateRange): Promise<CsvFile> {
  const ok = inRange(range);
  const [collections, items, materials, voided] = await Promise.all([
    db.collections.orderBy('collected_at').toArray(),
    db.collection_items.toArray(),
    db.materials.toArray(),
    voidReasons(),
  ]);
  const material = new Map(materials.map((m) => [m.id, m.name]));
  const itemsOf = new Map<string, typeof items>();
  for (const i of items) itemsOf.set(i.collection_id, [...(itemsOf.get(i.collection_id) ?? []), i]);

  const rows = collections
    .filter((c) => ok(c.collected_at))
    .flatMap((c) =>
      (itemsOf.get(c.id) ?? []).map((i) => [
        c.id,
        local(c.collected_at),
        c.collector_id,
        material.get(i.material_id) ?? i.material_id,
        gramsToKgDecimal(i.weight_grams),
        voided.has(c.id) ? 'voided' : 'active',
        voided.get(c.id) ?? '',
      ])
    );
  return file(
    'collections',
    toCsv(
      ['collection_id', 'collected_at', 'collector_id', 'material', 'weight_kg', 'status', 'void_reason'],
      rows
    )
  );
}

export async function exportSales(range: DateRange): Promise<CsvFile> {
  const ok = inRange(range);
  const [sales, items, materials, recyclers, voided] = await Promise.all([
    db.sales.orderBy('sold_at').toArray(),
    db.sale_items.toArray(),
    db.materials.toArray(),
    db.recyclers.toArray(),
    voidReasons(),
  ]);
  const material = new Map(materials.map((m) => [m.id, m.name]));
  const recycler = new Map(recyclers.map((r) => [r.id, r.name]));
  const itemsOf = new Map<string, typeof items>();
  for (const i of items) itemsOf.set(i.sale_id, [...(itemsOf.get(i.sale_id) ?? []), i]);

  const rows = sales
    .filter((s) => ok(s.sold_at))
    .flatMap((s) =>
      (itemsOf.get(s.id) ?? []).map((i) => [
        s.id,
        local(s.sold_at),
        recycler.get(s.recycler_id) ?? s.recycler_id,
        s.vehicle_no ?? '',
        material.get(i.material_id) ?? i.material_id,
        gramsToKgDecimal(i.weight_grams),
        paiseToDecimal(i.rate_paise_per_kg),
        paiseToDecimal(lineAmountPaise(i.weight_grams, i.rate_paise_per_kg)),
        voided.has(s.id) ? 'voided' : 'active',
        voided.get(s.id) ?? '',
      ])
    );
  return file(
    'sales',
    toCsv(
      ['sale_id', 'sold_at', 'recycler', 'vehicle_no', 'material', 'weight_kg',
       'rate_rupees_per_kg', 'amount_rupees', 'status', 'void_reason'],
      rows
    )
  );
}

export async function exportPayments(range: DateRange): Promise<CsvFile> {
  const ok = inRange(range);
  const [payments, recyclers, voided] = await Promise.all([
    db.payments.orderBy('paid_at').toArray(),
    db.recyclers.toArray(),
    voidReasons(),
  ]);
  const recycler = new Map(recyclers.map((r) => [r.id, r.name]));

  const rows = payments
    .filter((p) => ok(p.paid_at))
    .map((p) => [
      p.id,
      local(p.paid_at),
      recycler.get(p.recycler_id) ?? p.recycler_id,
      paiseToDecimal(p.amount_paise),
      p.mode,
      p.reference,
      voided.has(p.id) ? 'voided' : 'active',
      voided.get(p.id) ?? '',
    ]);
  return file(
    'payments',
    toCsv(
      ['payment_id', 'paid_at', 'recycler', 'amount_rupees', 'mode', 'reference', 'status', 'void_reason'],
      rows
    )
  );
}
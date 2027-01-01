import { db, type Collection, type CollectionItem, type Sale, type SaleItem, type Payment, type Correction } from './schema';
import { newId } from './ids';
import { isValidWeight } from '../domain/weight';

export async function getDeviceId(): Promise<string> {
  const row = await db.meta.get('device_id');
  if (row) return row.value as string;
  const id = newId();
  await db.meta.put({ key: 'device_id', value: id });
  return id;
}

export interface NewCollectionInput {
  enterprise_id: string;
  collector_id: string;
  source_id: string | null;
  items: { material_id: string; weight_grams: number }[];
}

export async function createCollection(input: NewCollectionInput) {
  if (input.items.length === 0) throw new Error('Add at least one item');
  if (!input.items.every((i) => isValidWeight(i.weight_grams)))
    throw new Error('Invalid weight');

  const now = new Date().toISOString();
  const device_id = await getDeviceId();

  const collection: Collection = {
    id: newId(),
    enterprise_id: input.enterprise_id,
    collector_id: input.collector_id,
    source_id: input.source_id,
    collected_at: now,
    device_id,
    created_at: now,
  };
  const items: CollectionItem[] = input.items.map((i) => ({
    id: newId(),
    collection_id: collection.id,
    material_id: i.material_id,
    weight_grams: i.weight_grams,
  }));

  // One transaction: data and outbox entry succeed or fail together
  await db.transaction(
    'rw',
    db.collections, db.collection_items, db.outbox,
    async () => {
      await db.collections.add(collection);
      await db.collection_items.bulkAdd(items);
      await db.outbox.add({
        op_id: newId(),
        type: 'collection.create',
        payload: { ...collection, items },
        created_at: now,
      });
    }
  );
  return collection.id;
}

export interface NewSaleInput {
  enterprise_id: string;
  recycler_id: string;
  vehicle_no: string | null;
  note: string;
  items: { material_id: string; weight_grams: number; rate_paise_per_kg: number }[];
}

export async function createSale(input: NewSaleInput) {
  if (!input.recycler_id) throw new Error('Pick a recycler');
  if (input.items.length === 0) throw new Error('Add at least one item');
  if (
    !input.items.every(
      (i) =>
        isValidWeight(i.weight_grams) &&
        Number.isInteger(i.rate_paise_per_kg) &&
        i.rate_paise_per_kg > 0
    )
  )
    throw new Error('Invalid weight or rate');

  const now = new Date().toISOString();
  const sale: Sale = {
    id: newId(),
    enterprise_id: input.enterprise_id,
    recycler_id: input.recycler_id,
    sold_at: now,
    vehicle_no: input.vehicle_no,
    note: input.note,
  };
  const items: SaleItem[] = input.items.map((i) => ({
    id: newId(),
    sale_id: sale.id,
    material_id: i.material_id,
    weight_grams: i.weight_grams,
    rate_paise_per_kg: i.rate_paise_per_kg,
  }));

  await db.transaction('rw', db.sales, db.sale_items, db.outbox, async () => {
    await db.sales.add(sale);
    await db.sale_items.bulkAdd(items);
    await db.outbox.add({
      op_id: newId(),
      type: 'sale.create',
      payload: { ...sale, items },
      created_at: now,
    });
  });
  return sale.id;
}

export interface NewPaymentInput {
  enterprise_id: string;
  recycler_id: string;
  sale_id: string | null;
  amount_paise: number;
  mode: string;
  reference: string;
}

export async function createPayment(input: NewPaymentInput) {
  if (!input.recycler_id) throw new Error('Pick a recycler');
  if (!Number.isInteger(input.amount_paise) || input.amount_paise <= 0)
    throw new Error('Enter a valid amount');

  const now = new Date().toISOString();
  const payment: Payment = {
    id: newId(),
    enterprise_id: input.enterprise_id,
    recycler_id: input.recycler_id,
    sale_id: input.sale_id,
    amount_paise: input.amount_paise,
    paid_at: now,
    mode: input.mode,
    reference: input.reference,
  };

  await db.transaction('rw', db.payments, db.outbox, async () => {
    await db.payments.add(payment);
    await db.outbox.add({
      op_id: newId(),
      type: 'payment.create',
      payload: payment,
      created_at: now,
    });
  });
  return payment.id;
}

export type VoidTarget = 'collections' | 'sales' | 'payments';

export interface VoidInput {
  enterprise_id: string;
  created_by: string;
  target_table: VoidTarget;
  target_id: string;
  reason: string;
}

export async function voidEntry(input: VoidInput) {
  const reason = input.reason.trim();
  if (!reason) throw new Error('Give a reason');

  const now = new Date().toISOString();
  const correction: Correction = {
    id: newId(),
    enterprise_id: input.enterprise_id,
    target_table: input.target_table,
    target_id: input.target_id,
    reason,
    created_by: input.created_by,
    created_at: now,
  };

  await db.transaction('rw', db.corrections, db.outbox, async () => {
    const existing = await db.corrections.where('target_id').equals(input.target_id).first();
    if (existing) throw new Error('Already voided');
    await db.corrections.add(correction);
    await db.outbox.add({
      op_id: newId(),
      type: 'correction.create',
      payload: correction,
      created_at: now,
    });
  });
}
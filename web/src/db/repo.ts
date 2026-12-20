import { db, type Collection, type CollectionItem } from './schema';
import { newId } from './ids';
import { isValidWeight } from '../domain/weight';

async function getDeviceId(): Promise<string> {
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
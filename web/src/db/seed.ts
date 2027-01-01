import { db } from './schema';

// Dev-only sample data with fixed IDs, so running twice never duplicates.
// Remove once /sync/pull loads real master data.
export async function seedIfEmpty() {
  await db.materials.bulkPut([
    { id: 'seed-mat-pet', name: 'PET bottles', unit_default: 'kg', default_rate_paise: 1500 },
    { id: 'seed-mat-cardboard', name: 'Cardboard', unit_default: 'kg', default_rate_paise: 800 },
    { id: 'seed-mat-newspaper', name: 'Newspaper', unit_default: 'kg', default_rate_paise: 1100 },
    { id: 'seed-mat-iron', name: 'Iron', unit_default: 'kg', default_rate_paise: 3000 },
    { id: 'seed-mat-glass', name: 'Glass', unit_default: 'kg', default_rate_paise: 200 },
  ]);
  await db.recyclers.bulkPut([
    { id: 'seed-rec-sharma', name: 'Sharma Recyclers', phone: '9000000001' },
    { id: 'seed-rec-greenloop', name: 'Green Loop Traders', phone: '9000000002' },
  ]);
  await db.sources.bulkPut([
    { id: 'seed-src-market', name: 'Main Market shops', type: 'shop', address: 'Main Market' },
    { id: 'seed-src-ward', name: 'Ward households', type: 'household', address: 'Ward lanes' },
  ]);
}
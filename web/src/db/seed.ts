import { db } from './schema';
import { newId } from './ids';

// Dev-only: gives screens something to show before sync exists.
// Remove this once /sync/pull loads real master data, or you'll get duplicates.
export async function seedIfEmpty() {
  if ((await db.materials.count()) > 0) return;

  await db.materials.bulkAdd([
    { id: newId(), name: 'PET bottles', unit_default: 'kg', default_rate_paise: 1500 },
    { id: newId(), name: 'Cardboard', unit_default: 'kg', default_rate_paise: 800 },
    { id: newId(), name: 'Newspaper', unit_default: 'kg', default_rate_paise: 1100 },
    { id: newId(), name: 'Iron', unit_default: 'kg', default_rate_paise: 3000 },
    { id: newId(), name: 'Glass', unit_default: 'kg', default_rate_paise: 200 },
  ]);
  await db.recyclers.bulkAdd([
    { id: newId(), name: 'Sharma Recyclers', phone: '9000000001' },
    { id: newId(), name: 'Green Loop Traders', phone: '9000000002' },
  ]);
}
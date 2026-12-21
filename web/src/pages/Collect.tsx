import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { createCollection } from '../db/repo';
import { kgToGrams, formatKg, isValidWeight } from '../domain/weight';

// TODO: replace with real values from the logged-in session
const DEV_ENTERPRISE_ID = 'dev-enterprise';
const DEV_COLLECTOR_ID = 'dev-collector';

interface Row {
  material_id: string;
  weight_grams: number;
}

export default function Collect() {
  const materials = useLiveQuery(() => db.materials.toArray(), []);
  const recent = useLiveQuery(async () => {
    const cols = await db.collections.orderBy('collected_at').reverse().limit(10).toArray();
    return Promise.all(
      cols.map(async (c) => {
        const items = await db.collection_items.where('collection_id').equals(c.id).toArray();
        return { ...c, items, totalGrams: items.reduce((s, i) => s + i.weight_grams, 0) };
      })
    );
  }, []);

  const [materialId, setMaterialId] = useState<string>('');
  const [kg, setKg] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');

  const nameOf = (id: string) => materials?.find((m) => m.id === id)?.name ?? '?';

  function addRow() {
    const grams = kgToGrams(Number(kg));
    if (!materialId) return setError('Pick a material');
    if (!isValidWeight(grams)) return setError('Enter a valid weight (up to 5000 kg)');
    setError('');
    setRows([...rows, { material_id: materialId, weight_grams: grams }]);
    setKg('');
  }

  async function save() {
    try {
      await createCollection({
        enterprise_id: DEV_ENTERPRISE_ID,
        collector_id: DEV_COLLECTOR_ID,
        source_id: null,
        items: rows,
      });
      setRows([]);
      setMaterialId('');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const total = rows.reduce((s, r) => s + r.weight_grams, 0);

  return (
    <div>
      <h2>New collection</h2>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {materials?.map((m) => (
          <button
            key={m.id}
            onClick={() => setMaterialId(m.id)}
            style={{
              padding: '14px 16px',
              fontWeight: materialId === m.id ? 700 : 400,
              outline: materialId === m.id ? '3px solid #646cff' : 'none',
            }}
          >
            {m.name}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input
          type="number"
          inputMode="decimal"
          placeholder="Weight (kg)"
          value={kg}
          onChange={(e) => setKg(e.target.value)}
          style={{ flex: 1, padding: 12 }}
        />
        <button onClick={addRow} style={{ padding: '12px 20px' }}>Add</button>
      </div>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {rows.length > 0 && (
        <>
          <ul>
            {rows.map((r, i) => (
              <li key={i}>
                {nameOf(r.material_id)}: {formatKg(r.weight_grams)}{' '}
                <button onClick={() => setRows(rows.filter((_, j) => j !== i))}>remove</button>
              </li>
            ))}
          </ul>
          <p><strong>Total: {formatKg(total)}</strong></p>
          <button onClick={save} style={{ padding: '14px 24px', width: '100%' }}>
            Save collection
          </button>
        </>
      )}

      <h3 style={{ marginTop: 24 }}>Recent</h3>
      <ul>
        {recent?.map((c) => (
          <li key={c.id}>
            <strong>{new Date(c.collected_at).toLocaleTimeString()}</strong>
            <ul>
              {c.items.map((i) => (
                <li key={i.id}>
                  {nameOf(i.material_id)}: {formatKg(i.weight_grams)}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
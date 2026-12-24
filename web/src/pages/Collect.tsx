import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import { db } from '../db/schema';
import { createCollection, voidEntry } from '../db/repo';
import { useVoidedIds } from '../db/voided';
import { kgToGrams, formatKg, isValidWeight } from '../domain/weight';

interface Row {
  material_id: string;
  weight_grams: number;
}

export default function Collect() {
  const { session } = useAuth();
  const voided = useVoidedIds();
  const canVoid = session?.user.role !== 'collector';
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
    if (!session) return;
    try {
      await createCollection({
        enterprise_id: session.user.enterprise_id,
        collector_id: session.user.id,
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

  async function voidIt(id: string) {
    if (!session) return;
    const reason = window.prompt('Reason for voiding this collection?');
    if (!reason) return;
    try {
      await voidEntry({
        enterprise_id: session.user.enterprise_id,
        created_by: session.user.id,
        target_table: 'collections',
        target_id: id,
        reason,
      });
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
        {recent?.map((c) => {
          const isVoided = voided?.has(c.id);
          return (
            <li key={c.id} style={{ opacity: isVoided ? 0.5 : 1 }}>
              <strong style={{ textDecoration: isVoided ? 'line-through' : 'none' }}>
                {new Date(c.collected_at).toLocaleTimeString()}
              </strong>
              {isVoided && ' (voided)'}
              {canVoid && !isVoided && (
                <>{' '}<button onClick={() => voidIt(c.id)}>Void</button></>
              )}
              <ul>
                {c.items.map((i) => (
                  <li key={i.id}>
                    {nameOf(i.material_id)}: {formatKg(i.weight_grams)}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
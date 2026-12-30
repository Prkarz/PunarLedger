import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import VoidDialog from '../components/VoidDialog';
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
  const sources = useLiveQuery(() => db.sources.toArray(), []);

  const [limit, setLimit] = useState(10);
  const recentData = useLiveQuery(async () => {
    const found = await db.collections.orderBy('collected_at').reverse().limit(limit + 1).toArray();
    const rows = await Promise.all(
      found.slice(0, limit).map(async (c) => {
        const items = await db.collection_items.where('collection_id').equals(c.id).toArray();
        return { ...c, items };
      })
    );
    return { rows, hasMore: found.length > limit };
  }, [limit]);
  const recent = recentData?.rows;

  const [materialId, setMaterialId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [kg, setKg] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [voidId, setVoidId] = useState<string | null>(null);

  const nameOf = (id: string) => materials?.find((m) => m.id === id)?.name ?? '?';
  const sourceName = (id: string) => sources?.find((s) => s.id === id)?.name ?? '?';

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
        source_id: sourceId || null,
        items: rows,
      });
      setRows([]);
      setMaterialId('');
      setSourceId('');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirmVoid(reason: string) {
    if (!session || !voidId) return;
    await voidEntry({
      enterprise_id: session.user.enterprise_id,
      created_by: session.user.id,
      target_table: 'collections',
      target_id: voidId,
      reason,
    });
    setVoidId(null);
  }

  const total = rows.reduce((s, r) => s + r.weight_grams, 0);

  return (
    <div>
      <h2>New collection</h2>

      <select
        value={sourceId}
        onChange={(e) => setSourceId(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12 }}
      >
        <option value="">Source (optional)</option>
        {sources?.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>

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
      {recent?.length === 0 && <p style={{ opacity: 0.7 }}>No collections yet.</p>}
      <ul>
        {recent?.map((c) => {
          const isVoided = voided?.has(c.id);
          return (
            <li key={c.id} style={{ opacity: isVoided ? 0.5 : 1 }}>
              <strong style={{ textDecoration: isVoided ? 'line-through' : 'none' }}>
                {new Date(c.collected_at).toLocaleString()}
              </strong>
              {c.source_id && ` · ${sourceName(c.source_id)}`}
              {isVoided && ' (voided)'}
              {canVoid && !isVoided && (
                <>{' '}<button onClick={() => setVoidId(c.id)}>Void</button></>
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
      {recentData?.hasMore && (
        <button onClick={() => setLimit(limit + 10)} style={{ padding: '10px 16px' }}>
          Show more
        </button>
      )}

      {voidId && (
        <VoidDialog
          title="Void this collection?"
          onConfirm={confirmVoid}
          onCancel={() => setVoidId(null)}
        />
      )}
    </div>
  );
}
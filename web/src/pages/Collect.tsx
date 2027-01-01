import { useState, type CSSProperties } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import Icon from '../components/Icon';
import VoidDialog from '../components/VoidDialog';
import { db } from '../db/schema';
import { createCollection, voidEntry } from '../db/repo';
import { useVoidedIds } from '../db/voided';
import { formatWhen } from '../domain/format';
import { materialColor } from '../domain/materialColor';
import { kgToGrams, formatKg, isValidWeight } from '../domain/weight';

interface Row {
  material_id: string;
  weight_grams: number;
}

const mat = (name: string) => ({ '--mat': materialColor(name) }) as CSSProperties;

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

  const selected = materials?.find((m) => m.id === materialId);
  const nameOf = (id: string) => materials?.find((m) => m.id === id)?.name ?? '?';
  const sourceName = (id: string) => sources?.find((s) => s.id === id)?.name ?? '?';

  function addRow() {
    const grams = kgToGrams(Number(kg));
    if (!materialId) return setError('Pick a material first');
    if (!isValidWeight(grams)) return setError('Enter a weight above 0 and up to 5000 kg');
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
      <div className="page-head">
        <h2>New collection</h2>
      </div>

      <label className="field">
        <span>Source (optional)</span>
        <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
          <option value="">No source</option>
          {sources?.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>

      <div className="tile-grid">
        {materials?.map((m) => (
          <button
            key={m.id}
            className="tile"
            style={mat(m.name)}
            aria-pressed={materialId === m.id}
            onClick={() => setMaterialId(m.id)}
          >
            {m.name}
          </button>
        ))}
      </div>

      <div className="stage" style={selected ? mat(selected.name) : undefined}>
        <div className="stage-title">
          {selected ? (
            <>
              <i />
              {selected.name}
            </>
          ) : (
            'Pick a material above'
          )}
        </div>
        <div className="stage-input">
          <input
            aria-label="Weight in kilograms"
            type="number"
            inputMode="decimal"
            placeholder="0"
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addRow();
            }}
          />
          <span>kg</span>
        </div>
        <button className="btn-primary btn-block" onClick={addRow}>
          Add to list
        </button>
      </div>

      {error && <p className="notice bad" role="alert">{error}</p>}

      {rows.length > 0 && (
        <>
          <ul className="rows">
            {rows.map((r, i) => (
              <li key={i} style={mat(nameOf(r.material_id))}>
                <span className="swatch" />
                <span className="grow">{nameOf(r.material_id)}</span>
                <span className="num">{formatKg(r.weight_grams)}</span>
                <button
                  className="icon-btn"
                  aria-label={`Remove ${nameOf(r.material_id)}`}
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                >
                  <Icon name="x" />
                </button>
              </li>
            ))}
          </ul>
          <div className="total">
            <span>Total</span>
            <strong>{formatKg(total)}</strong>
          </div>
          <button className="btn-primary btn-block" onClick={save}>
            Save collection
          </button>
        </>
      )}

      <h3>Recent collections</h3>
      {recent?.length === 0 && (
        <p className="empty">No collections yet. Pick a material above to record the first one.</p>
      )}
      <ul className="history">
        {recent?.map((c) => {
          const isVoided = voided?.has(c.id);
          return (
            <li key={c.id} className={isVoided ? 'voided' : undefined}>
              <div className="history-head">
                <span className="when">{formatWhen(c.collected_at)}</span>
                {c.source_id && <span className="src">{sourceName(c.source_id)}</span>}
                {isVoided && <span className="badge">Voided</span>}
                {canVoid && !isVoided && (
                  <button className="btn-small spacer" onClick={() => setVoidId(c.id)}>
                    Void
                  </button>
                )}
              </div>
              <div className="chips">
                {c.items.map((i) => (
                  <span key={i.id} className="chip" style={mat(nameOf(i.material_id))}>
                    <i />
                    {nameOf(i.material_id)} {formatKg(i.weight_grams)}
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {recentData?.hasMore && (
        <button onClick={() => setLimit(limit + 10)} style={{ marginTop: 12 }}>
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
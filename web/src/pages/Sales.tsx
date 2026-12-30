import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import VoidDialog from '../components/VoidDialog';
import { db } from '../db/schema';
import { createSale, voidEntry } from '../db/repo';
import { useVoidedIds } from '../db/voided';
import { computeStock } from '../domain/stock';
import { kgToGrams, formatKg, isValidWeight } from '../domain/weight';
import { rupeesToPaise, formatRupees, lineAmountPaise } from '../domain/money';

interface Row {
  material_id: string;
  weight_grams: number;
  rate_paise_per_kg: number;
}

export default function Sales() {
  const { session } = useAuth();
  const voided = useVoidedIds();
  const materials = useLiveQuery(() => db.materials.toArray(), []);
  const recyclers = useLiveQuery(() => db.recyclers.toArray(), []);

  const stock = useLiveQuery(async () => {
    const [collectionItems, saleItems, corrections] = await Promise.all([
      db.collection_items.toArray(),
      db.sale_items.toArray(),
      db.corrections.toArray(),
    ]);
    const voidedIds = (table: string) =>
      new Set(corrections.filter((c) => c.target_table === table).map((c) => c.target_id));
    return computeStock({
      collectionItems,
      saleItems,
      voidedCollectionIds: voidedIds('collections'),
      voidedSaleIds: voidedIds('sales'),
    });
  }, []);

  const [limit, setLimit] = useState(10);
  const recentData = useLiveQuery(async () => {
    const found = await db.sales.orderBy('sold_at').reverse().limit(limit + 1).toArray();
    const rows = await Promise.all(
      found.slice(0, limit).map(async (s) => {
        const items = await db.sale_items.where('sale_id').equals(s.id).toArray();
        const total = items.reduce(
          (sum, i) => sum + lineAmountPaise(i.weight_grams, i.rate_paise_per_kg),
          0
        );
        return { ...s, items, total };
      })
    );
    return { rows, hasMore: found.length > limit };
  }, [limit]);
  const recent = recentData?.rows;

  const [recyclerId, setRecyclerId] = useState('');
  const [materialId, setMaterialId] = useState('');
  const [kg, setKg] = useState('');
  const [rateRupees, setRateRupees] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [voidId, setVoidId] = useState<string | null>(null);

  const materialName = (id: string) => materials?.find((m) => m.id === id)?.name ?? '?';
  const recyclerName = (id: string) => recyclers?.find((r) => r.id === id)?.name ?? '?';

  function pickMaterial(id: string) {
    setMaterialId(id);
    const m = materials?.find((x) => x.id === id);
    if (m) setRateRupees(String(m.default_rate_paise / 100));
  }

  function addRow() {
    const grams = kgToGrams(Number(kg));
    const ratePaise = rupeesToPaise(Number(rateRupees));
    if (!materialId) return setError('Pick a material');
    if (!isValidWeight(grams)) return setError('Enter a valid weight (up to 5000 kg)');
    if (!(ratePaise > 0)) return setError('Enter a rate per kg');

    const alreadyInSale = rows
      .filter((r) => r.material_id === materialId)
      .reduce((s, r) => s + r.weight_grams, 0);
    const available = (stock?.get(materialId) ?? 0) - alreadyInSale;
    if (grams > available)
      return setError(`Only ${formatKg(Math.max(available, 0))} of this in stock`);

    setError('');
    setRows([...rows, { material_id: materialId, weight_grams: grams, rate_paise_per_kg: ratePaise }]);
    setKg('');
  }

  async function save() {
    if (!session) return;
    try {
      await createSale({
        enterprise_id: session.user.enterprise_id,
        recycler_id: recyclerId,
        vehicle_no: null,
        note: '',
        items: rows,
      });
      setRows([]);
      setMaterialId('');
      setRateRupees('');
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
      target_table: 'sales',
      target_id: voidId,
      reason,
    });
    setVoidId(null);
  }

  const total = rows.reduce(
    (s, r) => s + lineAmountPaise(r.weight_grams, r.rate_paise_per_kg),
    0
  );

  return (
    <div>
      <h2>New sale</h2>

      <select
        value={recyclerId}
        onChange={(e) => setRecyclerId(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12 }}
      >
        <option value="">Select recycler</option>
        {recyclers?.map((r) => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
      </select>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {materials?.map((m) => (
          <button
            key={m.id}
            onClick={() => pickMaterial(m.id)}
            style={{
              padding: '14px 16px',
              fontWeight: materialId === m.id ? 700 : 400,
              outline: materialId === m.id ? '3px solid #646cff' : 'none',
            }}
          >
            {m.name}
            {stock ? ` (${formatKg(stock.get(m.id) ?? 0)})` : ''}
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
        <input
          type="number"
          inputMode="decimal"
          placeholder="Rate ₹/kg"
          value={rateRupees}
          onChange={(e) => setRateRupees(e.target.value)}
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
                {materialName(r.material_id)}: {formatKg(r.weight_grams)} @ {formatRupees(r.rate_paise_per_kg)}/kg
                {' = '}
                {formatRupees(lineAmountPaise(r.weight_grams, r.rate_paise_per_kg))}{' '}
                <button onClick={() => setRows(rows.filter((_, j) => j !== i))}>remove</button>
              </li>
            ))}
          </ul>
          <p><strong>Total: {formatRupees(total)}</strong></p>
          <button onClick={save} style={{ padding: '14px 24px', width: '100%' }}>
            Save sale
          </button>
        </>
      )}

      <h3 style={{ marginTop: 24 }}>Recent sales</h3>
      {recent?.length === 0 && <p style={{ opacity: 0.7 }}>No sales yet.</p>}
      <ul>
        {recent?.map((s) => {
          const isVoided = voided?.has(s.id);
          return (
            <li key={s.id} style={{ opacity: isVoided ? 0.5 : 1 }}>
              <strong style={{ textDecoration: isVoided ? 'line-through' : 'none' }}>
                {new Date(s.sold_at).toLocaleString()}: {recyclerName(s.recycler_id)} ({formatRupees(s.total)})
              </strong>
              {isVoided && ' (voided)'}
              {!isVoided && (
                <>{' '}<button onClick={() => setVoidId(s.id)}>Void</button></>
              )}
              <ul>
                {s.items.map((i) => (
                  <li key={i.id}>
                    {materialName(i.material_id)}: {formatKg(i.weight_grams)} @ {formatRupees(i.rate_paise_per_kg)}/kg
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
          title="Void this sale?"
          onConfirm={confirmVoid}
          onCancel={() => setVoidId(null)}
        />
      )}
    </div>
  );
}
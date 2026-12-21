import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { computeStock } from '../domain/stock';
import { formatKg } from '../domain/weight';

export default function Stock() {
  const data = useLiveQuery(async () => {
    const [materials, collectionItems, saleItems, corrections] = await Promise.all([
      db.materials.toArray(),
      db.collection_items.toArray(),
      db.sale_items.toArray(),
      db.corrections.toArray(),
    ]);
    const voided = (table: string) =>
      new Set(corrections.filter((c) => c.target_table === table).map((c) => c.target_id));

    const stock = computeStock({
      collectionItems,
      saleItems,
      voidedCollectionIds: voided('collections'),
      voidedSaleIds: voided('sales'),
    });
    return { materials, stock };
  }, []);

  if (!data) return <p>Loading…</p>;

  return (
    <div>
      <h2>Stock</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {data.materials.map((m) => {
            const grams = data.stock.get(m.id) ?? 0;
            return (
              <tr key={m.id} style={{ borderBottom: '1px solid #444' }}>
                <td style={{ padding: '10px 0' }}>{m.name}</td>
                <td style={{ textAlign: 'right', color: grams < 0 ? 'crimson' : undefined }}>
                  {formatKg(grams)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
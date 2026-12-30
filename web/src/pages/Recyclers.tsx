import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { loadBalances } from '../db/balances';
import { formatRupees } from '../domain/money';

export default function Recyclers() {
  const recyclers = useLiveQuery(() => db.recyclers.orderBy('name').toArray(), []);
  const balances = useLiveQuery(() => loadBalances(), []);

  if (!recyclers || !balances) return <p>Loading…</p>;

  return (
    <div>
      <h2>Recyclers</h2>
      {recyclers.length === 0 && <p style={{ opacity: 0.7 }}>No recyclers yet.</p>}

      <div style={{ display: 'grid', gap: 8 }}>
        {recyclers.map((r) => {
          const b = balances.get(r.id) ?? { billed: 0, paid: 0, outstanding: 0 };
          const isAdvance = b.outstanding < 0;
          return (
            <div
              key={r.id}
              style={{ border: '1px solid var(--line)', borderRadius: 8, padding: 12 }}
            >
              <strong>{r.name}</strong>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginTop: 6,
                }}
              >
                <span>{isAdvance ? 'Advance' : 'Outstanding'}</span>
                <strong
                  style={{
                    fontSize: 18,
                    color: b.outstanding > 0 ? 'orange' : undefined,
                  }}
                >
                  {formatRupees(Math.abs(b.outstanding))}
                </strong>
              </div>
              <div style={{ fontSize: 13, opacity: 0.75, marginTop: 4 }}>
                Billed {formatRupees(b.billed)} · Paid {formatRupees(b.paid)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
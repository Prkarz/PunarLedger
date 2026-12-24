import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { loadBalances } from '../db/balances';
import { formatRupees } from '../domain/money';

export default function Recyclers() {
  const recyclers = useLiveQuery(() => db.recyclers.toArray(), []);
  const balances = useLiveQuery(() => loadBalances(), []);

  if (!recyclers || !balances) return <p>Loading…</p>;

  return (
    <div>
      <h2>Recyclers</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ textAlign: 'right', borderBottom: '1px solid #444' }}>
            <th style={{ textAlign: 'left' }}>Name</th>
            <th>Billed</th>
            <th>Paid</th>
            <th>Outstanding</th>
          </tr>
        </thead>
        <tbody>
          {recyclers.map((r) => {
            const b = balances.get(r.id) ?? { billed: 0, paid: 0, outstanding: 0 };
            return (
              <tr key={r.id} style={{ textAlign: 'right', borderBottom: '1px solid #444' }}>
                <td style={{ textAlign: 'left', padding: '10px 0' }}>{r.name}</td>
                <td>{formatRupees(b.billed)}</td>
                <td>{formatRupees(b.paid)}</td>
                <td style={{ color: b.outstanding > 0 ? 'orange' : undefined, fontWeight: 700 }}>
                  {formatRupees(b.outstanding)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadSummary } from '../db/summary';
import { formatKg } from '../domain/weight';
import { formatRupees } from '../domain/money';

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ flex: '1 1 140px', border: '1px solid #444', borderRadius: 8, padding: 12 }}>
      <div style={{ fontSize: 13, opacity: 0.7 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

export default function Dashboard() {
  const s = useLiveQuery(() => loadSummary(), []);
  if (!s) return <p>Loading…</p>;

  return (
    <div>
      <h2>Dashboard</h2>
      <p><Link to="/export">Export data (CSV)</Link></p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <Card label="Collected today" value={formatKg(s.todayTotalGrams)} />
        <Card label="Total in stock" value={formatKg(s.stockTotalGrams)} />
        <Card label="Owed by recyclers" value={formatRupees(s.totalOutstanding)} />
        <Card label="Waiting to sync" value={String(s.pendingSync)} />
      </div>

      <h3>By material</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ textAlign: 'right', borderBottom: '1px solid #444' }}>
            <th style={{ textAlign: 'left' }}>Material</th>
            <th>Today</th>
            <th>In stock</th>
          </tr>
        </thead>
        <tbody>
          {s.materials.map((m) => (
            <tr key={m.id} style={{ textAlign: 'right', borderBottom: '1px solid #444' }}>
              <td style={{ textAlign: 'left', padding: '10px 0' }}>{m.name}</td>
              <td>{formatKg(s.todayByMaterial.get(m.id) ?? 0)}</td>
              <td style={{ color: (s.stock.get(m.id) ?? 0) < 0 ? 'crimson' : undefined }}>
                {formatKg(s.stock.get(m.id) ?? 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
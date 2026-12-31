import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadSummary } from '../db/summary';
import { materialColor } from '../domain/materialColor';
import { formatRupees } from '../domain/money';
import { formatKg } from '../domain/weight';

const mat = (name: string) => ({ '--mat': materialColor(name) }) as CSSProperties;
const kgBig = (grams: number) =>
  (grams / 1000).toLocaleString('en-IN', { maximumFractionDigits: 1 });

export default function Dashboard() {
  const s = useLiveQuery(() => loadSummary(), []);
  if (!s) return <p>Loading…</p>;

  const byStock = [...s.materials].sort(
    (a, b) => (s.stock.get(b.id) ?? 0) - (s.stock.get(a.id) ?? 0)
  );
  const inStock = byStock.filter((m) => (s.stock.get(m.id) ?? 0) > 0);
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div>
      <div className="page-head">
        <h2>Dashboard</h2>
        <p>{dateLabel}</p>
      </div>

      <div className="figures">
        <div className="figure">
          <div className="figure-label">Collected today</div>
          <div className="figure-value">
            {kgBig(s.todayTotalGrams)}
            <small>kg</small>
          </div>
        </div>
        <div className="figure">
          <div className="figure-label">In stock</div>
          <div className="figure-value">
            {kgBig(s.stockTotalGrams)}
            <small>kg</small>
          </div>
        </div>
      </div>

      {inStock.length > 0 ? (
        <div className="mix" role="img" aria-label="Share of stock by material">
          {inStock.map((m) => (
            <span
              key={m.id}
              title={m.name}
              style={{ ...mat(m.name), flex: s.stock.get(m.id) ?? 0 }}
            />
          ))}
        </div>
      ) : (
        <p className="empty">No stock yet. Record a collection to see it here.</p>
      )}

      <div className="mrow head">
        <span>Material</span>
        <span className="col">Today</span>
        <span className="col">In stock</span>
      </div>
      {byStock.map((m) => {
        const stock = s.stock.get(m.id) ?? 0;
        return (
          <div className="mrow" key={m.id} style={mat(m.name)}>
            <span className="name">
              <span className="swatch" />
              {m.name}
            </span>
            <span className="col num">{formatKg(s.todayByMaterial.get(m.id) ?? 0)}</span>
            <span className={`col num${stock < 0 ? ' neg' : ''}`}>{formatKg(stock)}</span>
          </div>
        );
      })}

      <Link to="/recyclers" className="owed">
        <span>
          Owed by recyclers
          <small>See who owes what</small>
        </span>
        <strong>{formatRupees(s.totalOutstanding)}</strong>
      </Link>

      <p className="hint">
        {s.pendingSync > 0
          ? `${s.pendingSync} ${s.pendingSync === 1 ? 'entry is' : 'entries are'} waiting to sync.`
          : 'Nothing is waiting to sync.'}{' '}
        <Link to="/export">Export data as CSV</Link>
      </p>
    </div>
  );
}
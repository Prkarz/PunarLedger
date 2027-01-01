import { useState } from 'react';
import {
  downloadCsv,
  exportBalances,
  exportCollections,
  exportPayments,
  exportSales,
  exportStock,
  type CsvFile,
  type DateRange,
} from '../db/exports';

export default function Export() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  const range: DateRange = { from, to };

  async function run(make: () => Promise<CsvFile>) {
    if (from && to && from > to) return setError('The "from" date is after the "to" date');
    try {
      downloadCsv(await make());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const btn = { padding: '14px 16px', width: '100%', marginBottom: 8 } as const;

  return (
    <div>
      <h2>Export data (CSV)</h2>
      <p style={{ opacity: 0.7 }}>
        Exports what is stored on this device. Voided entries are included and marked.
      </p>

      <h3>As of now</h3>
      <button style={btn} onClick={() => run(exportStock)}>Stock per material</button>
      <button style={btn} onClick={() => run(exportBalances)}>Recycler balances</button>

      <h3 style={{ marginTop: 24 }}>By date range</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <label style={{ flex: 1 }}>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            style={{ width: '100%', padding: 10, boxSizing: 'border-box' }}
          />
        </label>
        <label style={{ flex: 1 }}>
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            style={{ width: '100%', padding: 10, boxSizing: 'border-box' }}
          />
        </label>
      </div>
      <p style={{ opacity: 0.7, marginTop: 0 }}>Leave both empty to export everything.</p>

      <button style={btn} onClick={() => run(() => exportCollections(range))}>Collections</button>
      <button style={btn} onClick={() => run(() => exportSales(range))}>Sales</button>
      <button style={btn} onClick={() => run(() => exportPayments(range))}>Payments</button>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </div>
  );
}
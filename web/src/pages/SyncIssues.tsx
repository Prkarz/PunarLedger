import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { discardRejected } from '../sync/rejected';

export default function SyncIssues() {
  const ops = useLiveQuery(
    () => db.rejected_ops.orderBy('rejected_at').reverse().toArray(),
    []
  );
  if (!ops) return <p>Loading…</p>;

  return (
    <div>
      <h2>Sync issues</h2>
      {ops.length === 0 && <p>Nothing was rejected. All good.</p>}
      <ul>
        {ops.map((op) => (
          <li key={op.op_id} style={{ marginBottom: 16 }}>
            <strong>{op.type}</strong> · {new Date(op.rejected_at).toLocaleString()}
            <div style={{ color: 'crimson' }}>{op.reason}</div>
            <details>
              <summary>Details</summary>
              <pre style={{ overflowX: 'auto' }}>{JSON.stringify(op.payload, null, 2)}</pre>
            </details>
            <button
              onClick={() => {
                if (window.confirm('Remove this entry from this device? You can then enter it again correctly.'))
                  void discardRejected(op);
              }}
            >
              Discard
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
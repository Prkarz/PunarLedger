import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../db/schema';
import { syncNow } from '../sync/engine';
import { useSyncStatus } from '../sync/status';

export default function SyncBadge() {
  const status = useSyncStatus();
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);
  const rejected = useLiveQuery(() => db.rejected_ops.count(), [], 0);

  let label: string;
  switch (status.state) {
    case 'syncing': label = 'Syncing…'; break;
    case 'offline': label = `Offline${pending ? `, ${pending} waiting` : ''}`; break;
    case 'auth': label = 'Log in again to sync'; break;
    case 'error': label = `Sync error: ${status.message}`; break;
    default: label = pending > 0 ? `${pending} waiting` : 'Synced';
  }

  return (
    <span style={{ fontSize: 13 }}>
      {label}{' '}
      <button onClick={() => void syncNow()} disabled={status.state === 'syncing'}>
        Sync now
      </button>
      {rejected > 0 && (
        <>
          {' '}
          <Link to="/sync" style={{ color: 'orange' }}>⚠ {rejected} rejected</Link>
        </>
      )}
    </span>
  );
}
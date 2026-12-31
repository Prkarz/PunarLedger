import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { syncNow } from '../sync/engine';
import { useSyncStatus } from '../sync/status';

export default function SyncBadge() {
  const status = useSyncStatus();
  const pending = useLiveQuery(() => db.outbox.count(), [], 0);

  let label: string;
  let tone: 'ok' | 'wait' | 'bad' | 'off';
  switch (status.state) {
    case 'syncing':
      label = 'Syncing';
      tone = 'wait';
      break;
    case 'offline':
      label = pending ? `Offline (${pending})` : 'Offline';
      tone = 'off';
      break;
    case 'auth':
      label = 'Log in again';
      tone = 'bad';
      break;
    case 'error':
      label = 'Sync problem';
      tone = 'bad';
      break;
    default:
      label = pending > 0 ? `${pending} waiting` : 'Synced';
      tone = pending > 0 ? 'wait' : 'ok';
  }

  return (
    <button
      className="pill"
      onClick={() => void syncNow()}
      disabled={status.state === 'syncing'}
      title="Sync now"
      aria-label={`${label}. Tap to sync now.`}
    >
      <span className={`dot ${tone}${status.state === 'syncing' ? ' pulse' : ''}`} />
      {label}
    </button>
  );
}
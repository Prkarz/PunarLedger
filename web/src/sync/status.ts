import { useSyncExternalStore } from 'react';

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'auth';

export interface SyncStatus {
  state: SyncState;
  lastSyncedAt: string | null;
  message: string;
}

let status: SyncStatus = { state: 'idle', lastSyncedAt: null, message: '' };
const listeners = new Set<() => void>();

export function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => status
  );
}
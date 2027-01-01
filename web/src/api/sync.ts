import { apiFetch, USE_MOCK } from './client';
import { mockPush, mockPull } from './mock';

export interface PushOp {
  op_id: string;
  type: string;
  payload: unknown;
}
export interface PushResponse {
  accepted: string[];
  rejected: { op_id: string; reason: string }[];
}
export interface Change {
  table: string;
  row: Record<string, unknown>;
}
export interface PullResponse {
  changes: Change[];
  next_seq: number;
  has_more: boolean;
}

export function pushOps(device_id: string, ops: PushOp[]): Promise<PushResponse> {
  if (USE_MOCK) return mockPush(ops);
  return apiFetch<PushResponse>('/sync/push', {
    method: 'POST',
    body: JSON.stringify({ device_id, ops }),
  });
}

export function pullChanges(since: number, limit = 500): Promise<PullResponse> {
  if (USE_MOCK) return mockPull(since, limit);
  return apiFetch<PullResponse>(`/sync/pull?since=${since}&limit=${limit}`);
}
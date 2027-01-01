import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import VoidDialog from '../components/VoidDialog';
import { db } from '../db/schema';
import { createPayment, voidEntry } from '../db/repo';
import { useVoidedIds } from '../db/voided';
import { loadBalances } from '../db/balances';
import { rupeesToPaise, formatRupees } from '../domain/money';

export default function Payments() {
  const { session } = useAuth();
  const voided = useVoidedIds();
  const recyclers = useLiveQuery(() => db.recyclers.toArray(), []);
  const balances = useLiveQuery(() => loadBalances(), []);

  const [limit, setLimit] = useState(10);
  const recentData = useLiveQuery(async () => {
    const found = await db.payments.orderBy('paid_at').reverse().limit(limit + 1).toArray();
    return { rows: found.slice(0, limit), hasMore: found.length > limit };
  }, [limit]);
  const recent = recentData?.rows;

  const [recyclerId, setRecyclerId] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const [voidId, setVoidId] = useState<string | null>(null);

  const recyclerName = (id: string) => recyclers?.find((r) => r.id === id)?.name ?? '?';
  const outstanding = balances?.get(recyclerId)?.outstanding ?? 0;
  const amountPaise = rupeesToPaise(Number(amount));

  async function save() {
    if (!session) return;
    try {
      await createPayment({
        enterprise_id: session.user.enterprise_id,
        recycler_id: recyclerId,
        sale_id: null,
        amount_paise: amountPaise,
        mode,
        reference,
      });
      setAmount('');
      setReference('');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function confirmVoid(reason: string) {
    if (!session || !voidId) return;
    await voidEntry({
      enterprise_id: session.user.enterprise_id,
      created_by: session.user.id,
      target_table: 'payments',
      target_id: voidId,
      reason,
    });
    setVoidId(null);
  }

  return (
    <div>
      <h2>Record payment</h2>

      <select
        value={recyclerId}
        onChange={(e) => setRecyclerId(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12 }}
      >
        <option value="">Select recycler</option>
        {recyclers?.map((r) => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
      </select>

      {recyclerId && (
        <p>Outstanding: <strong>{formatRupees(outstanding)}</strong></p>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input
          type="number"
          inputMode="decimal"
          placeholder="Amount ₹"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          style={{ flex: 1, padding: 12 }}
        />
        <select value={mode} onChange={(e) => setMode(e.target.value)} style={{ padding: 12 }}>
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="bank">Bank</option>
        </select>
      </div>

      <input
        placeholder="Reference (optional)"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12, boxSizing: 'border-box' }}
      />

      {recyclerId && amountPaise > outstanding && (
        <p style={{ color: 'orange' }}>
          This is more than the outstanding amount. It will be recorded as an advance.
        </p>
      )}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      <button onClick={save} style={{ padding: '14px 24px', width: '100%' }}>
        Save payment
      </button>

      <h3 style={{ marginTop: 24 }}>Recent payments</h3>
      {recent?.length === 0 && <p style={{ opacity: 0.7 }}>No payments yet.</p>}
      <ul>
        {recent?.map((p) => {
          const isVoided = voided?.has(p.id);
          return (
            <li key={p.id} style={{ opacity: isVoided ? 0.5 : 1 }}>
              <span style={{ textDecoration: isVoided ? 'line-through' : 'none' }}>
                <strong>{new Date(p.paid_at).toLocaleString()}</strong>: {recyclerName(p.recycler_id)},{' '}
                {formatRupees(p.amount_paise)} ({p.mode}
                {p.reference ? `, ${p.reference}` : ''})
              </span>
              {isVoided && ' (voided)'}
              {!isVoided && (
                <>{' '}<button onClick={() => setVoidId(p.id)}>Void</button></>
              )}
            </li>
          );
        })}
      </ul>
      {recentData?.hasMore && (
        <button onClick={() => setLimit(limit + 10)} style={{ padding: '10px 16px' }}>
          Show more
        </button>
      )}

      {voidId && (
        <VoidDialog
          title="Void this payment?"
          onConfirm={confirmVoid}
          onCancel={() => setVoidId(null)}
        />
      )}
    </div>
  );
}
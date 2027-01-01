import { useEffect, useRef, useState } from 'react';

interface Props {
  title: string;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
}

export default function VoidDialog({ title, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  async function confirm() {
    const r = reason.trim();
    if (r.length < 2) return setError('Give a reason (at least 2 characters)');
    setBusy(true);
    try {
      await onConfirm(r); // the page closes the dialog when this succeeds
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault(); // Esc key
        if (!busy) onCancel();
      }}
      style={{ width: 'min(92vw, 420px)', padding: 16, borderRadius: 8 }}
    >
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      <p style={{ opacity: 0.8 }}>
        The original entry stays on record, marked as voided with your reason.
      </p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason"
        maxLength={255}
        rows={3}
        autoFocus
        style={{ width: '100%', padding: 10, boxSizing: 'border-box' }}
      />
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
        <button onClick={onCancel} disabled={busy} style={{ padding: '10px 16px' }}>
          Cancel
        </button>
        <button onClick={confirm} disabled={busy} style={{ padding: '10px 16px' }}>
          Void entry
        </button>
      </div>
    </dialog>
  );
}
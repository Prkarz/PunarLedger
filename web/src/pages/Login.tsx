import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import BrandMark from '../components/BrandMark';
import ThemeToggle from '../components/ThemeToggle';

export default function Login() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to="/" replace />;

  async function submit() {
    setBusy(true);
    try {
      await login(phone, password);
      navigate('/');
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="login-hero">
        <div className="login-theme">
          <ThemeToggle />
        </div>
        <div className="brand">
          <BrandMark size={34} inverted />
          <span>PunarLedger</span>
        </div>
        <h1>Your waste ledger works without internet</h1>
        <p>Record what you collect, sell and are owed. Everything syncs when you are back online.</p>
      </section>

      <form
        className="login-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="field">
          <span>Phone number</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="username"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="notice bad" role="alert">{error}</p>}
        <button className="btn-primary btn-block" type="submit" disabled={busy}>
          Log in
        </button>
        {import.meta.env.DEV && (
          <p className="hint" style={{ marginTop: 16 }}>
            Test accounts: 1111 admin, 2222 supervisor, 3333 collector. Password: demo.
          </p>
        )}
      </form>
    </div>
  );
}
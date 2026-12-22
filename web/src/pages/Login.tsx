import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Login() {
  const { session, login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (session) return <Navigate to="/" replace />;

  async function submit() {
    try {
      await login(phone, password);
      navigate('/');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div style={{ maxWidth: 360, margin: '15vh auto', padding: 16 }}>
      <h2>PunarLedger</h2>
      <input
        placeholder="Phone"
        inputMode="tel"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 8, boxSizing: 'border-box' }}
      />
      <input
        placeholder="Password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 8, boxSizing: 'border-box' }}
      />
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <button onClick={submit} style={{ width: '100%', padding: 14 }}>Log in</button>
    </div>
  );
}
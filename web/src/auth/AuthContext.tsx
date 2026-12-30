import { createContext, useContext, useState, type ReactNode } from 'react';
import { login as apiLogin, type Session } from '../api/auth';

const KEY = 'punarledger.session';

interface AuthValue {
  session: Session | null;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthValue | null>(null);

function load(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(load);

  async function login(phone: string, password: string) {
    const s = await apiLogin(phone, password);
    localStorage.setItem(KEY, JSON.stringify(s));
    setSession(s);
  }
  function logout() {
    localStorage.removeItem(KEY);
    setSession(null);
  }

  return <Ctx.Provider value={{ session, login, logout }}>{children}</Ctx.Provider>;
}

// A hook next to its provider is a common pattern. Dev-only effect: this file reloads instead of hot-updating.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
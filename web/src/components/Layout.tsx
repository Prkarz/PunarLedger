import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { Role } from '../api/auth';
import SyncBadge from './SyncBadge';
import { startAutoSync } from '../sync/engine';

const links: { to: string; label: string; roles: Role[] }[] = [
  { to: '/', label: 'Collect', roles: ['admin', 'supervisor', 'collector'] },
  { to: '/dashboard', label: 'Dashboard', roles: ['admin', 'supervisor'] },
  { to: '/stock', label: 'Stock', roles: ['admin', 'supervisor'] },
  { to: '/sales', label: 'Sales', roles: ['admin', 'supervisor'] },
  { to: '/payments', label: 'Payments', roles: ['admin', 'supervisor'] },
  { to: '/recyclers', label: 'Recyclers', roles: ['admin', 'supervisor'] },
];

export default function Layout() {
  const { session, logout } = useAuth();
  const visible = links.filter((l) => session && l.roles.includes(session.user.role));

  useEffect(() => startAutoSync(), []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          background: 'Canvas',
          borderBottom: '1px solid var(--line)',
          padding: 'calc(8px + env(safe-area-inset-top)) 12px 8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <strong>PunarLedger</strong>
          <span style={{ fontSize: 14 }}>
            {session?.user.name} · {session?.user.role}{' '}
            <button onClick={logout}>Log out</button>
          </span>
        </div>
        <div style={{ marginTop: 4 }}>
          <SyncBadge />
        </div>
      </header>

      <main style={{ flex: 1, width: '100%', maxWidth: 720, margin: '0 auto', padding: 16 }}>
        <Outlet />
      </main>

      <nav
        style={{
          position: 'sticky',
          bottom: 0,
          display: 'flex',
          background: 'Canvas',
          borderTop: '1px solid var(--line)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {visible.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            style={({ isActive }) => ({
              flex: 1,
              minWidth: 0,
              textAlign: 'center',
              padding: '12px 2px',
              fontSize: 12.5,
              textDecoration: 'none',
              fontWeight: isActive ? 700 : 400,
              borderTop: isActive ? '3px solid currentColor' : '3px solid transparent',
            })}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
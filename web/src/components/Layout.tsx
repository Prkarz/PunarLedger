import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAuth } from '../auth/AuthContext';
import type { Role } from '../api/auth';
import { db } from '../db/schema';
import { startAutoSync } from '../sync/engine';
import { useSyncStatus } from '../sync/status';
import BrandMark from './BrandMark';
import Icon, { type IconName } from './Icon';
import SyncBadge from './SyncBadge';
import ThemeToggle from './ThemeToggle';

const links: { to: string; label: string; icon: IconName; roles: Role[] }[] = [
  { to: '/', label: 'Collect', icon: 'collect', roles: ['admin', 'supervisor', 'collector'] },
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', roles: ['admin', 'supervisor'] },
  { to: '/stock', label: 'Stock', icon: 'stock', roles: ['admin', 'supervisor'] },
  { to: '/sales', label: 'Sales', icon: 'sales', roles: ['admin', 'supervisor'] },
  { to: '/payments', label: 'Payments', icon: 'payments', roles: ['admin', 'supervisor'] },
  { to: '/recyclers', label: 'Recyclers', icon: 'recyclers', roles: ['admin', 'supervisor'] },
];

export default function Layout() {
  const { session, logout } = useAuth();
  const status = useSyncStatus();
  const rejected = useLiveQuery(() => db.rejected_ops.count(), [], 0);
  const visible = links.filter((l) => session && l.roles.includes(session.user.role));

  useEffect(() => startAutoSync(), []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <BrandMark />
          <div className="brand-text">
            <span>PunarLedger</span>
            <small>{session?.user.name}</small>
          </div>
        </div>
        <SyncBadge />
        <ThemeToggle />
        <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
          <Icon name="logout" />
        </button>
      </header>

      <main className="main">
        {status.state === 'auth' && (
          <p className="notice bad">Your session has expired. Log out and log in again to keep syncing.</p>
        )}
        {status.state === 'error' && <p className="notice bad">Sync problem: {status.message}</p>}
        {rejected > 0 && (
          <p className="notice warn">
            {rejected} {rejected === 1 ? 'entry was' : 'entries were'} rejected by the server.{' '}
            <Link to="/sync">Review</Link>
          </p>
        )}
        <Outlet />
      </main>

      <nav className="tabbar">
        {visible.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === '/'} className="tab">
            <Icon name={l.icon} />
            {l.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
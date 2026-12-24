import { useAuth } from '../auth/AuthContext';
import type { Role } from '../api/auth';
import { NavLink, Outlet } from 'react-router-dom';

const links: { to: string; label: string; roles: Role[] }[] = [
  { to: '/', label: 'Collect', roles: ['admin', 'supervisor', 'collector'] },
  { to: '/stock', label: 'Stock', roles: ['admin', 'supervisor'] },
  { to: '/sales', label: 'Sales', roles: ['admin', 'supervisor'] },
  { to: '/payments', label: 'Payments', roles: ['admin', 'supervisor'] },
  { to: '/recyclers', label: 'Recyclers', roles: ['admin', 'supervisor'] },
  { to: '/dashboard', label: 'Dashboard', roles: ['admin', 'supervisor'] },
];

export default function Layout() {
  const { session, logout } = useAuth();
  const visible = links.filter((l) => session && l.roles.includes(session.user.role));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header style={{ padding: '12px 16px', borderBottom: '1px solid #ddd',
                 display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>PunarLedger</strong>
        <span>
          {session?.user.name} ({session?.user.role}){' '}
          <button onClick={logout}>Log out</button>
        </span>
      </header>

      <main style={{ flex: 1, padding: 16 }}>
        <Outlet />
      </main>

      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          borderTop: '1px solid #ddd',
          padding: '8px 0',
          position: 'sticky',
          bottom: 0,
          background: 'Canvas',
        }}
      >
        {visible.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/'}
            style={({ isActive }) => ({
              padding: '8px 10px',
              fontWeight: isActive ? 700 : 400,
              textDecoration: 'none',
            })}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
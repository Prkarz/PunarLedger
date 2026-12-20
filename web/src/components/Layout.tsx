import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/', label: 'Collect' },
  { to: '/stock', label: 'Stock' },
  { to: '/sales', label: 'Sales' },
  { to: '/payments', label: 'Payments' },
  { to: '/recyclers', label: 'Recyclers' },
];

export default function Layout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header style={{ padding: '12px 16px', borderBottom: '1px solid #ddd' }}>
        <strong>PunarLedger</strong>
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
        {links.map((l) => (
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
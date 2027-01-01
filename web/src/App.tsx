import Export from './pages/Export';
import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import RequireRole from './auth/RequireRole';
import Login from './pages/Login';
import Collect from './pages/Collect';
import Dashboard from './pages/Dashboard';
import Stock from './pages/Stock';
import Sales from './pages/Sales';
import Payments from './pages/Payments';
import Recyclers from './pages/Recyclers';
import SyncIssues from './pages/SyncIssues';
import { seedIfEmpty } from './db/seed';

export default function App() {
  useEffect(() => {
    seedIfEmpty();
  }, []);

  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<RequireRole />}>
        <Route element={<Layout />}>
          <Route index element={<Collect />} />
          <Route path="sync" element={<SyncIssues />} />
          <Route element={<RequireRole roles={['admin', 'supervisor']} />}>
            <Route path="export" element={<Export />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="stock" element={<Stock />} />
            <Route path="sales" element={<Sales />} />
            <Route path="payments" element={<Payments />} />
            <Route path="recyclers" element={<Recyclers />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
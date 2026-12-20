import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Collect from './pages/Collect';
import Stock from './pages/Stock';
import Sales from './pages/Sales';
import Payments from './pages/Payments';
import Recyclers from './pages/Recyclers';
import { seedIfEmpty } from './db/seed';

export default function App() {
  useEffect(() => {
    seedIfEmpty();
  }, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Collect />} />
        <Route path="stock" element={<Stock />} />
        <Route path="sales" element={<Sales />} />
        <Route path="payments" element={<Payments />} />
        <Route path="recyclers" element={<Recyclers />} />
      </Route>
    </Routes>
  );
}
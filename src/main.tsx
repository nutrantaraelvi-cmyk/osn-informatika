import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from './App';
import { ambilPengaturanSinkron, sinkronkan } from './db';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

if (navigator.onLine) {
  void ambilPengaturanSinkron().then((p) => {
    if (p?.url && p.kunciAnon && p.kode && navigator.onLine) return sinkronkan();
  }).catch((galat: unknown) => {
    console.warn('Sinkronisasi otomatis gagal:', galat);
  });
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js').catch((galat: unknown) => {
    console.warn('Service worker gagal didaftarkan:', galat);
  });
}

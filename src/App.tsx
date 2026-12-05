import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, createBrowserRouter, useLocation } from 'react-router-dom';
import Dasbor from './pages/Dasbor';

// Dasbor (halaman pembuka) dimuat langsung; halaman lain diunduh saat pertama dibuka.
// Dasbor tidak memakai KaTeX, jadi KaTeX tidak perlu dijalankan saat aplikasi baru dibuka.
const Materi = lazy(() => import('./pages/Materi'));
const Latihan = lazy(() => import('./pages/Latihan'));
const Simulasi = lazy(() => import('./pages/Simulasi'));
const Ulasan = lazy(() => import('./pages/Ulasan'));
const Hasil = lazy(() => import('./pages/Hasil'));
const Sumber = lazy(() => import('./pages/Sumber'));
const Rencana = lazy(() => import('./pages/Rencana'));
const Pengaturan = lazy(() => import('./pages/Pengaturan'));
const Cari = lazy(() => import('./pages/Cari'));
import { useProgres } from './components/useProgres';
import { bunyi, konfeti } from './efek';

const MENU = [
  ['/', '🏠', 'Dasbor'],
  ['/materi', '📚', 'Materi'],
  ['/latihan', '🎯', 'Latihan'],
  ['/simulasi', '⏱️', 'Simulasi'],
  ['/ulasan', '🔁', 'Ulasan'],
  ['/rencana', '📅', 'Rencana'],
  ['/sumber', '📄', 'Sumber PDF'],
  ['/cari', '🔎', 'Cari'],
  ['/pengaturan', '⚙️', 'Pengaturan'],
] as const;

function Tata() {
  const lokasi = useLocation();
  const { siap, level, streak } = useProgres();
  const persen = Math.round((level.xpDiLevel / level.xpPerlu) * 100);

  // Rayakan saat level naik (bukan saat data pertama kali dimuat).
  const levelLama = useRef<number | null>(null);
  const [naikLevel, setNaikLevel] = useState<string | null>(null);
  useEffect(() => {
    if (!siap) return;
    if (levelLama.current != null && level.level > levelLama.current) {
      setNaikLevel(`Level ${level.level} · ${level.gelar}`);
      konfeti(150);
      bunyi('menang');
      const t = setTimeout(() => setNaikLevel(null), 3500);
      levelLama.current = level.level;
      return () => clearTimeout(t);
    }
    levelLama.current = level.level;
  }, [siap, level.level, level.gelar]);
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <header className="sticky top-0 z-10 -mx-4 mb-6 border-b border-slate-200 bg-slate-50/85 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">
            <span className="anim-mengambang inline-block">🧩</span> <span className="teks-pelangi">OSN-K Informatika</span>
          </p>
          <div className="flex items-center gap-2 text-sm">
            <span
              title={`${streak} hari belajar beruntun`}
              className={`rounded-full px-2.5 py-1 font-semibold ${streak > 0 ? 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'}`}
            >
              <span className={streak > 0 ? 'anim-api' : ''}>🔥</span> {streak}
            </span>
            <span title={`${level.gelar} · ${level.xpDiLevel}/${level.xpPerlu} XP`} className="flex items-center gap-2 rounded-full bg-indigo-100 py-1 pl-2.5 pr-3 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Lv {level.level}
              <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-indigo-200 sm:block dark:bg-indigo-900">
                <span className="block h-full rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 transition-all duration-700" style={{ width: `${persen}%` }} />
              </span>
            </span>
          </div>
        </div>
        <nav className="mt-2 flex gap-1 overflow-x-auto text-sm">
          {MENU.map(([to, ikon, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-1.5 transition ${isActive ? 'bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`
              }
            >
              {ikon} {label}
            </NavLink>
          ))}
        </nav>
      </header>
      {naikLevel && (
        <div role="status" className="anim-bintang fixed inset-x-0 top-24 z-40 mx-auto w-fit rounded-2xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-6 py-4 text-center text-white shadow-2xl">
          <p className="text-sm opacity-90">🎉 Naik level!</p>
          <p className="text-xl font-bold">{naikLevel}</p>
        </div>
      )}
      <main key={lokasi.pathname} className="anim-muncul">
        <Suspense fallback={<p className="py-10 text-center text-sm text-slate-500" role="status">Memuat…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <Tata />,
    children: [
      { path: '/', element: <Dasbor /> },
      { path: '/materi', element: <Materi /> },
      { path: '/materi/:topikId', element: <Materi /> },
      { path: '/latihan', element: <Latihan /> },
      { path: '/simulasi', element: <Simulasi /> },
      { path: '/ulasan', element: <Ulasan /> },
      { path: '/hasil/:sesiId', element: <Hasil /> },
      { path: '/rencana', element: <Rencana /> },
      { path: '/sumber', element: <Sumber /> },
      { path: '/cari', element: <Cari /> },
      { path: '/pengaturan', element: <Pengaturan /> },
    ],
  },
]);

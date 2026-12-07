import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, createBrowserRouter, useLocation } from 'react-router-dom';
import Dasbor from './pages/Dasbor';

// Dasbor (halaman pembuka) dimuat langsung; halaman lain diunduh saat pertama dibuka.
// Dasbor tidak memakai KaTeX, jadi KaTeX tidak perlu dijalankan saat aplikasi baru dibuka.
const Materi = lazy(() => import('./pages/Materi'));
const Belajar = lazy(() => import('./pages/Belajar'));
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
import { Ikon, type NamaIkon } from './components/Ikon';

const MENU_UTAMA: [string, NamaIkon, string][] = [
  ['/', 'dasbor', 'Dasbor'],
  ['/materi', 'materi', 'Materi'],
  ['/latihan', 'latihan', 'Latihan'],
  ['/simulasi', 'simulasi', 'Simulasi'],
  ['/ulasan', 'ulasan', 'Ulasan'],
];
const MENU_ALAT: [string, NamaIkon, string][] = [
  ['/rencana', 'rencana', 'Rencana'],
  ['/cari', 'cari', 'Cari'],
  ['/sumber', 'sumber', 'Sumber PDF'],
  ['/pengaturan', 'pengaturan', 'Pengaturan'],
];
// Bilah bawah HP: 4 menu terpenting + "Lainnya".
const MENU_HP = [MENU_UTAMA[0], MENU_UTAMA[2], MENU_UTAMA[4], MENU_UTAMA[1]];

function TautanSamping({ to, ikon, label }: { to: string; ikon: NamaIkon; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
          isActive
            ? 'bg-white font-semibold text-slate-900 shadow-[0_0_0_1px_var(--color-slate-200)] dark:bg-slate-900 dark:text-white dark:shadow-[0_0_0_1px_var(--color-slate-800)]'
            : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Ikon nama={ikon} className={`h-[18px] w-[18px] ${isActive ? 'text-indigo-600 dark:text-indigo-400' : ''}`} />
          {label}
        </>
      )}
    </NavLink>
  );
}

function Tata() {
  const lokasi = useLocation();
  const { siap, level, streak } = useProgres();
  const persen = Math.round((level.xpDiLevel / level.xpPerlu) * 100);
  const [lainnya, setLainnya] = useState(false);

  // Tutup lembar "Lainnya" setiap pindah halaman.
  useEffect(() => setLainnya(false), [lokasi.pathname]);

  // Rayakan saat level naik (bukan saat data pertama kali dimuat).
  const levelLama = useRef<number | null>(null);
  const [naikLevel, setNaikLevel] = useState<string | null>(null);
  useEffect(() => {
    if (!siap) return;
    if (levelLama.current != null && level.level > levelLama.current) {
      setNaikLevel(`Level ${level.level}: ${level.gelar}`);
      konfeti(150);
      bunyi('menang');
      const t = setTimeout(() => setNaikLevel(null), 3500);
      levelLama.current = level.level;
      return () => clearTimeout(t);
    }
    levelLama.current = level.level;
  }, [siap, level.level, level.gelar]);

  const merek = (
    <Link to="/" className="flex items-center gap-2.5 font-bold tracking-tight">
      <Logo />
      <span>OSN-K Informatika</span>
    </Link>
  );

  const progres = (
    <div className="flex items-center gap-3 text-sm">
      <span
        title={`${streak} hari belajar beruntun`}
        className={`flex items-center gap-1 font-semibold tabular-nums ${streak > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-slate-400'}`}
      >
        <Ikon nama="api" className="h-4 w-4" />
        {streak}
      </span>
      <span title={`${level.gelar}: ${level.xpDiLevel}/${level.xpPerlu} XP`} className="flex items-center gap-2 font-semibold tabular-nums">
        Lv {level.level}
        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <span className="block h-full rounded-full bg-indigo-600 transition-all duration-700 dark:bg-indigo-400" style={{ width: `${persen}%` }} />
        </span>
      </span>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      {/* Samping (laptop) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-slate-200 px-4 py-5 lg:flex dark:border-slate-800">
        <div className="px-2">{merek}</div>
        <nav className="space-y-0.5" aria-label="Menu utama">
          {MENU_UTAMA.map(([to, ikon, label]) => <TautanSamping key={to} to={to} ikon={ikon} label={label} />)}
        </nav>
        <nav className="space-y-0.5" aria-label="Alat">
          <p className="px-3 pb-1 text-xs font-medium text-slate-400">Alat</p>
          {MENU_ALAT.map(([to, ikon, label]) => <TautanSamping key={to} to={to} ikon={ikon} label={label} />)}
        </nav>
        <div className="mt-auto rounded-lg border border-slate-200 p-3 dark:border-slate-800">
          <p className="text-xs text-slate-500">{level.gelar}</p>
          <div className="mt-1">{progres}</div>
          <p className="mt-1 text-xs tabular-nums text-slate-400">{level.xpPerlu - level.xpDiLevel} XP lagi ke level {level.level + 1}</p>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Atas (HP & tablet) */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-3 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-950/90">
          {merek}
          {progres}
        </header>

        <main key={lokasi.pathname} className="anim-muncul mx-auto max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          <Suspense fallback={<p className="py-10 text-center text-sm text-slate-500" role="status">Memuat…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Bilah bawah (HP & tablet) */}
      <nav aria-label="Menu" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {MENU_HP.map(([to, ikon, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`
              }
            >
              <Ikon nama={ikon} />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            aria-expanded={lainnya}
            onClick={() => setLainnya((v) => !v)}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${lainnya || [...MENU_ALAT, MENU_UTAMA[3]].some(([to]) => lokasi.pathname === to) ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}
          >
            <Ikon nama="lainnya" />
            Lainnya
          </button>
        </div>
      </nav>
      {lainnya && (
        <>
          <button type="button" aria-label="Tutup menu" className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={() => setLainnya(false)} />
          <div className="anim-muncul fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 rounded-xl border border-slate-200 bg-white p-2 shadow-xl lg:hidden dark:border-slate-800 dark:bg-slate-900">
            {[MENU_UTAMA[3], ...MENU_ALAT].map(([to, ikon, label]) => <TautanSamping key={to} to={to} ikon={ikon} label={label} />)}
          </div>
        </>
      )}

      {naikLevel && (
        <div role="status" className="anim-muncul fixed inset-x-0 top-20 z-50 mx-auto w-fit rounded-xl bg-slate-900 px-5 py-3 text-center text-white shadow-2xl dark:bg-white dark:text-slate-900">
          <p className="text-xs text-slate-400 dark:text-slate-500">Naik level</p>
          <p className="text-lg font-bold">{naikLevel}</p>
        </div>
      )}
    </div>
  );
}

/** Logo: satu baris lembar jawab dengan opsi terisi. */
function Logo() {
  return (
    <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
      <rect width="28" height="28" rx="7" className="fill-indigo-600 dark:fill-indigo-500" />
      <circle cx="8" cy="14" r="3.2" fill="none" stroke="white" strokeWidth="1.4" opacity=".55" />
      <circle cx="14" cy="14" r="3.2" fill="white" />
      <circle cx="20" cy="14" r="3.2" fill="none" stroke="white" strokeWidth="1.4" opacity=".55" />
    </svg>
  );
}

export const router = createBrowserRouter([
  {
    element: <Tata />,
    children: [
      { path: '/', element: <Dasbor /> },
      { path: '/materi', element: <Materi /> },
      { path: '/materi/:topikId', element: <Materi /> },
      { path: '/belajar/:subtopikId', element: <Belajar /> },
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

import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ambilTerakhirEkspor, db } from '../db';
import { perluCadangan } from '../lib/cadangan';
import { soal, soalById, sumber, topik } from '../content';
import { akurasiPerSubtopik, akurasiPerTopik } from '../lib/statistik';
import { jatuhTempo } from '../lib/ulasan';
import { BilahAkurasi } from '../components/BilahAkurasi';
import { useProgres } from '../components/useProgres';

const KUTIPAN = [
  'Medalis bukan yang paling jenius, tapi yang paling sering latihan. 💪',
  'Salah hari ini = satu jebakan yang tidak akan menjebakmu lagi di hari H.',
  'Kerjakan 10 soal saja dulu. Momentum datang setelah mulai. 🚀',
  'Brute force dulu, optimasi kemudian. Begitu juga belajar.',
  'Setiap soal yang kamu bahas adalah XP untuk otakmu. 🧠',
  'Konsisten mengalahkan intens. Jaga api streak-mu! 🔥',
  'Soal sulit hanyalah soal mudah yang belum kamu pecah jadi bagian kecil.',
];

const IKON_TOPIK: Record<string, string> = { md: '🧮', tb: '🔢', aa: '📐', al: '💻', pa: '🧠', gr: '🕸️', sd: '🗂️' };

const urut = (i: number) => ({ '--i': i }) as CSSProperties;

function sapaan() {
  const j = new Date().getHours();
  return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 19 ? 'Selamat sore' : 'Selamat malam';
}

export default function Dasbor() {
  const { jawaban, xp, level, streak, lencana } = useProgres();
  const ulasan = useLiveQuery(() => db.ulasan.toArray(), []) ?? [];
  const sesi = useLiveQuery(() => db.sesi.orderBy('mulai').reverse().limit(5).toArray(), []) ?? [];
  const [kutipan, setKutipan] = useState(() => Math.floor(Math.random() * KUTIPAN.length));

  // Akurasi = rata-rata 30 jawaban terakhir per subtopik (lihat metrik di PRD).
  const perSub = akurasiPerSubtopik(topik, soalById, jawaban, 30);
  const perTopik = akurasiPerTopik(topik, perSub);
  const terlemah = perSub.filter((a) => a.dijawab > 0).sort((a, b) => (a.akurasi ?? 0) - (b.akurasi ?? 0))[0];
  const minggu = Date.now() - 7 * 864e5;
  const soalMingguIni = jawaban.filter((j) => j.waktu >= minggu).length;
  const tempo = jatuhTempo(ulasan, Date.now()).length;
  const persenLevel = Math.round((level.xpDiLevel / level.xpPerlu) * 100);
  const lencanaDapat = lencana.filter((l) => l.dapat).length;
  const terakhirEkspor = useLiveQuery(() => ambilTerakhirEkspor().then((t) => t ?? 0), [], -1);
  const ingatkanCadangan = terakhirEkspor !== -1 && perluCadangan(terakhirEkspor || undefined, jawaban.length > 0, Date.now());

  return (
    <div className="berurutan space-y-6">
      {ingatkanCadangan && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          <span>
            💾 {terakhirEkspor ? `Cadangan terakhir ${new Date(terakhirEkspor).toLocaleDateString('id-ID')}` : 'Progres belum pernah dicadangkan'}. Progres hanya tersimpan di browser ini, jadi unduh cadangan mingguan.
          </span>
          <Link className="tombol-2" to="/pengaturan">Unduh cadangan</Link>
        </div>
      )}
      {/* Kartu sambutan */}
      <section style={urut(0)} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-xl shadow-indigo-500/20">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-10 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <div className="anim-mengambang grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-white/15 text-5xl backdrop-blur">
            {streak >= 7 ? '🦸' : streak >= 3 ? '😎' : jawaban.length ? '🤓' : '👋'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm opacity-80">{sapaan()}, calon medalis!</p>
            <p className="text-2xl font-bold">
              Level {level.level} · {level.gelar}
            </p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/20">
              <div className="anim-bilah h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200" style={{ width: `${persenLevel}%` }} />
            </div>
            <p className="mt-1 text-xs opacity-80">
              {level.xpDiLevel} / {level.xpPerlu} XP · total {xp} XP · {level.xpPerlu - level.xpDiLevel} XP lagi ke level {level.level + 1}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setKutipan((k) => (k + 1) % KUTIPAN.length)}
          className="relative mt-4 w-full rounded-xl bg-white/10 px-4 py-2 text-left text-sm transition hover:bg-white/20"
          title="Klik untuk kutipan lain"
        >
          💬 {KUTIPAN[kutipan]}
        </button>
      </section>

      {/* Statistik cepat */}
      <section style={urut(1)} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Cincin label="Target minggu ini" nilai={soalMingguIni} target={60} />
        <Statistik ikon="🔥" label="Streak" nilai={`${streak} hari`} sorot={streak > 0} />
        <Statistik ikon="🔁" label="Ulasan jatuh tempo" nilai={String(tempo)} sorot={tempo > 0} />
        <Statistik ikon="📦" label="Bank soal" nilai={`${soal.length}`} sub={`dari ${sumber.length} PDF`} />
      </section>

      {/* Misi berikutnya */}
      <section style={urut(2)} className="kartu space-y-3">
        <h2 className="judul">🎯 Misi berikutnya</h2>
        {terlemah ? (
          <p>
            Akurasi terendah ada di <strong>{terlemah.nama}</strong> ({Math.round((terlemah.akurasi ?? 0) * 100)}%). Taklukkan dengan latihan adaptif!
          </p>
        ) : (
          <p>Belum ada jawaban. Mulai petualanganmu dari Matematika Diskrit (Paket 1). 🗺️</p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link className="tombol anim-denyut" to="/latihan?adaptif=1">⚡ Latihan adaptif 10 soal</Link>
          <Link className="tombol-2" to="/ulasan">🔁 Kerjakan ulasan{tempo > 0 && ` (${tempo})`}</Link>
          <Link className="tombol-2" to="/rencana">📅 Jadwal & insight</Link>
        </div>
      </section>

      {/* Peta perjalanan topik */}
      <section style={urut(3)} className="kartu space-y-3">
        <h2 className="judul">🗺️ Peta perjalanan</h2>
        <p className="text-sm text-slate-500">Taklukkan tiap topik sampai akurasi ≥ 80% untuk mendapat ⭐.</p>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {perTopik.map((a, i) => {
            const p = a.akurasi == null ? null : Math.round(a.akurasi * 100);
            const tuntas = p != null && p >= 80 && a.dijawab >= 10;
            return (
              <li key={a.id}>
                <Link
                  to={`/latihan?topik=${a.id}`}
                  className={`group flex h-full flex-col items-center rounded-2xl border p-3 text-center transition hover:-translate-y-1 hover:shadow-lg ${tuntas ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40' : p != null ? 'border-indigo-300 dark:border-indigo-800' : 'border-dashed border-slate-300 dark:border-slate-700'}`}
                >
                  <span className="text-xs text-slate-400">#{i + 1}</span>
                  <span className="text-3xl transition group-hover:scale-125">{IKON_TOPIK[a.id] ?? '📘'}</span>
                  <span className="mt-1 text-xs font-medium leading-tight">{a.nama}</span>
                  <span className="mt-1 text-xs text-slate-500">{tuntas ? '⭐ tuntas' : p == null ? 'belum dicoba' : `${p}%`}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Lencana */}
      <section style={urut(4)} className="kartu space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="judul">🏅 Lencana</h2>
          <span className="text-sm text-slate-500">{lencanaDapat} / {lencana.length}</span>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {lencana.map((l) => (
            <li
              key={l.id}
              title={`${l.nama}: ${l.syarat}`}
              className={`flex flex-col items-center rounded-2xl p-2 text-center transition hover:scale-105 ${l.dapat ? 'bg-gradient-to-b from-amber-100 to-orange-100 dark:from-amber-900/50 dark:to-orange-900/30' : 'bg-slate-100 dark:bg-slate-800'}`}
            >
              <span className={`text-3xl ${l.dapat ? '' : 'opacity-30 grayscale'}`}>{l.dapat ? l.ikon : '🔒'}</span>
              <span className="mt-1 text-xs font-medium leading-tight">{l.nama}</span>
              <span className="text-[10px] leading-tight text-slate-500">{l.syarat}</span>
            </li>
          ))}
        </ul>
      </section>

      <section style={urut(5)} className="kartu space-y-3">
        <h2 className="judul">📊 Akurasi per topik</h2>
        <BilahAkurasi data={perTopik} />
      </section>

      <section style={urut(6)} className="kartu space-y-2">
        <h2 className="judul">🕒 Sesi terakhir</h2>
        {sesi.length === 0 && <p className="text-sm text-slate-500">Belum ada sesi.</p>}
        <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
          {sesi.map((s) => (
            <li key={s.id} className="flex justify-between py-2">
              <span>
                {s.mode} · {s.soalIds.length} soal · {new Date(s.mulai).toLocaleString('id-ID')}
              </span>
              {s.selesai ? <Link className="text-indigo-600" to={`/hasil/${s.id}`}>skor {s.skor}</Link> : <span>belum selesai</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Statistik({ ikon, label, nilai, sub, sorot }: { ikon: string; label: string; nilai: string; sub?: string; sorot?: boolean }) {
  return (
    <div className="kartu flex flex-col justify-center hover:shadow-md">
      <p className="text-sm text-slate-500">
        <span className={sorot && ikon === '🔥' ? 'anim-api' : ''}>{ikon}</span> {label}
      </p>
      <p className={`text-2xl font-bold ${sorot ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>{nilai}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

/** Cincin progres SVG untuk target mingguan. */
function Cincin({ label, nilai, target }: { label: string; nilai: number; target: number }) {
  const r = 26;
  const keliling = 2 * Math.PI * r;
  const p = Math.min(nilai / target, 1);
  return (
    <div className="kartu flex items-center gap-3 hover:shadow-md">
      <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-slate-200 dark:stroke-slate-800" />
        <circle
          cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round"
          className={p >= 1 ? 'stroke-emerald-500' : 'stroke-indigo-500'}
          strokeDasharray={keliling}
          strokeDashoffset={keliling * (1 - p)}
          style={{ transition: 'stroke-dashoffset 1s ease-out' }}
        />
      </svg>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-xl font-bold">{nilai}<span className="text-sm font-normal text-slate-500"> / {target}</span></p>
        {p >= 1 && <p className="text-xs text-emerald-600">Tercapai! 🎉</p>}
      </div>
    </div>
  );
}

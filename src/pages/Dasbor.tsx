import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ambilTerakhirEkspor, db } from '../db';
import { perluCadangan } from '../lib/cadangan';
import { soal, soalById, sumber, topik } from '../content';
import { akurasiPerSubtopik, akurasiPerTopik } from '../lib/statistik';
import { jatuhTempo } from '../lib/ulasan';
import { useProgres } from '../components/useProgres';
import { usePenguasaan } from '../components/usePenguasaan';
import { siapLatihan } from '../lib/penguasaan';
import { namaSubtopik } from '../content';

const KUTIPAN = [
  'Medalis bukan yang paling jenius, tapi yang paling sering latihan.',
  'Salah hari ini berarti satu jebakan yang tidak akan menjebakmu lagi di hari H.',
  'Kerjakan 10 soal saja dulu. Momentum datang setelah mulai.',
  'Brute force dulu, optimasi kemudian. Begitu juga belajar.',
  'Konsisten mengalahkan intens.',
  'Soal sulit hanyalah soal mudah yang belum kamu pecah jadi bagian kecil.',
];

const TARGET_MINGGU = 60;

function sapaan() {
  const j = new Date().getHours();
  return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 19 ? 'Selamat sore' : 'Selamat malam';
}

export default function Dasbor() {
  const { jawaban, streak, lencana } = useProgres();
  const ulasan = useLiveQuery(() => db.ulasan.toArray(), []) ?? [];
  const sesi = useLiveQuery(() => db.sesi.orderBy('mulai').reverse().limit(5).toArray(), []) ?? [];
  const [kutipan] = useState(() => Math.floor(Math.random() * KUTIPAN.length));

  // Akurasi = rata-rata 30 jawaban terakhir per subtopik (lihat metrik di PRD).
  const perSub = akurasiPerSubtopik(topik, soalById, jawaban, 30);
  const perTopik = akurasiPerTopik(topik, perSub);
  const terlemah = perSub.filter((a) => a.dijawab > 0).sort((a, b) => (a.akurasi ?? 0) - (b.akurasi ?? 0))[0];
  const minggu = Date.now() - 7 * 864e5;
  const soalMingguIni = jawaban.filter((j) => j.waktu >= minggu).length;
  const tempo = jatuhTempo(ulasan, Date.now()).length;
  const lencanaDapat = lencana.filter((l) => l.dapat).length;
  const terakhirEkspor = useLiveQuery(() => ambilTerakhirEkspor().then((t) => t ?? 0), [], -1);
  const ingatkanCadangan = terakhirEkspor !== -1 && perluCadangan(terakhirEkspor || undefined, jawaban.length > 0, Date.now());
  const sisaTarget = Math.max(TARGET_MINGGU - soalMingguIni, 0);
  const { peta, rekomendasi } = usePenguasaan();

  return (
    <div className="space-y-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{sapaan()}.</h1>
        <p className="text-slate-500">{KUTIPAN[kutipan]}</p>
      </header>

      {ingatkanCadangan && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
          <span>
            {terakhirEkspor ? `Cadangan terakhir ${new Date(terakhirEkspor).toLocaleDateString('id-ID')}.` : 'Progres belum pernah dicadangkan.'} Progres hanya tersimpan di browser ini.
          </span>
          <Link className="tombol-2 py-1.5" to="/pengaturan">Unduh cadangan</Link>
        </div>
      )}

      {/* Target mingguan sebagai lembar jawab + langkah berikutnya */}
      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="kartu">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="judul">Target 7 hari terakhir</h2>
            <p className="text-sm tabular-nums text-slate-500">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{soalMingguIni}</span> / {TARGET_MINGGU} soal
            </p>
          </div>
          <LembarTarget terisi={soalMingguIni} />
          <p className="mt-3 text-sm text-slate-500">
            {sisaTarget === 0 ? 'Target minggu ini tercapai.' : `${sisaTarget} soal lagi untuk mencapai target.`}
          </p>
        </div>

        <div className="kartu flex flex-col">
          <h2 className="judul">Langkah berikutnya</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {rekomendasi ? (
              <>
                {rekomendasi.alasan === 'perlu-ulang' ? 'Akurasi terbaru turun di ' : rekomendasi.alasan === 'lanjutkan' ? 'Selesaikan belajar ' : 'Belajar dulu sebelum latihan: '}
                <strong className="text-slate-900 dark:text-white">{namaSubtopik.get(rekomendasi.subtopikId)}</strong>
                {rekomendasi.alasan === 'perlu-ulang' ? '. Ulangi materinya, lalu cek pemahaman lagi.' : '. Baca kartu, lihat contoh, lalu cek 3 soal.'}
              </>
            ) : terlemah ? (
              <>Akurasi terendahmu ada di <strong className="text-slate-900 dark:text-white">{terlemah.nama}</strong> ({Math.round((terlemah.akurasi ?? 0) * 100)}%). Latihan adaptif mengambil 60% soal dari subtopik terlemah.</>
            ) : (
              <>Semua subtopik sudah dipahami. Lanjutkan dengan latihan adaptif.</>
            )}
          </p>
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            {rekomendasi ? (
              <>
                <Link className="tombol" to={`/belajar/${rekomendasi.subtopikId}`}>Belajar sekarang</Link>
                <Link className="tombol-2" to="/latihan?adaptif=1">Latihan adaptif</Link>
              </>
            ) : (
              <Link className="tombol" to="/latihan?adaptif=1">Latihan adaptif 10 soal</Link>
            )}
            <Link className="tombol-2" to="/ulasan">
              Ulasan
              {tempo > 0 && <span className="rounded-full bg-rose-600 px-1.5 text-xs font-semibold tabular-nums text-white">{tempo}</span>}
            </Link>
          </div>
        </div>
      </section>

      {/* Ringkasan angka */}
      <section className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <Angka label="Hari beruntun" nilai={streak} />
        <Angka label="Ulasan jatuh tempo" nilai={tempo} sorot={tempo > 0} />
        <Angka label="Soal di bank" nilai={soal.length} sub={`dari ${sumber.length} PDF`} />
      </section>

      {/* Urutan belajar per topik */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Urutan belajar</h2>
          <p className="text-sm text-slate-500">Paham = lulus cek pemahaman · Tuntas = akurasi ≥ 80% dari minimal 10 jawaban</p>
        </div>
        <ol className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {perTopik.map((a, i) => {
            const p = a.akurasi == null ? null : Math.round(a.akurasi * 100);
            const tuntas = p != null && p >= 80 && a.dijawab >= 10;
            const subs = topik[i].subtopik;
            const paham = subs.filter((st) => { const x = peta.get(st.id); return x && siapLatihan(x.tahap); }).length;
            return (
              <li key={a.id}>
                <Link to={`/latihan?topik=${a.id}`} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 transition-colors hover:bg-slate-50 sm:grid-cols-[1.75rem_minmax(0,1fr)_minmax(0,1.2fr)_4.5rem] dark:hover:bg-slate-800/50">
                  <span className={`bulatan h-7 w-7 text-xs font-semibold ${tuntas ? 'bulatan-isi' : ''}`}>{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{a.nama}</span>
                    <span className="block text-xs tabular-nums text-slate-500">{paham}/{subs.length} subtopik paham</span>
                  </span>
                  <span className="col-start-2 row-start-2 sm:col-start-3 sm:row-start-1">
                    <BilahTarget persen={p} />
                  </span>
                  <span className="col-start-3 row-start-1 text-right text-sm tabular-nums text-slate-500 sm:col-start-4">
                    {tuntas ? <strong className="text-emerald-600 dark:text-emerald-400">Tuntas</strong> : p == null ? 'Belum' : `${p}%`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-10 md:grid-cols-2 md:gap-6">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-semibold">Lencana</h2>
            <span className="text-sm tabular-nums text-slate-500">{lencanaDapat} dari {lencana.length}</span>
          </div>
          <ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {lencana.map((l) => (
              <li key={l.id} className="flex items-start gap-3 border-b border-slate-200 py-2.5 dark:border-slate-800">
                <span className={`bulatan mt-0.5 h-4 w-4 ${l.dapat ? 'bulatan-isi' : 'border-slate-300 dark:border-slate-700'}`} />
                <span className="min-w-0">
                  <span className={`block text-sm font-medium ${l.dapat ? '' : 'text-slate-500'}`}>{l.nama}</span>
                  <span className="block text-xs text-slate-500">{l.syarat}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Sesi terakhir</h2>
          {sesi.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
              Sesi latihan, ulasan, dan simulasi akan tercatat di sini.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {sesi.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block font-medium capitalize">{s.mode}, {s.soalIds.length} soal</span>
                    <span className="block text-xs text-slate-500">{new Date(s.mulai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </span>
                  {s.selesai ? (
                    <Link className="shrink-0 font-semibold tabular-nums text-indigo-600 hover:underline dark:text-indigo-400" to={`/hasil/${s.id}`}>Skor {s.skor}</Link>
                  ) : (
                    <span className="shrink-0 text-slate-400">Belum selesai</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** 60 bulatan lembar jawab; satu bulatan terisi untuk setiap soal yang dijawab minggu ini. */
function LembarTarget({ terisi }: { terisi: number }) {
  return (
    <div role="img" aria-label={`${terisi} dari ${TARGET_MINGGU} soal`} className="mt-4 grid grid-cols-10 gap-x-1.5 gap-y-2 sm:gap-x-2.5">
      {Array.from({ length: TARGET_MINGGU }, (_, i) => (
        <span
          key={i}
          className={`bulatan aspect-square w-full max-w-6 justify-self-center ${i < terisi ? 'bulatan-isi' : 'border-slate-300 dark:border-slate-700'}`}
        />
      ))}
    </div>
  );
}

/** Bilah akurasi dengan garis target 80%. */
function BilahTarget({ persen }: { persen: number | null }) {
  const warna = persen == null ? '' : persen < 60 ? 'bg-rose-500' : persen < 80 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <span className="relative block h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
      {persen != null && <span className={`anim-bilah absolute inset-y-0 left-0 rounded-full ${warna}`} style={{ width: `${persen}%` }} />}
      <span className="absolute -inset-y-1 left-[80%] w-px bg-slate-400 dark:bg-slate-500" title="Target 80%" />
    </span>
  );
}

function Angka({ label, nilai, sub, sorot }: { label: string; nilai: number; sub?: string; sorot?: boolean }) {
  return (
    <div className="px-3 py-4 sm:px-5">
      <p className={`text-2xl font-bold tabular-nums ${sorot ? 'text-rose-600 dark:text-rose-400' : ''}`}>{nilai}</p>
      <p className="text-xs text-slate-500 sm:text-sm">{label}</p>
      {sub && <p className="hidden text-xs text-slate-400 sm:block">{sub}</p>}
    </div>
  );
}

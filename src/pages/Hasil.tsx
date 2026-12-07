import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { db } from '../db';
import { soalById, topik } from '../content';
import { hitungSkor } from '../lib/skor';
import { akurasiPerSubtopik } from '../lib/statistik';
import { bintang, totalXp } from '../lib/gamifikasi';
import { bunyi, konfeti } from '../efek';
import { BilahAkurasi } from '../components/BilahAkurasi';
import { KartuSoal } from '../components/KartuSoal';
import type { Soal } from '../types';

export default function Hasil() {
  const sesiId = Number(useParams().sesiId);
  const data = useLiveQuery(async () => {
    const sesi = await db.sesi.get(sesiId);
    const jawaban = await db.jawaban.where('sesiId').equals(sesiId).toArray();
    return { sesi, jawaban };
  }, [sesiId]);

  if (!data) return null;
  const { sesi, jawaban } = data;
  if (!sesi) return <p>Sesi tidak ditemukan.</p>;
  if (sesi.mode === 'simulasi' && sesi.selesai == null) return <Navigate to={`/simulasi?sesi=${sesiId}`} replace />;

  const soal = sesi.soalIds.map((id) => soalById.get(id)).filter((s): s is Soal => !!s);
  const pilihan = Object.fromEntries(jawaban.map((j) => [j.soalId, j.pilihan]));
  const r = hitungSkor(soal, pilihan, sesi.aturanSkor);
  const durasi = sesi.selesai ? Math.round((sesi.selesai - sesi.mulai) / 60000) : null;
  const perSub = akurasiPerSubtopik(topik, soalById, jawaban).filter((a) => a.dijawab > 0);
  const salah = soal.filter((s) => pilihan[s.id] != null && pilihan[s.id] !== s.kunci);
  const nBintang = bintang(r.benar, soal.length);
  const xp = totalXp(jawaban, soalById);

  return (
    <div className="space-y-6">
      <KartuHasil
        mode={sesi.mode}
        skor={r.skor}
        skorMaks={r.skorMaks}
        nBintang={nBintang}
        xp={xp}
        baruSelesai={!!sesi.selesai && Date.now() - sesi.selesai < 15000}
      >
        <dl className="grid grid-cols-4 divide-x divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          <Rincian label="Benar" nilai={r.benar} warna="text-emerald-600 dark:text-emerald-400" />
          <Rincian label="Salah" nilai={r.salah} warna="text-rose-600 dark:text-rose-400" />
          <Rincian label="Kosong" nilai={r.kosong} />
          <Rincian label="Menit" nilai={durasi ?? '–'} />
        </dl>
        {salah.length > 0 && <p className="border-t border-slate-200 px-5 py-3 text-sm text-slate-500 dark:border-slate-800">{salah.length} soal yang salah sudah masuk antrean Ulasan.</p>}
      </KartuHasil>

      <section className="kartu space-y-3">
        <h2 className="judul">Per subtopik</h2>
        <BilahAkurasi data={perSub} />
      </section>

      <section className="space-y-4">
        <h2 className="judul">Pembahasan</h2>
        {soal.map((s, i) => (
          <KartuSoal key={s.id} soal={s} nomor={i + 1} pilihan={pilihan[s.id] ?? null} onPilih={() => {}} tampilkanJawaban tenang />
        ))}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link className="tombol" to="/latihan?adaptif=1">Latihan lagi</Link>
        <Link className="tombol-2" to="/">Kembali ke Dasbor</Link>
      </div>
    </div>
  );
}

const PESAN = [
  'Baca pembahasan di bawah, lalu coba lagi lewat Ulasan.',
  'Awal yang cukup. Pelajari soal yang salah, lalu ulangi.',
  'Hampir mencapai target 80%.',
  'Target 80% tercapai di sesi ini.',
];

function Rincian({ label, nilai, warna = '' }: { label: string; nilai: number | string; warna?: string }) {
  return (
    <div className="px-3 py-3 text-center sm:px-5">
      <dd className={`text-xl font-bold tabular-nums ${warna}`}>{nilai}</dd>
      <dt className="text-xs text-slate-500">{label}</dt>
    </div>
  );
}

/** Angka yang berhitung naik dari 0 ke target. */
function useHitungNaik(target: number, ms = 1000) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const awal = performance.now();
    let id = 0;
    const langkah = (t: number) => {
      const p = Math.min((t - awal) / ms, 1);
      setN(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(langkah);
    };
    id = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(id);
  }, [target, ms]);
  return n;
}

function KartuHasil(props: {
  mode: string;
  skor: number;
  skorMaks: number;
  nBintang: number;
  xp: number;
  baruSelesai: boolean;
  children: ReactNode;
}) {
  const { mode, skor, skorMaks, nBintang, xp, baruSelesai, children } = props;
  const skorTampil = useHitungNaik(skor);
  const xpTampil = useHitungNaik(xp, 1400);
  const sudah = useRef(false);
  useEffect(() => {
    if (sudah.current || !baruSelesai) return;
    sudah.current = true;
    const t = setTimeout(() => {
      if (nBintang >= 2) {
        konfeti(nBintang === 3 ? 160 : 60);
        bunyi('menang');
      }
    }, 900);
    return () => clearTimeout(t);
  }, [baruSelesai, nBintang]);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
        <div>
          <p className="text-sm capitalize text-slate-500">Hasil {mode}</p>
          <p className="mt-1 text-5xl font-extrabold tabular-nums tracking-tight sm:text-6xl">
            {skorTampil}
            <span className="text-2xl font-semibold text-slate-400"> / {skorMaks}</span>
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{PESAN[nBintang]}</p>
        </div>
        <div className="sm:text-right">
          <div className="flex gap-1.5 sm:justify-end" role="img" aria-label={`${nBintang} dari 3 bintang`}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`bulatan anim-bintang h-7 w-7 ${i < nBintang ? 'bulatan-isi' : 'border-slate-300 dark:border-slate-700'}`}
                style={{ animationDelay: `${300 + i * 200}ms` }}
              />
            ))}
          </div>
          <p className="mt-2 text-sm font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">+{xpTampil} XP</p>
        </div>
      </div>
      {children}
    </section>
  );
}

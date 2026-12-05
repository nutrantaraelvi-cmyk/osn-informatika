import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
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
        <p className="text-sm opacity-90">
          ✅ {r.benar} benar · ❌ {r.salah} salah · ⬜ {r.kosong} kosong{durasi != null && ` · ⏱️ ${durasi} menit`}
        </p>
        {salah.length > 0 && <p className="text-sm opacity-80">{salah.length} soal salah sudah masuk antrean Ulasan. Kesempatan menebusnya! 🔁</p>}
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
        <Link className="tombol" to="/">🏠 Kembali ke Dasbor</Link>
        <Link className="tombol-2" to="/latihan?adaptif=1">⚡ Latihan lagi</Link>
      </div>
    </div>
  );
}

const PESAN = [
  'Jangan menyerah! Setiap pembahasan yang kamu baca membuatmu lebih kuat. 💪',
  'Awal yang bagus! Baca pembahasan, lalu coba lagi. 📖',
  'Hampir! Sedikit lagi menuju target 80%. 🔥',
  'Luar biasa! Kamu siap tempur! 🏆',
];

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
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-center text-white shadow-xl shadow-indigo-500/20">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
      <p className="text-sm uppercase tracking-widest opacity-80">Hasil {mode}</p>
      <div className="my-3 flex justify-center gap-2 text-5xl">
        {[0, 1, 2].map((i) => (
          <span key={i} className="anim-bintang" style={{ animationDelay: `${300 + i * 250}ms` }}>
            {i < nBintang ? '⭐' : <span className="opacity-30 grayscale">⭐</span>}
          </span>
        ))}
      </div>
      <p className="text-5xl font-black tabular-nums">
        {skorTampil}
        <span className="text-2xl font-semibold opacity-70"> / {skorMaks}</span>
      </p>
      <p className="mt-2 font-semibold">{PESAN[nBintang]}</p>
      <div className="mt-3 space-y-1">{children}</div>
      <p className="mx-auto mt-4 w-fit rounded-full bg-white/15 px-4 py-1 text-sm font-semibold">✨ +{xpTampil} XP dari sesi ini</p>
    </section>
  );
}

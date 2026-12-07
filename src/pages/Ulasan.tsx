import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { ambilCatatanSoal, db, mulaiSesi } from '../db';
import { Link } from 'react-router-dom';
import { namaSubtopik, soalById, sumberById } from '../content';
import { usePenguasaan } from '../components/usePenguasaan';
import { LencanaTahap } from '../components/LencanaTahap';
import { jatuhTempo } from '../lib/ulasan';
import { Pengerjaan } from '../components/Pengerjaan';
import type { Soal } from '../types';

/** Antrean soal yang pernah salah, dijadwalkan ulang 1 → 3 → 7 hari. */
export default function Ulasan() {
  const jadwal = useLiveQuery(() => db.ulasan.toArray(), []) ?? [];
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);
  const catatan = useLiveQuery(() => sesi ? [] : ambilCatatanSoal(), [sesi]);
  const ringkasan = useLiveQuery(() => db.catatan.where('kunci').startsWith('materi:').toArray(), []) ?? [];
  const tempo = jatuhTempo(jadwal, Date.now());
  const nanti = jadwal.length - tempo.length;
  const { daftar } = usePenguasaan();
  // Materi yang perlu diulang: akurasi terbaru jatuh, atau sudah dibaca tapi cek pemahaman belum lulus.
  const ulangMateri = [
    ...daftar.filter((p) => p.tahap === 'perlu-ulang'),
    ...daftar.filter((p) => p.tahap === 'dibaca' && p.cekTerakhir && !p.cekTerakhir.lulus),
  ];

  async function mulai() {
    const dipilih = tempo.map((j) => soalById.get(j.soalId)).filter((s): s is Soal => !!s);
    const id = await mulaiSesi('ulasan', dipilih.map((s) => s.id));
    setSesi({ id, soal: dipilih });
  }

  if (sesi) return <Pengerjaan sesiId={sesi.id} soal={sesi.soal} gaya="langsung" />;

  return (
    <div className="kartu max-w-xl space-y-3">
      <h1 className="text-2xl font-bold">Ulasan</h1>
      <p>
        <strong>{tempo.length}</strong> soal jatuh tempo hari ini · {nanti} soal dijadwalkan nanti.
      </p>
      <p className="text-sm text-slate-500">Soal keluar dari antrean setelah dijawab benar 3 kali berturut-turut.</p>
      <button className="tombol" disabled={tempo.length === 0} onClick={mulai}>Mulai ulasan</button>
      <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
        <h2 className="font-semibold">Materi yang perlu diulang</h2>
        {ulangMateri.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">Tidak ada. Materi muncul di sini jika akurasi terbarunya di bawah 50% atau cek pemahamannya belum lulus.</p>
        ) : (
          <ul className="space-y-1.5">
            {ulangMateri.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{namaSubtopik.get(p.id)}</span>
                  <LencanaTahap tahap={p.tahap} />
                  <span className="text-xs tabular-nums text-slate-500">
                    {p.tahap === 'perlu-ulang' && p.akurasi != null
                      ? `${Math.round(p.akurasi * 100)}% dari ${p.dijawab} jawaban terakhir`
                      : p.cekTerakhir && `cek: ${p.cekTerakhir.benar}/${p.cekTerakhir.total}`}
                  </span>
                </span>
                <Link className="tombol-2 py-1 text-sm" to={`/belajar/${p.id}`}>Belajar ulang</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {ringkasan.length > 0 && (
        <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <h2 className="font-semibold">Ringkasan materimu</h2>
          <p className="text-xs text-slate-500">Baca ulang sebelum latihan. Ringkasan yang kamu tulis sendiri lebih mudah diingat daripada kartu.</p>
          <ul className="space-y-2">
            {ringkasan.map(({ kunci, isi }) => {
              const id = kunci.slice('materi:'.length);
              return (
                <li key={kunci}>
                  <details className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
                    <summary className="cursor-pointer font-medium">{namaSubtopik.get(id) ?? id}</summary>
                    <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-slate-700 dark:text-slate-300">{isi}</p>
                    <Link className="mt-2 inline-block text-indigo-600 underline dark:text-indigo-400" to={`/belajar/${id}`}>Ubah atau belajar ulang</Link>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
        <h2 className="font-semibold">Catatanmu</h2>
        {catatan?.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">Belum ada catatan.</p>}
        <ul className="space-y-2">
          {catatan?.map(({ kunci, isi }) => {
            const id = kunci.slice('soal:'.length);
            const soal = soalById.get(id);
            const sumber = soal && sumberById.get(soal.sumberId);
            return (
              <li key={kunci} className="rounded-lg bg-slate-100 p-3 text-sm wrap-anywhere dark:bg-slate-800">
                <p className="font-medium">
                  {id}{soal && sumber && ` · ${sumber.judul} no. ${soal.nomorAsli}`}
                </p>
                <p className="line-clamp-2 text-slate-600 dark:text-slate-300">{isi}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { ambilCatatanSoal, db, mulaiSesi } from '../db';
import { soalById, sumberById } from '../content';
import { jatuhTempo } from '../lib/ulasan';
import { Pengerjaan } from '../components/Pengerjaan';
import type { Soal } from '../types';

/** Antrean soal yang pernah salah, dijadwalkan ulang 1 → 3 → 7 hari. */
export default function Ulasan() {
  const jadwal = useLiveQuery(() => db.ulasan.toArray(), []) ?? [];
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);
  const catatan = useLiveQuery(() => sesi ? [] : ambilCatatanSoal(), [sesi]);
  const tempo = jatuhTempo(jadwal, Date.now());
  const nanti = jadwal.length - tempo.length;

  async function mulai() {
    const dipilih = tempo.map((j) => soalById.get(j.soalId)).filter((s): s is Soal => !!s);
    const id = await mulaiSesi('ulasan', dipilih.map((s) => s.id));
    setSesi({ id, soal: dipilih });
  }

  if (sesi) return <Pengerjaan sesiId={sesi.id} soal={sesi.soal} gaya="langsung" />;

  return (
    <div className="kartu max-w-xl space-y-3">
      <h1 className="judul">Ulasan</h1>
      <p>
        <strong>{tempo.length}</strong> soal jatuh tempo hari ini · {nanti} soal dijadwalkan nanti.
      </p>
      <p className="text-sm text-slate-500">Soal keluar dari antrean setelah dijawab benar 3 kali berturut-turut.</p>
      <button className="tombol" disabled={tempo.length === 0} onClick={mulai}>Mulai ulasan</button>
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

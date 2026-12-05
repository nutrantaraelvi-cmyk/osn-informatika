import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, mulaiSesi } from '../db';
import { soalById } from '../content';
import { jatuhTempo } from '../lib/ulasan';
import { Pengerjaan } from '../components/Pengerjaan';
import type { Soal } from '../types';

/** Antrean soal yang pernah salah, dijadwalkan ulang 1 → 3 → 7 hari. */
export default function Ulasan() {
  const jadwal = useLiveQuery(() => db.ulasan.toArray(), []) ?? [];
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);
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
    </div>
  );
}

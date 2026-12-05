import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { db, mulaiSesi } from '../db';
import { soal as semuaSoal, soalById, subtopikKeTopik, sumberBersoal, topik } from '../content';
import { pilihAdaptif, saring } from '../lib/pilihSoal';
import { akurasiPerSubtopik } from '../lib/statistik';
import { kocok } from '../lib/acak';
import { Pengerjaan } from '../components/Pengerjaan';
import type { Soal } from '../types';

export default function Latihan() {
  const [params] = useSearchParams();
  const [topikId, setTopikId] = useState(params.get('topik') ?? '');
  const [sumberId, setSumberId] = useState('');
  const [jumlah, setJumlah] = useState(10);
  const [adaptif, setAdaptif] = useState(params.get('adaptif') === '1');
  const subtopik = params.get('subtopik') ?? '';
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);

  const kandidat = saring(semuaSoal, { topikId: topikId || undefined, sumberId: sumberId || undefined, subtopikIds: subtopik ? [subtopik] : undefined }, subtopikKeTopik);

  async function mulai() {
    let dipilih: Soal[];
    if (adaptif) {
      const jawaban = await db.jawaban.toArray();
      dipilih = pilihAdaptif(kandidat, akurasiPerSubtopik(topik, soalById, jawaban, 30), jumlah);
    } else {
      dipilih = kocok(kandidat).slice(0, jumlah);
    }
    const id = await mulaiSesi('latihan', dipilih.map((s) => s.id));
    setSesi({ id, soal: dipilih });
  }

  if (sesi) return <Pengerjaan sesiId={sesi.id} soal={sesi.soal} gaya="langsung" />;

  return (
    <div className="kartu max-w-xl space-y-4">
      <h1 className="judul">Latihan</h1>
      {subtopik && <p className="text-sm">Subtopik terpilih: <code>{subtopik}</code></p>}
      <label className="block">
        <span className="text-sm">Topik</span>
        <select className="input" value={topikId} onChange={(e) => setTopikId(e.target.value)}>
          <option value="">Semua topik</option>
          {topik.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm">Paket</span>
        <select className="input" value={sumberId} onChange={(e) => setSumberId(e.target.value)}>
          <option value="">Semua paket</option>
          {sumberBersoal.map((s) => <option key={s.id} value={s.id}>{s.judul}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm">Jumlah soal</span>
        <select className="input" value={jumlah} onChange={(e) => setJumlah(Number(e.target.value))}>
          {[10, 20, 30].map((n) => <option key={n}>{n}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={adaptif} onChange={(e) => setAdaptif(e.target.checked)} />
        Mode adaptif (60% soal dari subtopik terlemah)
      </label>
      <p className="text-sm text-slate-500">{kandidat.length} soal cocok dengan pilihan ini.</p>
      <button className="tombol" disabled={kandidat.length === 0} onClick={mulai}>Mulai</button>
    </div>
  );
}

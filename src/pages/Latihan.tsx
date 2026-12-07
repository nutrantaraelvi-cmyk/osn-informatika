import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { db, mulaiSesi } from '../db';
import { soal as semuaSoal, soalById, subtopikKeTopik, sumberBersoal, topik } from '../content';
import { pilihAdaptif, saring } from '../lib/pilihSoal';
import { akurasiPerSubtopik } from '../lib/statistik';
import { kocok } from '../lib/acak';
import { Pengerjaan } from '../components/Pengerjaan';
import { usePenguasaan } from '../components/usePenguasaan';
import { LencanaTahap } from '../components/LencanaTahap';
import { siapLatihan } from '../lib/penguasaan';
import { namaSubtopik } from '../content';
import type { Soal } from '../types';

export default function Latihan() {
  const [params] = useSearchParams();
  const [topikId, setTopikId] = useState(params.get('topik') ?? '');
  const [sumberId, setSumberId] = useState('');
  const [jumlah, setJumlah] = useState(10);
  const [adaptif, setAdaptif] = useState(params.get('adaptif') === '1');
  const subtopik = params.get('subtopik') ?? '';
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);

  const { peta, siap } = usePenguasaan();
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
      <h1 className="text-2xl font-bold">Latihan</h1>
      {subtopik && <p className="text-sm">Subtopik terpilih: <strong>{namaSubtopik.get(subtopik) ?? subtopik}</strong></p>}
      {siap && <BelajarDulu subtopikIds={[...new Set(kandidat.map((s) => s.subtopikId))]} peta={peta} />}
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

/** Pengingat "belajar dulu": subtopik di pilihan ini yang belum lulus cek pemahaman. Tidak memblokir latihan. */
function BelajarDulu({ subtopikIds, peta }: { subtopikIds: string[]; peta: ReturnType<typeof usePenguasaan>['peta'] }) {
  const belum = subtopikIds.map((id) => peta.get(id)).filter((p) => p && !siapLatihan(p.tahap) && p.kartuTotal > 0);
  if (belum.length === 0) return null;
  // Urutkan: perlu diulang dulu, lalu urutan belajar.
  const urut = [...belum.filter((p) => p!.tahap === 'perlu-ulang'), ...belum.filter((p) => p!.tahap !== 'perlu-ulang')];
  const semua = belum.length === subtopikIds.length;
  return (
    <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950/30">
      <p className="font-semibold">
        {semua ? 'Belajar dulu sebelum latihan' : `${belum.length} dari ${subtopikIds.length} subtopik belum dipelajari`}
      </p>
      <p className="text-slate-600 dark:text-slate-300">
        Latihan paling efektif setelah konsepnya paham. Satu subtopik ±10 menit: baca kartu, lihat contoh, lalu cek 3 soal.
      </p>
      <ul className="space-y-1.5">
        {urut.slice(0, 3).map((p) => (
          <li key={p!.id} className="flex flex-wrap items-center gap-2">
            <Link className="font-medium text-indigo-700 underline dark:text-indigo-300" to={`/belajar/${p!.id}`}>{namaSubtopik.get(p!.id)}</Link>
            <LencanaTahap tahap={p!.tahap} />
          </li>
        ))}
        {urut.length > 3 && <li className="text-slate-500">dan {urut.length - 3} subtopik lain</li>}
      </ul>
    </div>
  );
}

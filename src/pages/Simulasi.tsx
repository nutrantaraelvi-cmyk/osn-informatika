import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { mulaiSesi } from '../db';
import { soal as semuaSoal, sumberBersoal } from '../content';
import { kocok } from '../lib/acak';
import { layakSimulasi, nomorDiPaket, soalPaketAsli } from '../lib/pilihSoal';
import { Pengerjaan } from '../components/Pengerjaan';
import type { Soal } from '../types';

/** Simulasi paket asli (mis. Paket 13/14) atau acak dari seluruh bank soal. */
export default function Simulasi() {
  // ?format=osnk (dari halaman Rencana) langsung memilih format OSN-K: 40 soal, 150 menit.
  const [params] = useSearchParams();
  const formatOsnk = params.get('format') === 'osnk';
  const [sumberId, setSumberId] = useState(formatOsnk ? 'osnk' : 'acak');
  const [menit, setMenit] = useState(formatOsnk ? 150 : 60);
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);

  function pilihSumber(id: string) {
    setSumberId(id);
    if (id === 'osnk') setMenit(150);
  }

  async function mulai() {
    const acak = sumberId === 'acak' || sumberId === 'osnk';
    const dipilih = acak
      ? kocok(semuaSoal.filter(layakSimulasi)).slice(0, sumberId === 'osnk' ? 40 : 30)
      : soalPaketAsli(semuaSoal, sumberId);
    const batasDetik = menit * 60;
    const id = await mulaiSesi('simulasi', dipilih.map((s) => s.id), {
      sumberId: acak ? undefined : sumberId,
      batasDetik,
    });
    setSesi({ id, soal: dipilih });
  }

  // Soal data cacat di paket yang dipilih (hanya untuk mode urutan asli).
  const dilewati = semuaSoal.filter((s) => !layakSimulasi(s) && nomorDiPaket(s, sumberId) !== undefined);

  if (sesi) return <Pengerjaan sesiId={sesi.id} soal={sesi.soal} gaya="ujian" batasDetik={menit * 60} />;

  return (
    <div className="kartu max-w-xl space-y-4">
      <h1 className="judul">Simulasi</h1>
      <p className="text-sm text-slate-500">Pembahasan baru muncul setelah sesi selesai. Aturan skor bisa diubah di Pengaturan.</p>
      <label className="block">
        <span className="text-sm">Soal</span>
        <select className="input" value={sumberId} onChange={(e) => pilihSumber(e.target.value)}>
          <option value="osnk">Format OSN-K: 40 soal acak, 150 menit</option>
          <option value="acak">30 soal acak dari seluruh bank soal</option>
          {sumberBersoal.map((s) => <option key={s.id} value={s.id}>{s.judul} (urutan asli)</option>)}
        </select>
      </label>
      {dilewati.length > 0 && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Soal no. {dilewati.map((s) => nomorDiPaket(s, sumberId)).join(', ')} dilewati karena datanya di PDF tidak konsisten (tidak ada jawaban yang sah). Soal itu tetap bisa dibuka di Latihan.
        </p>
      )}
      <label className="block">
        <span className="text-sm">Waktu (menit)</span>
        <input className="input" type="number" min={5} max={240} value={menit} onChange={(e) => setMenit(Number(e.target.value))} />
      </label>
      <button className="tombol" onClick={mulai}>Mulai simulasi</button>
    </div>
  );
}

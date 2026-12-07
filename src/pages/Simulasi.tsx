import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ambilSimulasi, ambilSimulasiBelumSelesai, mulaiSesi } from '../db';
import { soal as semuaSoal, soalById, sumberBersoal } from '../content';
import { kocok } from '../lib/acak';
import { layakSimulasi, nomorDiPaket, soalPaketAsli } from '../lib/pilihSoal';
import { batasWaktuSesi } from '../lib/waktuSesi';
import { Pengerjaan } from '../components/Pengerjaan';

/** Simulasi paket asli (mis. Paket 13/14) atau acak dari seluruh bank soal. */
export default function Simulasi() {
  // ?format=osnk (dari halaman Rencana) langsung memilih format OSN-K: 40 soal, 150 menit.
  const [params, setParams] = useSearchParams();
  const formatOsnk = params.get('format') === 'osnk';
  const idSesi = params.get('sesi');
  const sesiId = Number(idSesi);
  const data = useLiveQuery(() => Number.isSafeInteger(sesiId) && sesiId > 0 ? ambilSimulasi(sesiId) : null, [sesiId]);
  const sesiTerakhir = useLiveQuery(ambilSimulasiBelumSelesai, []);
  const [sumberId, setSumberId] = useState(formatOsnk ? 'osnk' : 'acak');
  const [menit, setMenit] = useState(formatOsnk ? 150 : 60);
  const [memulai, setMemulai] = useState(false);
  const [galat, setGalat] = useState('');
  const waktuSah = Number.isInteger(menit) && menit >= 5 && menit <= 240;

  function pilihSumber(id: string) {
    setSumberId(id);
    if (id === 'osnk') setMenit(150);
  }

  async function mulai() {
    if (memulai || !waktuSah) return;
    const acak = sumberId === 'acak' || sumberId === 'osnk';
    const dipilih = acak
      ? kocok(semuaSoal.filter(layakSimulasi)).slice(0, sumberId === 'osnk' ? 40 : 30)
      : soalPaketAsli(semuaSoal, sumberId);
    if (!dipilih.length) return;
    setGalat('');
    setMemulai(true);
    try {
      const id = await mulaiSesi('simulasi', dipilih.map((s) => s.id), {
        sumberId: acak ? undefined : sumberId,
        batasDetik: menit * 60,
      });
      setParams({ sesi: String(id) });
    } catch {
      setGalat('Simulasi gagal dibuat. Coba mulai lagi.');
    } finally {
      setMemulai(false);
    }
  }

  // Soal data cacat di paket yang dipilih (hanya untuk mode urutan asli).
  const dilewati = semuaSoal.filter((s) => !layakSimulasi(s) && nomorDiPaket(s, sumberId) !== undefined);

  if (idSesi !== null) {
    if (data === undefined) return <p role="status">Memuat simulasi…</p>;
    const soal = data?.sesi.soalIds.map((id) => soalById.get(id)).filter((s) => s !== undefined);
    if (!data || !soal?.length) return <p>Sesi tidak tersedia. <Link className="underline" to="/simulasi">Kembali ke Simulasi</Link></p>;
    if (data.sesi.selesai != null) return <Navigate to={`/hasil/${sesiId}`} replace />;
    return (
      <Pengerjaan
        key={sesiId}
        sesiId={sesiId}
        soal={soal}
        gaya="ujian"
        berakhirPada={batasWaktuSesi(data.sesi)}
        jawabanAwal={data.jawaban}
      />
    );
  }

  return (
    <div className="kartu max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Simulasi</h1>
      <p className="text-sm text-slate-500">Pembahasan baru muncul setelah sesi selesai. Aturan skor bisa diubah di Pengaturan.</p>
      {sesiTerakhir?.id && <Link className="tombol-2" to={`/simulasi?sesi=${sesiTerakhir.id}`}>Lanjutkan simulasi terakhir</Link>}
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
      {!waktuSah && <p className="text-sm text-rose-700 dark:text-rose-400">Masukkan waktu dalam menit bulat antara 5 dan 240.</p>}
      {galat && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{galat}</p>}
      <button className="tombol" disabled={memulai || !waktuSah} onClick={mulai}>Mulai simulasi</button>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { mulaiSesi } from '../db';
import { materi, namaSubtopik, soal, soalById, subtopikKeTopik, sumberById, topik } from '../content';
import { buatIndeks, cari } from '../lib/pencarian';
import { Pengerjaan } from '../components/Pengerjaan';
import type { JenisDokumen, Soal } from '../types';

// Indeks dibuat sekali saat modul dimuat (±470 dokumen, cukup kecil untuk dicari di memori).
const indeks = buatIndeks(soal, materi, topik);
const materiById = new Map(materi.map((m) => [m.id, m]));
const batasTampilan = 50;

/** Cari kata di teks soal, opsi, pembahasan, dan kartu materi. Kueri tersimpan di URL (?q=). */
export default function Cari() {
  const [params, setParams] = useSearchParams();
  const kueri = params.get('q') ?? '';
  const [jenis, setJenis] = useState<JenisDokumen | ''>('');
  const [sesi, setSesi] = useState<{ id: number; soal: Soal[] } | null>(null);

  const semua = useMemo(() => cari(indeks, kueri, indeks.length), [kueri]);
  const hasilTersaring = jenis ? semua.filter((h) => h.jenis === jenis) : semua;
  const hasil = hasilTersaring.slice(0, batasTampilan);
  const jumlah = (j: JenisDokumen) => semua.filter((h) => h.jenis === j).length;

  async function kerjakan(s: Soal) {
    const id = await mulaiSesi('latihan', [s.id]);
    setSesi({ id, soal: [s] });
  }

  if (sesi) return <Pengerjaan sesiId={sesi.id} soal={sesi.soal} gaya="langsung" />;

  return (
    <div className="space-y-4">
      <div className="kartu space-y-3">
        <h1 className="text-2xl font-bold">Cari</h1>
        <input
          type="search"
          autoFocus
          aria-label="Cari soal dan materi"
          className="input text-base"
          placeholder="mis. dijkstra, fpb, binom, p02-07"
          value={kueri}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
        />
        <div className="flex flex-wrap gap-1 text-sm">
          {([['', 'Semua', semua.length], ['soal', 'Soal', jumlah('soal')], ['materi', 'Materi', jumlah('materi')]] as const).map(([j, label, n]) => (
            <button
              key={j}
              aria-pressed={jenis === j}
              onClick={() => setJenis(j)}
              className={`rounded-lg px-3 py-1 ${jenis === j ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-800'}`}
            >
              {label} ({n})
            </button>
          ))}
        </div>
      </div>

      {kueri.trim() && hasil.length === 0 && <p className="text-slate-500">Tidak ada hasil. Coba kata lain atau lebih sedikit kata.</p>}
      {hasilTersaring.length > hasil.length && (
        <p className="text-sm text-slate-500">Menampilkan {hasil.length} dari {hasilTersaring.length} hasil.</p>
      )}

      <ul className="space-y-3">
        {hasil.map((h) => {
          if (h.jenis === 'materi') {
            const m = materiById.get(h.id)!;
            return (
              <li key={h.id}>
                <Link to={`/materi/${subtopikKeTopik.get(m.subtopikId)}#${m.id}`} className="kartu block space-y-1 hover:border-indigo-400">
                  <p className="text-xs text-slate-500">Materi, {namaSubtopik.get(m.subtopikId)}</p>
                  <p className="font-semibold">{m.judul}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{h.cuplikan}</p>
                </Link>
              </li>
            );
          }
          const s = soalById.get(h.id)!;
          return (
            <li key={h.id} className="kartu space-y-2">
              <p className="text-xs text-slate-500">
                {sumberById.get(s.sumberId)?.judul} no. {s.nomorAsli} · {namaSubtopik.get(s.subtopikId)} · {s.tingkat} · <code>{s.id}</code>
              </p>
              <p className="text-base">{h.cuplikan}</p>
              <button className="tombol-2 text-sm" onClick={() => kerjakan(s)}>Kerjakan soal ini</button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

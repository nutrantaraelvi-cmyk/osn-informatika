import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ambilBahasa, db, simpanBahasa } from '../db';
import type { BahasaKode } from '../types';
import { linkDrive, materi, soal, sumber, sumberById, topik } from '../content';
import { Teks } from '../components/Teks';
import { BlokKode } from '../components/BlokKode';
import { TabelKebenaran } from '../components/TabelKebenaran';

/** /materi            → peta 7 topik
 *  /materi/:topikId   → kartu materi per subtopik + PDF sumber dari Drive */
export default function Materi() {
  const { topikId } = useParams();
  const baca = useLiveQuery(() => db.baca.toArray(), []) ?? [];
  const sudahBaca = new Set(baca.map((b) => b.materiId));
  const { hash } = useLocation();
  // Dari halaman Cari: /materi/md#m-md-logika → gulir ke kartu itu.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [hash, topikId]);

  if (!topikId) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {topik.map((t, i) => {
          const subIds = new Set(t.subtopik.map((s) => s.id));
          const kartu = materi.filter((m) => subIds.has(m.subtopikId));
          const jmlSoal = soal.filter((q) => subIds.has(q.subtopikId)).length;
          const pdf = sumber.filter((s) => s.topik.includes(t.id)).length;
          return (
            <Link key={t.id} to={`/materi/${t.id}`} className="kartu block hover:border-indigo-400">
              <p className="text-xs text-slate-500">Langkah {i + 1}</p>
              <h2 className="judul">{t.nama}</h2>
              <p className="text-sm text-slate-500">
                {kartu.length} kartu materi · {jmlSoal} soal · {pdf} PDF sumber
              </p>
            </Link>
          );
        })}
      </div>
    );
  }

  const t = topik.find((x) => x.id === topikId);
  if (!t) return <p>Topik tidak ditemukan.</p>;
  const pdf = sumber.filter((s) => s.topik.includes(t.id));

  return (
    <div className="space-y-6">
      <Link to="/materi" className="text-sm text-indigo-600">← Semua topik</Link>
      <h1 className="text-2xl font-semibold">{t.nama}</h1>

      {t.subtopik.map((st) => {
        const kartu = materi.filter((m) => m.subtopikId === st.id);
        const ada = soal.some((q) => q.subtopikId === st.id);
        return (
          <section key={st.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="judul">{st.nama}</h2>
              {ada && <Link className="tombol-2 text-sm" to={`/latihan?subtopik=${st.id}`}>Latihan subtopik ini</Link>}
            </div>
            {kartu.length === 0 && <p className="text-sm text-slate-500">Kartu materi belum ditulis. Baca dari PDF sumber di bawah.</p>}
            {kartu.map((m) => {
              const sb = sumberById.get(m.sumberId);
              return (
                <article key={m.id} id={m.id} className="kartu scroll-mt-32 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{m.judul}</h3>
                    <label className="flex items-center gap-1 text-xs text-slate-500">
                      <input
                        type="checkbox"
                        checked={sudahBaca.has(m.id)}
                        onChange={(e) =>
                          e.target.checked ? db.baca.put({ materiId: m.id, selesai: Date.now() }) : db.baca.delete(m.id)
                        }
                      />
                      sudah paham
                    </label>
                  </div>
                  <Teks isi={m.isi} />
                  {m.kode && <KodeTab kode={m.kode} />}
                  {sb && (
                    <a className="text-xs text-indigo-600" href={linkDrive(sb.driveFileId)} target="_blank" rel="noreferrer">
                      Sumber: {sb.file}
                    </a>
                  )}
                </article>
              );
            })}
            {st.id === 'md-logika' && <TabelKebenaran />}
          </section>
        );
      })}

      <section className="kartu space-y-2">
        <h2 className="judul">PDF sumber di Drive ({pdf.length})</h2>
        <ul className="space-y-1 text-sm">
          {pdf.map((s) => (
            <li key={s.id}>
              <a className="text-indigo-600" href={linkDrive(s.driveFileId)} target="_blank" rel="noreferrer">{s.file}</a>
              <span className="text-slate-500"> · {s.seri}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function KodeTab({ kode }: { kode: { pascal?: string; cpp?: string } }) {
  // Pilihan bahasa tersimpan di pengaturan (dipakai bersama semua kartu materi).
  const disimpan = useLiveQuery(() => ambilBahasa(), [], 'cpp' as BahasaKode);
  const tersedia = (['cpp', 'pascal'] as const).filter((b) => kode[b]);
  const aktif: BahasaKode = kode[disimpan] ? disimpan : tersedia[0];
  return (
    <div>
      <div className="flex gap-1" role="tablist">
        {tersedia.map((b) => (
          <button
            key={b}
            role="tab"
            aria-selected={aktif === b}
            onClick={() => simpanBahasa(b)}
            className={`rounded-t-lg px-3 py-1 text-sm font-medium ${aktif === b ? 'bg-slate-900 text-slate-100' : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}
          >
            {b === 'cpp' ? 'C++' : 'Pascal'}
          </button>
        ))}
      </div>
      <BlokKode kode={kode[aktif]!} bahasa={aktif} className="rounded-b-lg rounded-tr-lg rounded-tl-none" />
    </div>
  );
}

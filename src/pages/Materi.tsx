import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { db } from '../db';
import { linkDrive, materi, namaSubtopik, soal, sumber, sumberById, topik } from '../content';
import { Teks } from '../components/Teks';
import { LencanaTahap } from '../components/LencanaTahap';
import { usePenguasaan } from '../components/usePenguasaan';
import { siapLatihan } from '../lib/penguasaan';
import { TabelKebenaran } from '../components/TabelKebenaran';
import { KodeTab } from '../components/KodeTab';
import { CekCepat } from '../components/CekCepat';

/** /materi            → peta 7 topik
 *  /materi/:topikId   → kartu materi per subtopik + PDF sumber dari Drive */
export default function Materi() {
  const { topikId } = useParams();
  const baca = useLiveQuery(() => db.baca.toArray(), []) ?? [];
  const sudahBaca = new Set(baca.map((b) => b.materiId));
  const { hash } = useLocation();
  const { peta, rekomendasi } = usePenguasaan();
  // Dari halaman Cari: /materi/md#m-md-logika → gulir ke kartu itu.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [hash, topikId]);

  if (!topikId) {
    return (
      <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">Materi</h1>
        <p className="text-sm text-slate-500">
          Belajar dulu, baru latihan. Setiap subtopik: baca kartu → lihat contoh → jelaskan ulang → cek pemahaman 3 soal.
        </p>
      </header>
      {rekomendasi && (
        <Link to={`/belajar/${rekomendasi.subtopikId}`} className="kartu flex flex-wrap items-center justify-between gap-3 border-indigo-300 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/30">
          <span>
            <span className="block text-xs font-medium text-indigo-700 dark:text-indigo-300">
              {rekomendasi.alasan === 'perlu-ulang' ? 'Perlu diulang' : rekomendasi.alasan === 'lanjutkan' ? 'Lanjutkan belajar' : 'Mulai belajar'}
            </span>
            <span className="judul">{namaSubtopik.get(rekomendasi.subtopikId)}</span>
          </span>
          <span className="tombol">Belajar sekarang</span>
        </Link>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {topik.map((t, i) => {
          const subIds = new Set(t.subtopik.map((s) => s.id));
          const kartu = materi.filter((m) => subIds.has(m.subtopikId));
          const jmlSoal = soal.filter((q) => subIds.has(q.subtopikId)).length;
          const pdf = sumber.filter((s) => s.topik.includes(t.id)).length;
          const paham = t.subtopik.filter((st) => { const p = peta.get(st.id); return p && siapLatihan(p.tahap); }).length;
          return (
            <Link key={t.id} to={`/materi/${t.id}`} className="kartu flex items-start gap-4 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
              <span className="bulatan h-8 w-8 text-sm font-semibold" aria-label={`Langkah ${i + 1}`}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <h2 className="judul">{t.nama}</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  {kartu.length} kartu materi, {jmlSoal} soal, {pdf} PDF
                </p>
                <span className="mt-2 flex items-center gap-2 text-xs tabular-nums text-slate-500">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <span className="block h-full rounded-full bg-indigo-600 dark:bg-indigo-400" style={{ width: `${(paham / t.subtopik.length) * 100}%` }} />
                  </span>
                  {paham}/{t.subtopik.length} paham
                </span>
              </span>
            </Link>
          );
        })}
      </div>
      </div>
    );
  }

  const t = topik.find((x) => x.id === topikId);
  if (!t) return <p>Topik tidak ditemukan.</p>;
  const pdf = sumber.filter((s) => s.topik.includes(t.id));

  return (
    <div className="space-y-6">
      <Link to="/materi" className="text-sm text-indigo-600">← Semua topik</Link>
      <h1 className="text-2xl font-bold">{t.nama}</h1>

      {t.subtopik.map((st) => {
        const kartu = materi.filter((m) => m.subtopikId === st.id);
        const ada = soal.some((q) => q.subtopikId === st.id);
        const p = peta.get(st.id);
        return (
          <section key={st.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="judul flex flex-wrap items-center gap-2">
                {st.nama}
                {p && <LencanaTahap tahap={p.tahap} />}
              </h2>
              <span className="flex flex-wrap gap-2">
                {kartu.length > 0 && (
                  <Link className={`${p && siapLatihan(p.tahap) ? 'tombol-2' : 'tombol'} text-sm`} to={`/belajar/${st.id}`}>
                    {p && siapLatihan(p.tahap) ? 'Ulangi belajar' : 'Belajar langkah demi langkah'}
                  </Link>
                )}
                {ada && <Link className="tombol-2 text-sm" to={`/latihan?subtopik=${st.id}`}>Latihan</Link>}
              </span>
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
                      sudah dibaca
                    </label>
                  </div>
                  <Teks isi={m.isi} />
                  {m.kode && <KodeTab kode={m.kode} />}
                  <CekCepat daftar={m.cekCepat} />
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

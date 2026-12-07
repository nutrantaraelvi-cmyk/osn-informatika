import { linkDrive, soal, sumber } from '../content';

/** Daftar 61 PDF materi dari folder Drive, dikelompokkan per seri. */
export default function Sumber() {
  const seri = [...new Set(sumber.map((s) => s.seri))];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Sumber PDF</h1>
      {seri.map((nama) => {
        const isi = sumber.filter((s) => s.seri === nama);
        return (
          <section key={nama} className="kartu space-y-2">
            <h2 className="judul">
              {nama} <span className="text-sm font-normal text-slate-500">({isi.length} file)</span>
            </h2>
            <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
              {isi.map((s) => {
                const n = soal.filter((q) => q.sumberId === s.id).length;
                return (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                    <a className="text-indigo-600" href={linkDrive(s.driveFileId)} target="_blank" rel="noreferrer">
                      {s.judul}
                    </a>
                    <span className="shrink-0 text-xs text-slate-500">
                      {s.jenis === 'paket' ? (n ? `${n} soal masuk` : 'soal belum dimasukkan') : 'modul'}
                      {s.punyaPembahasan && ' · ada pembahasan'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p className="text-xs text-slate-500">Paket 12 tidak ada di folder Drive.</p>
    </div>
  );
}

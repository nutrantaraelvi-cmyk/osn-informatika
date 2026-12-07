import type { CekCepat as DataCekCepat } from '../types';
import { Teks } from './Teks';

/** Pertanyaan cek cepat di akhir kartu materi: jawab dulu di kepala/kertas, baru buka jawabannya. */
export function CekCepat({ daftar }: { daftar?: DataCekCepat[] }) {
  if (!daftar?.length) return null;
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/50 p-3 text-sm dark:border-indigo-800 dark:bg-indigo-950/20">
      <p className="font-semibold text-indigo-800 dark:text-indigo-300">Cek cepat: jawab dulu sebelum membuka</p>
      {daftar.map((c) => (
        <div key={c.tanya} className="space-y-1.5">
          <Teks isi={c.tanya} />
          <details>
            <summary className="cursor-pointer font-medium text-indigo-700 dark:text-indigo-400">Lihat jawaban</summary>
            <div className="mt-1.5 rounded-md bg-white p-2.5 dark:bg-slate-900">
              <Teks isi={c.jawab} />
            </div>
          </details>
        </div>
      ))}
    </div>
  );
}

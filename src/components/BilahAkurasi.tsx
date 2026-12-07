import type { Akurasi } from '../lib/statistik';

/** Bilah akurasi horizontal; merah < 60%, kuning < 80%, hijau ≥ 80% (target PRD). */
export function BilahAkurasi({ data }: { data: Akurasi[] }) {
  return (
    <ul className="space-y-3">
      {data.map((a) => {
        const persen = a.akurasi == null ? 0 : Math.round(a.akurasi * 100);
        const warna = a.akurasi == null ? 'bg-slate-300' : persen < 60 ? 'bg-rose-500' : persen < 80 ? 'bg-amber-500' : 'bg-emerald-500';
        return (
          <li key={a.id} className="text-sm">
            <div className="flex justify-between">
              <span>{a.nama}</span>
              <span className="tabular-nums text-slate-500">{a.akurasi == null ? 'belum dicoba' : `${persen}% (${a.benar}/${a.dijawab})`}</span>
            </div>
            <div className="relative mt-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
              <div className={`anim-bilah h-1.5 rounded-full ${warna}`} style={{ width: `${persen}%` }} />
              <span className="absolute -inset-y-1 left-[80%] w-px bg-slate-400 dark:bg-slate-500" title="Target 80%" />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

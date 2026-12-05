import type { Akurasi } from '../lib/statistik';

/** Bilah akurasi horizontal; merah < 60%, kuning < 80%, hijau ≥ 80% (target PRD). */
export function BilahAkurasi({ data }: { data: Akurasi[] }) {
  return (
    <ul className="space-y-2">
      {data.map((a) => {
        const persen = a.akurasi == null ? 0 : Math.round(a.akurasi * 100);
        const warna = a.akurasi == null ? 'bg-slate-300' : persen < 60 ? 'bg-rose-500' : persen < 80 ? 'bg-amber-500' : 'bg-emerald-500';
        return (
          <li key={a.id} className="text-sm">
            <div className="flex justify-between">
              <span>{a.nama}</span>
              <span className="text-slate-500">{a.akurasi == null ? 'belum dicoba' : `${persen >= 80 ? '⭐ ' : ''}${persen}% · ${a.benar}/${a.dijawab}`}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800">
              <div className={`anim-bilah h-2 rounded-full ${warna}`} style={{ width: `${persen}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

import { useLiveQuery } from 'dexie-react-hooks';
import { ambilBahasa, simpanBahasa } from '../db';
import type { BahasaKode } from '../types';
import { BlokKode } from './BlokKode';

export function KodeTab({ kode }: { kode: { pascal?: string; cpp?: string } }) {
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

import type { TahapPenguasaan } from '../types';
import { LABEL_TAHAP } from '../lib/penguasaan';

const GAYA: Record<TahapPenguasaan, string> = {
  belum: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  dibaca: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  paham: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
  mahir: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  'perlu-ulang': 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
};
const SIMBOL: Record<TahapPenguasaan, string> = { belum: '○', dibaca: '◐', paham: '●', mahir: '★', 'perlu-ulang': '↻' };

/** Label tahap penguasaan: simbol + teks, tidak hanya warna. */
export function LencanaTahap({ tahap, className = '' }: { tahap: TahapPenguasaan; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${GAYA[tahap]} ${className}`}>
      <span aria-hidden="true">{SIMBOL[tahap]}</span>
      {LABEL_TAHAP[tahap]}
    </span>
  );
}

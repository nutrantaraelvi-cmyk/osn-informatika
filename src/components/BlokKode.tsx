import { Fragment, useMemo } from 'react';
import { tebakBahasa, warnaiKode } from '../lib/warnaKode';
import type { BahasaKode, JenisToken } from '../types';

const WARNA_TOKEN: Record<JenisToken, string> = {
  'kata-kunci': 'text-violet-300',
  tipe: 'text-cyan-300',
  angka: 'text-amber-300',
  string: 'text-emerald-300',
  komentar: 'text-slate-400 italic',
  praprosesor: 'text-rose-300',
  fungsi: 'text-sky-300',
  teks: 'text-slate-100',
};

export function BlokKode({ kode, bahasa, nomorBaris = true, className }: {
  kode: string;
  bahasa?: BahasaKode;
  nomorBaris?: boolean;
  className?: string;
}) {
  const barisKode = useMemo(() => warnaiKode(kode, bahasa ?? tebakBahasa(kode)), [kode, bahasa]);

  return (
    <pre className={`min-w-0 max-w-full overflow-x-auto rounded-lg bg-slate-900 p-3 text-sm leading-relaxed text-slate-100 dark:bg-slate-950 dark:ring-1 dark:ring-slate-800 ${className ?? ''}`}>
      <code className="grid w-max grid-flow-col gap-x-3">
        {nomorBaris && (
          <span aria-hidden="true" className="select-none text-right text-slate-400 tabular-nums">
            {barisKode.map((_, indeks) => (
              <span key={indeks} data-nomor={indeks + 1} className="block after:content-[attr(data-nomor)]" />
            ))}
          </span>
        )}
        <span>
          {barisKode.map((baris, indeks) => (
            <Fragment key={indeks}>
              {indeks > 0 && '\n'}
              {baris.map(({ teks, jenis }, urutan) => (
                <span key={urutan} className={WARNA_TOKEN[jenis]}>{teks}</span>
              ))}
            </Fragment>
          ))}
        </span>
      </code>
    </pre>
  );
}

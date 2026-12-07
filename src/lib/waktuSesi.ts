import type { Sesi } from '../types';

export function batasWaktuSesi({ mulai, batasDetik }: Pick<Sesi, 'mulai' | 'batasDetik'>): number | undefined {
  return batasDetik && batasDetik > 0 ? mulai + batasDetik * 1000 : undefined;
}

export function sisaDetikSesi(berakhirPada: number, sekarang: number): number {
  return Math.max(0, Math.ceil((berakhirPada - sekarang) / 1000));
}

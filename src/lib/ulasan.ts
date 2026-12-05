import type { JadwalUlasan } from '../types';

const HARI = 24 * 60 * 60 * 1000;
export const INTERVAL_HARI = [1, 3, 7] as const;

/**
 * Perbarui jadwal spaced repetition setelah soal dijawab.
 * - Salah: masuk/kembali ke antrean, muncul lagi besok.
 * - Benar saat diulas: naik ke interval berikutnya (1 → 3 → 7 hari).
 *   Setelah benar 3x beruntun, soal keluar dari antrean (mengembalikan null).
 */
export function perbaruiJadwal(
  lama: JadwalUlasan | undefined,
  soalId: string,
  benar: boolean,
  sekarang: number,
): JadwalUlasan | null {
  if (!benar) {
    return { soalId, intervalHari: INTERVAL_HARI[0], benarBeruntun: 0, jatuhTempo: sekarang + INTERVAL_HARI[0] * HARI };
  }
  if (!lama) return null; // benar & belum pernah salah: tidak perlu diulas
  const beruntun = lama.benarBeruntun + 1;
  if (beruntun >= INTERVAL_HARI.length) return null;
  const interval = INTERVAL_HARI[beruntun];
  return { soalId, intervalHari: interval, benarBeruntun: beruntun, jatuhTempo: sekarang + interval * HARI };
}

export function jatuhTempo(jadwal: JadwalUlasan[], sekarang: number): JadwalUlasan[] {
  return jadwal.filter((j) => j.jatuhTempo <= sekarang).sort((a, b) => a.jatuhTempo - b.jatuhTempo);
}

import type { AturanSkor, Opsi, Soal } from '../types';

export interface Rekap {
  benar: number;
  salah: number;
  kosong: number;
  skor: number;
  skorMaks: number;
}

/** Hitung skor satu sesi dari jawaban (null = tidak dijawab). */
export function hitungSkor(
  soal: Soal[],
  pilihan: Record<string, Opsi | null | undefined>,
  aturan: AturanSkor,
): Rekap {
  let benar = 0;
  let salah = 0;
  let kosong = 0;
  for (const s of soal) {
    const p = pilihan[s.id];
    if (p == null) kosong++;
    else if (p === s.kunci) benar++;
    else salah++;
  }
  return {
    benar,
    salah,
    kosong,
    skor: benar * aturan.benar + salah * aturan.salah + kosong * aturan.kosong,
    skorMaks: soal.length * aturan.benar,
  };
}

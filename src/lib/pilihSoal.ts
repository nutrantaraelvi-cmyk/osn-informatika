import type { Akurasi } from './statistik';
import type { Soal, Tingkat } from '../types';
import { kocok } from './acak';

export interface FilterSoal {
  topikId?: string;
  subtopikIds?: string[];
  sumberId?: string;
  tingkat?: Tingkat[];
}

export function saring(soal: Soal[], f: FilterSoal, subtopikKeTopik: Map<string, string>): Soal[] {
  return soal.filter(
    (s) =>
      (!f.topikId || subtopikKeTopik.get(s.subtopikId) === f.topikId) &&
      (!f.subtopikIds?.length || f.subtopikIds.includes(s.subtopikId)) &&
      (!f.sumberId || s.sumberId === f.sumberId || s.labelSumberLain?.includes(f.sumberId)) &&
      (!f.tingkat?.length || f.tingkat.includes(s.tingkat)),
  );
}

/**
 * Mode adaptif: `porsiLemah` (bawaan 60%) soal diambil dari subtopik dengan
 * akurasi terendah (subtopik yang belum pernah dicoba dianggap paling lemah),
 * sisanya diambil acak dari kumpulan soal.
 */
export function pilihAdaptif(
  kandidat: Soal[],
  akurasi: Akurasi[],
  jumlah: number,
  acak: () => number = Math.random,
  porsiLemah = 0.6,
): Soal[] {
  const nilai = new Map(akurasi.map((a) => [a.id, a.akurasi ?? -1]));
  const subtopikAda = [...new Set(kandidat.map((s) => s.subtopikId))];
  subtopikAda.sort((a, b) => (nilai.get(a) ?? -1) - (nilai.get(b) ?? -1));
  const lemah = new Set(subtopikAda.slice(0, Math.max(1, Math.ceil(subtopikAda.length / 3))));

  const dariLemah = kocok(kandidat.filter((s) => lemah.has(s.subtopikId)), acak);
  const target = Math.min(Math.round(jumlah * porsiLemah), dariLemah.length);
  const dipilih = dariLemah.slice(0, target);
  const sudah = new Set(dipilih.map((s) => s.id));
  const sisa = kocok(kandidat.filter((s) => !sudah.has(s.id)), acak);
  return kocok([...dipilih, ...sisa.slice(0, jumlah - dipilih.length)], acak);
}

/** Soal yang boleh dipakai di Simulasi: soal dengan data cacat di PDF tidak ikut menentukan skor. */
export function layakSimulasi(s: Soal): boolean {
  return !s.dataCacat;
}

/** Nomor soal di paket tertentu: nomorAsli untuk paket asalnya, nomorSumberLain untuk paket lain. */
export function nomorDiPaket(s: Soal, sumberId: string): number | undefined {
  return s.sumberId === sumberId ? s.nomorAsli : s.nomorSumberLain?.[sumberId];
}

/**
 * Simulasi "urutan asli" satu paket: termasuk soal yang disimpan di paket lain tetapi juga
 * muncul di paket ini (labelSumberLain), diurutkan menurut nomornya di paket ini.
 * Soal dengan data cacat dilewati.
 */
export function soalPaketAsli(soal: Soal[], sumberId: string): Soal[] {
  return soal
    .filter((s) => layakSimulasi(s) && nomorDiPaket(s, sumberId) !== undefined)
    .sort((a, b) => nomorDiPaket(a, sumberId)! - nomorDiPaket(b, sumberId)!);
}

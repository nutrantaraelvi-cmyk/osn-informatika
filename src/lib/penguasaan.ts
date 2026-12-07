import type { Jawaban, PenguasaanSubtopik, Sesi, Soal, TahapPenguasaan, Tingkat, Topik } from '../types';
import { kocok } from './acak';

/** Banyak soal di cek pemahaman satu subtopik. */
export const JUMLAH_SOAL_CEK = 3;
/** Jawaban terbaru per subtopik yang dipakai untuk menilai "mahir" / "perlu diulang". */
const JENDELA = 10;
export const MIN_MAHIR = 5;
export const AKURASI_MAHIR = 0.8;
const AKURASI_ULANG = 0.5;
const MIN_ULANG = 3;

/** Lulus cek pemahaman jika benar ≥ 2/3 soal (2 dari 3, 2 dari 2, 1 dari 1). */
export const batasLulus = (total: number) => Math.ceil((total * 2) / 3);

export const kunciRingkasan = (subtopikId: string) => `materi:${subtopikId}`;

export const LABEL_TAHAP: Record<TahapPenguasaan, string> = {
  belum: 'Belum dipelajari',
  dibaca: 'Sudah dibaca',
  paham: 'Paham',
  mahir: 'Mahir',
  'perlu-ulang': 'Perlu diulang',
};

/** Siap latihan = sudah lulus cek pemahaman (atau sudah mahir dari latihan). */
export const siapLatihan = (t: TahapPenguasaan) => t === 'paham' || t === 'mahir';

interface DataPenguasaan {
  materiPerSubtopik: Map<string, string[]>; // subtopikId → id kartu materi
  soalById: Map<string, Soal>;
  dibaca: Set<string>; // id kartu materi yang sudah dibaca
  ringkasan: Set<string>; // id subtopik yang punya ringkasan kata-kata sendiri
  sesi: Sesi[];
  jawaban: Jawaban[];
}

/**
 * Tahap penguasaan setiap subtopik:
 * - belum: ada kartu materi yang belum dibaca
 * - dibaca: semua kartu dibaca, cek pemahaman belum lulus
 * - paham: cek pemahaman terakhir lulus (subtopik tanpa soal: semua kartu dibaca + ringkasan ditulis)
 * - mahir: ≥ 5 dari 10 jawaban terbaru dan akurasinya ≥ 80%
 * - perlu-ulang: sudah dibaca/paham, tetapi akurasi ≥ 3 jawaban terbaru < 50%
 */
export function hitungPenguasaan(topik: Topik[], d: DataPenguasaan): PenguasaanSubtopik[] {
  const subDariSoal = (id: string) => d.soalById.get(id)?.subtopikId;
  const adaSoal = new Set([...d.soalById.values()].map((s) => s.subtopikId));

  // Jawaban terbaru per subtopik (semua mode).
  const perSub = new Map<string, boolean[]>();
  for (const j of [...d.jawaban].sort((a, b) => a.waktu - b.waktu)) {
    const sub = subDariSoal(j.soalId);
    if (!sub || j.pilihan == null) continue;
    perSub.set(sub, [...(perSub.get(sub) ?? []), j.benar]);
  }

  // Cek pemahaman terakhir yang selesai per subtopik.
  const jwbSesi = new Map<number, Jawaban[]>();
  for (const j of d.jawaban) jwbSesi.set(j.sesiId, [...(jwbSesi.get(j.sesiId) ?? []), j]);
  const cek = new Map<string, PenguasaanSubtopik['cekTerakhir']>();
  for (const s of d.sesi.filter((x) => x.mode === 'belajar' && x.selesai != null && x.id != null).sort((a, b) => a.mulai - b.mulai)) {
    const sub = subDariSoal(s.soalIds[0] ?? '');
    if (!sub || s.soalIds.some((id) => subDariSoal(id) !== sub)) continue;
    const benar = (jwbSesi.get(s.id!) ?? []).filter((j) => j.benar).length;
    const total = s.soalIds.length;
    cek.set(sub, { benar, total, lulus: benar >= batasLulus(total), waktu: s.selesai! });
  }

  return topik.flatMap((t) =>
    t.subtopik.map((st) => {
      const kartu = d.materiPerSubtopik.get(st.id) ?? [];
      const kartuDibaca = kartu.filter((id) => d.dibaca.has(id)).length;
      const terbaru = (perSub.get(st.id) ?? []).slice(-JENDELA);
      const benar = terbaru.filter(Boolean).length;
      const akurasi = terbaru.length ? benar / terbaru.length : null;
      const c = cek.get(st.id) ?? null;
      const punyaSoal = adaSoal.has(st.id);
      const punyaRingkasan = d.ringkasan.has(st.id);
      const semuaDibaca = kartuDibaca === kartu.length;

      let tahap: TahapPenguasaan = 'belum';
      if (semuaDibaca && kartu.length > 0) tahap = 'dibaca';
      if (c?.lulus || (!punyaSoal && semuaDibaca && kartu.length > 0 && punyaRingkasan)) tahap = 'paham';
      if (terbaru.length >= MIN_MAHIR && akurasi! >= AKURASI_MAHIR) tahap = 'mahir';
      else if (tahap !== 'belum' && terbaru.length >= MIN_ULANG && akurasi! < AKURASI_ULANG) tahap = 'perlu-ulang';

      return {
        id: st.id,
        tahap,
        kartuDibaca,
        kartuTotal: kartu.length,
        adaSoal: punyaSoal,
        adaRingkasan: punyaRingkasan,
        cekTerakhir: c,
        dijawab: terbaru.length,
        akurasi,
      };
    }),
  );
}

const URUT_TINGKAT: Tingkat[] = ['mudah', 'sedang', 'sulit'];

/**
 * Soal cek pemahaman: yang termudah dulu (mudah → sedang → sulit), tanpa contoh terbimbing.
 * Soal yang sudah dipakai di cek sebelumnya ditaruh paling belakang, supaya ulangan memakai soal lain.
 */
export function pilihSoalCek(
  soalSubtopik: Soal[],
  contohId: string | undefined,
  sudahDipakai: Set<string>,
  acak: () => number = Math.random,
  jumlah = JUMLAH_SOAL_CEK,
): Soal[] {
  const kandidat = soalSubtopik.filter((s) => s.id !== contohId);
  const urut = (xs: Soal[]) => URUT_TINGKAT.flatMap((t) => kocok(xs.filter((s) => s.tingkat === t), acak));
  const baru = urut(kandidat.filter((s) => !sudahDipakai.has(s.id)));
  const lama = urut(kandidat.filter((s) => sudahDipakai.has(s.id)));
  const dipilih = [...baru, ...lama].slice(0, jumlah);
  // Tampilkan dari yang termudah.
  return dipilih.sort((a, b) => URUT_TINGKAT.indexOf(a.tingkat) - URUT_TINGKAT.indexOf(b.tingkat));
}

export interface Rekomendasi {
  subtopikId: string;
  alasan: 'perlu-ulang' | 'lanjutkan' | 'mulai';
}

/**
 * Subtopik berikutnya yang sebaiknya dipelajari, mengikuti urutan belajar:
 * dulu yang perlu diulang, lalu yang sudah dibaca tapi belum paham, lalu yang belum dimulai.
 * null = semua subtopik sudah paham/mahir.
 */
export function rekomendasiBelajar(penguasaan: PenguasaanSubtopik[]): Rekomendasi | null {
  const ulang = penguasaan.find((p) => p.tahap === 'perlu-ulang');
  if (ulang) return { subtopikId: ulang.id, alasan: 'perlu-ulang' };
  const sedang = penguasaan.find((p) => p.tahap === 'dibaca' || (p.tahap === 'belum' && p.kartuDibaca > 0));
  if (sedang) return { subtopikId: sedang.id, alasan: 'lanjutkan' };
  const belum = penguasaan.find((p) => p.tahap === 'belum' && p.kartuTotal > 0);
  return belum ? { subtopikId: belum.id, alasan: 'mulai' } : null;
}

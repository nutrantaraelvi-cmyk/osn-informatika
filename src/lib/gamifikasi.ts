import type { Jawaban, Sesi, Soal } from '../types';

// ===== XP =====

/** XP per jawaban: benar dihargai sesuai tingkat, salah tetap dapat XP usaha. */
export const XP_BENAR = { mudah: 10, sedang: 15, sulit: 20 } as const;
export const XP_USAHA = 2;

export function xpJawaban(j: Jawaban, s: Soal | undefined): number {
  if (j.pilihan == null || !s) return 0;
  if (!j.benar) return XP_USAHA;
  const xp = XP_BENAR[s.tingkat];
  return j.pakaiPetunjuk ? Math.round(xp / 2) : xp;
}

export function totalXp(jawaban: Jawaban[], soalById: Map<string, Soal>): number {
  return jawaban.reduce((n, j) => n + xpJawaban(j, soalById.get(j.soalId)), 0);
}

// ===== Level =====

export const GELAR = [
  'Pemula',
  'Penjelajah Bit',
  'Perakit Algoritma',
  'Pemburu Bug',
  'Penakluk Graf',
  'Master DP',
  'Calon Medalis',
  'Legenda OSN',
] as const;

export interface InfoLevel {
  level: number; // mulai dari 1
  gelar: string;
  xpDiLevel: number; // XP yang sudah terkumpul di level ini
  xpPerlu: number; // XP untuk naik ke level berikutnya
}

/** Biaya naik dari level L ke L+1: 100, 150, 200, ... */
export const biayaLevel = (level: number) => 100 + 50 * (level - 1);

export function infoLevel(xp: number): InfoLevel {
  let level = 1;
  let sisa = xp;
  while (sisa >= biayaLevel(level)) {
    sisa -= biayaLevel(level);
    level++;
  }
  const gelar = GELAR[Math.min(Math.floor((level - 1) / 2), GELAR.length - 1)];
  return { level, gelar, xpDiLevel: sisa, xpPerlu: biayaLevel(level) };
}

// ===== Streak hari =====

/** Nomor hari lokal. `offsetMenit` = Date#getTimezoneOffset() (WIB = -420). */
export const nomorHari = (t: number, offsetMenit: number) => Math.floor((t - offsetMenit * 60000) / 864e5);

/**
 * Jumlah hari berturut-turut dengan minimal satu jawaban.
 * Streak masih hidup kalau hari terakhir belajar adalah hari ini atau kemarin.
 */
export function streakHari(jawaban: Jawaban[], sekarang: number, offsetMenit: number): number {
  const hari = new Set(jawaban.map((j) => nomorHari(j.waktu, offsetMenit)));
  let h = nomorHari(sekarang, offsetMenit);
  if (!hari.has(h)) h--;
  let n = 0;
  while (hari.has(h)) {
    n++;
    h--;
  }
  return n;
}

/** Benar beruntun terpanjang sepanjang riwayat (urut waktu). */
export function comboTerpanjang(jawaban: Jawaban[]): number {
  let maks = 0;
  let kini = 0;
  for (const j of [...jawaban].sort((a, b) => a.waktu - b.waktu)) {
    if (j.pilihan == null) continue;
    kini = j.benar ? kini + 1 : 0;
    maks = Math.max(maks, kini);
  }
  return maks;
}

// ===== Lencana =====

export interface Lencana {
  id: string;
  ikon: string;
  nama: string;
  syarat: string;
  dapat: boolean;
}

export function daftarLencana(
  jawaban: Jawaban[],
  sesi: Sesi[],
  soalById: Map<string, Soal>,
  subtopikKeTopik: Map<string, string>,
  jumlahTopik: number,
  sekarang: number,
  offsetMenit: number,
): Lencana[] {
  const dijawab = jawaban.filter((j) => j.pilihan != null);
  const benar = dijawab.filter((j) => j.benar).length;
  const combo = comboTerpanjang(jawaban);
  const streak = streakHari(jawaban, sekarang, offsetMenit);
  const topikDicoba = new Set(
    dijawab.map((j) => subtopikKeTopik.get(soalById.get(j.soalId)?.subtopikId ?? '')).filter(Boolean),
  );
  const mingguIni = dijawab.filter((j) => j.waktu >= sekarang - 7 * 864e5).length;
  const selesai = sesi.filter((s) => s.selesai);
  const sempurna = selesai.some((s) => {
    if (s.soalIds.length < 5) return false;
    const js = jawaban.filter((j) => j.sesiId === s.id);
    return s.soalIds.every((id) => js.some((j) => j.soalId === id && j.benar));
  });
  const sulitBenar = dijawab.filter((j) => j.benar && soalById.get(j.soalId)?.tingkat === 'sulit').length;

  const l = (id: string, ikon: string, nama: string, syarat: string, dapat: boolean): Lencana => ({ id, ikon, nama, syarat, dapat });
  return [
    l('langkah-pertama', '🚀', 'Langkah Pertama', 'Jawab 1 soal', dijawab.length >= 1),
    l('sepuluh-benar', '🎯', 'Tepat Sasaran', '10 jawaban benar', benar >= 10),
    l('seratus-benar', '💯', 'Seratus!', '100 jawaban benar', benar >= 100),
    l('combo-5', '🔥', 'Panas!', '5 benar beruntun', combo >= 5),
    l('combo-10', '⚡', 'Tak Terbendung', '10 benar beruntun', combo >= 10),
    l('streak-3', '📅', 'Konsisten', 'Belajar 3 hari beruntun', streak >= 3),
    l('streak-7', '🏆', 'Seminggu Penuh', 'Belajar 7 hari beruntun', streak >= 7),
    l('sulit-10', '🧠', 'Otak Encer', '10 soal sulit benar', sulitBenar >= 10),
    l('penjelajah', '🧭', 'Penjelajah', 'Coba semua topik', topikDicoba.size >= jumlahTopik),
    l('target-minggu', '📈', 'Target Mingguan', '60 soal dalam 7 hari', mingguIni >= 60),
    l('sempurna', '⭐', 'Sempurna', 'Sesi ≥ 5 soal tanpa salah', sempurna),
    l('simulator', '⏱️', 'Siap Tempur', 'Selesaikan 1 simulasi', selesai.some((s) => s.mode === 'simulasi')),
  ];
}

// ===== Hasil sesi =====

/** 0–3 bintang dari persentase benar (≥ 80% = 3, sesuai target PRD). */
export function bintang(benar: number, total: number): number {
  if (total === 0) return 0;
  const p = benar / total;
  return p >= 0.8 ? 3 : p >= 0.6 ? 2 : p >= 0.3 ? 1 : 0;
}

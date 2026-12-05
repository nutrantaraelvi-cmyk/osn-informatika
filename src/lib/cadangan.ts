import type { Cadangan, DataProgres, Evaluasi, RekapMinggu } from '../types';

const TABEL = ['sesi', 'jawaban', 'ulasan', 'catatan', 'baca', 'pengaturan'] as const;

/** Susun file cadangan versi 2 dari data mentah dan ringkasan yang sudah dihitung. */
export function susunCadangan(
  data: DataProgres,
  perTopik: Cadangan['ringkasan']['perTopik'],
  perMinggu: RekapMinggu[],
  evaluasi: Evaluasi,
  sekarang: number,
): Cadangan {
  const isi = data.jawaban.filter((j) => j.pilihan != null);
  const benar = isi.filter((j) => j.benar).length;
  return {
    versi: 2,
    aplikasi: 'osnk-belajar',
    diekspor: new Date(sekarang).toISOString(),
    ringkasan: {
      totalJawaban: isi.length,
      totalSesi: data.sesi.length,
      akurasiTotal: isi.length ? benar / isi.length : null,
      perTopik,
      perMinggu,
      evaluasi: { skor: evaluasi.skor, label: evaluasi.label },
    },
    data,
  };
}

/**
 * Baca isi file cadangan (versi 1 lama atau versi 2) menjadi data progres.
 * Melempar Error dengan pesan yang jelas jika formatnya tidak dikenali.
 */
export function bacaCadangan(json: string): DataProgres {
  let d: unknown;
  try {
    d = JSON.parse(json);
  } catch {
    throw new Error('File bukan JSON yang valid');
  }
  if (typeof d !== 'object' || d === null) throw new Error('Format cadangan tidak dikenali');
  const o = d as Record<string, unknown>;
  const sumber = o.versi === 2 ? (o.data as Record<string, unknown> | undefined) : o.versi === 1 ? o : undefined;
  if (!sumber) throw new Error('Format cadangan tidak dikenali');
  for (const t of TABEL) {
    if (!Array.isArray(sumber[t])) throw new Error(`Bagian "${t}" tidak ada di file cadangan`);
  }
  return Object.fromEntries(TABEL.map((t) => [t, sumber[t]])) as unknown as DataProgres;
}

/** Nama file: progres-osnk-2026-12-05.json */
export const namaFileCadangan = (tanggalIso: string) => `progres-osnk-${tanggalIso}.json`;

/** Perlu diingatkan jika belum pernah ekspor atau terakhir ekspor ≥ 7 hari lalu (dan sudah ada progres). */
export function perluCadangan(terakhirEkspor: number | undefined, adaProgres: boolean, sekarang: number): boolean {
  if (!adaProgres) return false;
  return terakhirEkspor == null || sekarang - terakhirEkspor >= 7 * 864e5;
}

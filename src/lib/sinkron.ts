import type { Baca, Catatan, DataProgres, JadwalUlasan, Jawaban, Sesi } from '../types';
import { perbaruiJadwal } from './ulasan';

/** Pengaturan milik perangkat ini saja: tidak diunggah dan tidak ditimpa saat sinkron. */
export const KUNCI_PENGATURAN_LOKAL = ['sinkron', 'terakhirEkspor'];

/**
 * Id sesi di IndexedDB adalah autoincrement per perangkat, jadi sesi #3 di laptop bisa berbeda
 * dengan sesi #3 di HP. Identitas sesi yang stabil: mode + waktu mulai (milidetik).
 */
const kunciSesi = (s: Sesi) => `${s.mode}|${s.mulai}`;

/** Pilih versi sesi yang lebih "maju": yang sudah selesai, lalu yang selesai paling akhir. */
function sesiTerbaru(a: Sesi, b: Sesi): Sesi {
  if (a.selesai == null) return b.selesai == null ? a : b;
  if (b.selesai == null) return a;
  return b.selesai > a.selesai ? b : a;
}

/**
 * Gabungkan progres dua perangkat tanpa kehilangan data:
 * - sesi: gabungan berdasarkan mode+mulai. Id sesi LOKAL tidak pernah berubah (sesi yang sedang
 *   dikerjakan tetap aman); sesi yang hanya ada di perangkat lain diberi id baru setelah id lokal terbesar
 * - jawaban: satu per (sesi, soal), ambil yang waktunya paling akhir; sesiId mengikuti id sesi baru
 * - ulasan: dihitung ulang dari jawaban sesi yang sudah selesai (sama seperti selesaikanSesi),
 *   supaya soal yang sudah lulus di satu perangkat tidak muncul lagi dari perangkat lain
 * - catatan: versi yang paling akhir diubah; baca: gabungan, ambil waktu selesai paling awal
 * - pengaturan: gabungan; jika bentrok, milik perangkat ini yang dipakai
 */
export function gabungProgres(lokal: DataProgres, jauh: DataProgres): DataProgres {
  // --- sesi ---
  const sesiPerKunci = new Map<string, Sesi>();
  for (const s of [...jauh.sesi, ...lokal.sesi]) {
    const k = kunciSesi(s);
    const ada = sesiPerKunci.get(k);
    sesiPerKunci.set(k, ada ? sesiTerbaru(ada, s) : s);
  }
  const idBaru = new Map<string, number>(); // kunciSesi -> id di hasil gabungan
  for (const s of lokal.sesi) if (s.id != null) idBaru.set(kunciSesi(s), s.id);
  let idBerikut = Math.max(0, ...idBaru.values()) + 1;
  const daftarSesi = [...sesiPerKunci.entries()].sort((a, b) => a[1].mulai - b[1].mulai || a[0].localeCompare(b[0]));
  for (const [k] of daftarSesi) if (!idBaru.has(k)) idBaru.set(k, idBerikut++);
  const sesi: Sesi[] = daftarSesi
    .map(([k, s]) => ({ ...s, id: idBaru.get(k)! }))
    .sort((a, b) => a.id - b.id);

  // --- jawaban ---
  const kunciDariId = (data: DataProgres) => new Map(data.sesi.map((s) => [s.id, kunciSesi(s)]));
  const jawabanPerKunci = new Map<string, Jawaban>();
  for (const [data, petaId] of [[jauh, kunciDariId(jauh)], [lokal, kunciDariId(lokal)]] as const) {
    for (const j of data.jawaban) {
      const ks = petaId.get(j.sesiId);
      if (ks == null) continue; // jawaban yatim (sesinya tidak ada) dibuang
      const k = `${ks}|${j.soalId}`;
      const ada = jawabanPerKunci.get(k);
      if (!ada || j.waktu >= ada.waktu) jawabanPerKunci.set(k, { ...j, sesiId: idBaru.get(ks)! });
    }
  }
  const jawaban = [...jawabanPerKunci.values()]
    .sort((a, b) => a.waktu - b.waktu || a.sesiId - b.sesiId || a.soalId.localeCompare(b.soalId))
    .map((j, i) => ({ ...j, id: i + 1 }));

  return {
    sesi,
    jawaban,
    ulasan: hitungUlangUlasan(sesi, jawaban),
    catatan: gabungKunci<Catatan>(jauh.catatan, lokal.catatan, (c) => c.kunci, (a, b) => (b.diubah >= a.diubah ? b : a)),
    baca: gabungKunci<Baca>(jauh.baca, lokal.baca, (b) => b.materiId, (a, b) => (b.selesai < a.selesai ? b : a)),
    pengaturan: gabungKunci(jauh.pengaturan, lokal.pengaturan, (p) => p.kunci, (_a, b) => b),
  };
}

/** Gabungkan dua daftar berdasarkan kunci; `pilih(lama, baru)` memutuskan saat bentrok. */
function gabungKunci<T>(a: T[], b: T[], kunci: (x: T) => string, pilih: (lama: T, baru: T) => T): T[] {
  const peta = new Map<string, T>();
  for (const x of [...a, ...b]) {
    const k = kunci(x);
    const ada = peta.get(k);
    peta.set(k, ada ? pilih(ada, x) : x);
  }
  return [...peta.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([, v]) => v);
}

/** Ulangi perbaruiJadwal untuk setiap sesi selesai, urut waktu selesai (meniru selesaikanSesi). */
export function hitungUlangUlasan(sesi: Sesi[], jawaban: Jawaban[]): JadwalUlasan[] {
  const perSesi = new Map<number, Jawaban[]>();
  for (const j of jawaban) perSesi.set(j.sesiId, [...(perSesi.get(j.sesiId) ?? []), j]);
  const jadwal = new Map<string, JadwalUlasan>();
  for (const s of sesi.filter((x) => x.selesai != null).sort((a, b) => a.selesai! - b.selesai!)) {
    for (const j of perSesi.get(s.id!) ?? []) {
      if (j.pilihan == null) continue;
      const baru = perbaruiJadwal(jadwal.get(j.soalId), j.soalId, j.benar, s.selesai!);
      if (baru) jadwal.set(j.soalId, baru);
      else jadwal.delete(j.soalId);
    }
  }
  return [...jadwal.values()].sort((a, b) => a.soalId.localeCompare(b.soalId));
}

/** Data yang diunggah: tanpa pengaturan khusus perangkat (termasuk anon key & kode). */
export function siapUnggah(data: DataProgres): DataProgres {
  return { ...data, pengaturan: data.pengaturan.filter((p) => !KUNCI_PENGATURAN_LOKAL.includes(p.kunci)) };
}

// Base32 tanpa huruf yang mirip (l/1, o/0): tepat 32 karakter, jadi setiap 5 bit acak = 1 karakter.
const ABJAD_KODE = 'abcdefghijkmnpqrstuvwxyz23456789';

/** 16 byte acak (128 bit) → 26 karakter. Panggil dengan crypto.getRandomValues(new Uint8Array(16)). */
export function buatKodeSinkron(acak: Uint8Array): string {
  if (acak.length < 16) throw new Error('Butuh minimal 16 byte acak.');
  let bit = 0;
  let nilai = 0;
  let kode = '';
  for (const b of acak) {
    nilai = (nilai << 8) | b;
    bit += 8;
    while (bit >= 5) {
      kode += ABJAD_KODE[(nilai >>> (bit - 5)) & 31];
      bit -= 5;
    }
    nilai &= (1 << bit) - 1;
  }
  if (bit > 0) kode += ABJAD_KODE[(nilai << (5 - bit)) & 31];
  return kode;
}

export function kodeSah(kode: string): boolean {
  return kode.length >= 20 && /^[a-z0-9-]+$/.test(kode);
}

export function normalisasiUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

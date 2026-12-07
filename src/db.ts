import Dexie, { type EntityTable } from 'dexie';
import type { AturanSkor, BahasaKode, Baca, Catatan, DataProgres, JadwalUlasan, Jawaban, ModeSesi, Opsi, PengaturanEfek, PengaturanSinkron, Sesi } from './types';
import { EFEK_BAWAAN, SKOR_BAWAAN } from './types';
import { soalById, subtopikKeTopik, topik } from './content';
import { hitungSkor } from './lib/skor';
import { batasWaktuSesi } from './lib/waktuSesi';
import { perbaruiJadwal } from './lib/ulasan';
import { akurasiPerSubtopik, akurasiPerTopik } from './lib/statistik';
import { evaluasiEfektivitas, rekapMingguan, tanggalIso } from './lib/insight';
import { bacaCadangan, namaFileCadangan, susunCadangan } from './lib/cadangan';
import { gabungProgres, KUNCI_PENGATURAN_LOKAL, siapUnggah } from './lib/sinkron';
import { ambilProgresJauh, simpanProgresJauh } from './supabase';
import { kunciRingkasan } from './lib/penguasaan';

class DbBelajar extends Dexie {
  sesi!: EntityTable<Sesi, 'id'>;
  jawaban!: EntityTable<Jawaban, 'id'>;
  ulasan!: EntityTable<JadwalUlasan, 'soalId'>;
  catatan!: EntityTable<Catatan, 'kunci'>;
  baca!: EntityTable<Baca, 'materiId'>;
  pengaturan!: EntityTable<{ kunci: string; nilai: unknown }, 'kunci'>;

  constructor() {
    super('osnk-belajar');
    this.version(1).stores({
      sesi: '++id, mode, mulai',
      jawaban: '++id, sesiId, soalId, waktu, [sesiId+soalId]',
      ulasan: 'soalId, jatuhTempo',
      catatan: 'kunci',
      baca: 'materiId',
      pengaturan: 'kunci',
    });
  }
}

export const db = new DbBelajar();
const tabelProgres = [db.sesi, db.jawaban, db.ulasan, db.catatan, db.baca, db.pengaturan];

// ===== Pengaturan =====

export async function ambilAturanSkor(): Promise<AturanSkor> {
  const r = await db.pengaturan.get('aturanSkor');
  return (r?.nilai as AturanSkor) ?? SKOR_BAWAAN;
}

export async function simpanAturanSkor(a: AturanSkor) {
  await db.pengaturan.put({ kunci: 'aturanSkor', nilai: a });
}

export async function ambilEfek(): Promise<PengaturanEfek> {
  const r = await db.pengaturan.get('efek');
  return { ...EFEK_BAWAAN, ...(r?.nilai as Partial<PengaturanEfek> | undefined) };
}

export async function simpanEfek(e: PengaturanEfek) {
  await db.pengaturan.put({ kunci: 'efek', nilai: e });
}

// ===== Sesi & jawaban =====

export async function mulaiSesi(mode: ModeSesi, soalIds: string[], opsi: { sumberId?: string; batasDetik?: number } = {}) {
  const aturanSkor = await ambilAturanSkor();
  return (await db.sesi.add({ mode, soalIds, mulai: Date.now(), aturanSkor, ...opsi })) as number;
}

export async function ambilSimulasiBelumSelesai() {
  const sesi = await db.sesi.where('mode').equals('simulasi')
    .filter((s) => s.selesai == null && s.soalIds.some((id) => soalById.has(id))).sortBy('mulai');
  return sesi.at(-1) ?? null;
}

export function ambilSimulasi(sesiId: number) {
  return db.transaction('r', db.sesi, db.jawaban, async () => {
    const sesi = await db.sesi.get(sesiId);
    if (sesi?.mode !== 'simulasi') return null;
    const jawaban = await db.jawaban.where('sesiId').equals(sesiId).toArray();
    return { sesi, jawaban };
  });
}

export async function simpanJawaban(
  sesiId: number,
  soalId: string,
  pilihan: Opsi | null,
  info: { durasiDetik: number; pakaiPetunjuk: boolean; ragu: boolean },
) {
  const s = soalById.get(soalId);
  if (!s) return false;
  const benar = pilihan === s.kunci;
  const sekarang = Date.now();
  return db.transaction('rw', db.sesi, db.jawaban, async () => {
    const sesi = await db.sesi.get(sesiId);
    if (!sesi || sesi.selesai != null || !sesi.soalIds.includes(soalId)) return false;
    const batas = batasWaktuSesi(sesi);
    if (batas != null && sekarang >= batas) return false;
    // Satu jawaban per soal per sesi: timpa jika sudah ada (mode simulasi boleh ganti jawaban).
    const lama = await db.jawaban.where({ sesiId, soalId }).first();
    const data: Jawaban = { sesiId, soalId, pilihan, benar, waktu: sekarang, ...info };
    if (lama?.id) await db.jawaban.update(lama.id, data);
    else await db.jawaban.add(data);
    return true;
  });
}

/** Tutup sesi: hitung skor dan perbarui antrean ulasan dari jawaban akhir. */
export async function selesaikanSesi(sesiId: number) {
  return db.transaction('rw', db.sesi, db.jawaban, db.ulasan, async () => {
    const sesi = await db.sesi.get(sesiId);
    if (!sesi) return;
    const jawaban = await db.jawaban.where('sesiId').equals(sesiId).toArray();
    const pilihan = Object.fromEntries(jawaban.map((j) => [j.soalId, j.pilihan]));
    const soal = sesi.soalIds.map((id) => soalById.get(id)).filter((s) => s !== undefined);
    const rekap = hitungSkor(soal, pilihan, sesi.aturanSkor);
    if (sesi.selesai != null) return rekap;
    const sekarang = Date.now();
    const selesai = Math.min(sekarang, batasWaktuSesi(sesi) ?? Infinity);
    await db.sesi.update(sesiId, { selesai, skor: rekap.skor });
    for (const j of jawaban) {
      if (j.pilihan == null) continue;
      const lama = await db.ulasan.get(j.soalId);
      const baru = perbaruiJadwal(lama, j.soalId, j.benar, sekarang);
      if (baru) await db.ulasan.put(baru);
      else if (lama) await db.ulasan.delete(j.soalId);
    }
    return rekap;
  });
}

// ===== Pengaturan lain (bahasa kode, tanggal OSN-K, terakhir ekspor) =====

export async function ambilBahasa(): Promise<BahasaKode> {
  const r = await db.pengaturan.get('bahasaKode');
  return r?.nilai === 'pascal' ? 'pascal' : 'cpp'; // OSN-K terbaru memakai C++
}

export async function simpanBahasa(b: BahasaKode) {
  await db.pengaturan.put({ kunci: 'bahasaKode', nilai: b });
}

/** Perkiraan: OSN-K 2025 dan 2026 digelar pertengahan Juni. Ganti setelah jadwal resmi keluar. */
export const TANGGAL_OSN_PERKIRAAN = '2027-06-17';

export async function ambilTanggalOsn(): Promise<{ tanggal: string; perkiraan: boolean }> {
  const r = await db.pengaturan.get('tanggalOsn');
  return typeof r?.nilai === 'string' ? { tanggal: r.nilai, perkiraan: false } : { tanggal: TANGGAL_OSN_PERKIRAAN, perkiraan: true };
}

export async function simpanTanggalOsn(tanggal: string) {
  await db.pengaturan.put({ kunci: 'tanggalOsn', nilai: tanggal });
}

export async function ambilTerakhirEkspor(): Promise<number | undefined> {
  const r = await db.pengaturan.get('terakhirEkspor');
  return typeof r?.nilai === 'number' ? r.nilai : undefined;
}

// ===== Catatan soal =====

const AWAL_KUNCI_CATATAN_SOAL = 'soal:';

export function kunciCatatanSoal(soalId: string): string {
  return AWAL_KUNCI_CATATAN_SOAL + soalId;
}

export function ambilCatatanUntukSoal(soalId: string): Promise<Catatan | undefined> {
  return db.catatan.get(kunciCatatanSoal(soalId));
}

export async function simpanCatatanSoal(soalId: string, isi: string): Promise<void> {
  const kunci = kunciCatatanSoal(soalId);
  if (!isi.trim()) await db.catatan.delete(kunci);
  else await db.catatan.put({ kunci, isi, diubah: Date.now() });
}

export async function ambilCatatanSoal(): Promise<Catatan[]> {
  const catatan = await db.catatan.where('kunci').startsWith(AWAL_KUNCI_CATATAN_SOAL).toArray();
  return catatan.sort((a, b) => b.diubah - a.diubah).slice(0, 20);
}

// ===== Belajar materi (kartu dibaca + ringkasan dengan kata-kata sendiri) =====

export async function tandaiDibaca(materiIds: string[]) {
  const sekarang = Date.now();
  await db.transaction('rw', db.baca, async () => {
    const sudah = new Set((await db.baca.bulkGet(materiIds)).filter((b) => b).map((b) => b!.materiId));
    await db.baca.bulkPut(materiIds.filter((id) => !sudah.has(id)).map((materiId) => ({ materiId, selesai: sekarang })));
  });
}

export function ambilRingkasan(subtopikId: string): Promise<Catatan | undefined> {
  return db.catatan.get(kunciRingkasan(subtopikId));
}

export async function simpanRingkasan(subtopikId: string, isi: string): Promise<void> {
  const kunci = kunciRingkasan(subtopikId);
  if (!isi.trim()) await db.catatan.delete(kunci);
  else await db.catatan.put({ kunci, isi, diubah: Date.now() });
}

/** Id subtopik yang sudah punya ringkasan. */
export async function subtopikBerringkasan(): Promise<Set<string>> {
  const c = await db.catatan.where('kunci').startsWith(kunciRingkasan('')).toArray();
  return new Set(c.map((x) => x.kunci.slice(kunciRingkasan('').length)));
}

// ===== Cadangan =====

export async function ambilDataProgres(): Promise<DataProgres> {
  return {
    sesi: await db.sesi.toArray(),
    jawaban: await db.jawaban.toArray(),
    ulasan: await db.ulasan.toArray(),
    catatan: await db.catatan.toArray(),
    baca: await db.baca.toArray(),
    pengaturan: await db.pengaturan.toArray(),
  };
}

/** Cadangan versi 2: ringkasan (per topik, per minggu, evaluasi) + data mentah. */
export async function eksporProgres(): Promise<{ json: string; namaFile: string }> {
  const sekarang = Date.now();
  const offset = new Date().getTimezoneOffset();
  const data = await ambilDataProgres();
  const perTopik = akurasiPerTopik(topik, akurasiPerSubtopik(topik, soalById, data.jawaban)).map((a) => ({
    id: a.id, nama: a.nama, dijawab: a.dijawab, akurasi: a.akurasi,
  }));
  const evaluasi = evaluasiEfektivitas(data.jawaban, data.sesi, soalById, subtopikKeTopik, topik, sekarang, offset);
  const cadangan = susunCadangan(data, perTopik, rekapMingguan(data.jawaban, offset), evaluasi, sekarang);
  await db.pengaturan.put({ kunci: 'terakhirEkspor', nilai: sekarang });
  return { json: JSON.stringify(cadangan, null, 2), namaFile: namaFileCadangan(tanggalIso(sekarang, offset)) };
}

export async function imporProgres(json: string) {
  const d = bacaCadangan(json);
  await db.transaction('rw', [db.sesi, db.jawaban, db.ulasan, db.catatan, db.baca, db.pengaturan], async () => {
    await Promise.all([db.sesi.clear(), db.jawaban.clear(), db.ulasan.clear(), db.catatan.clear(), db.baca.clear(), db.pengaturan.clear()]);
    await db.sesi.bulkAdd(d.sesi);
    await db.jawaban.bulkAdd(d.jawaban);
    await db.ulasan.bulkAdd(d.ulasan);
    await db.catatan.bulkAdd(d.catatan);
    await db.baca.bulkAdd(d.baca);
    await db.pengaturan.bulkAdd(d.pengaturan);
  });
}

// ===== Sinkronisasi =====

export async function gantiDataProgres(d: DataProgres) {
  const pengaturanJauh = d.pengaturan.filter((p) => !KUNCI_PENGATURAN_LOKAL.includes(p.kunci));
  await db.transaction('rw', tabelProgres, async () => {
    await Promise.all([
      db.sesi.clear(),
      db.jawaban.clear(),
      db.ulasan.clear(),
      db.catatan.clear(),
      db.baca.clear(),
      db.pengaturan.filter((p) => !KUNCI_PENGATURAN_LOKAL.includes(p.kunci)).delete(),
    ]);
    await db.sesi.bulkAdd(d.sesi);
    await db.jawaban.bulkAdd(d.jawaban);
    await db.ulasan.bulkAdd(d.ulasan);
    await db.catatan.bulkAdd(d.catatan);
    await db.baca.bulkAdd(d.baca);
    await db.pengaturan.bulkAdd(pengaturanJauh);
  });
}

export async function ambilPengaturanSinkron(): Promise<PengaturanSinkron | undefined> {
  const r = await db.pengaturan.get('sinkron');
  return r?.nilai as PengaturanSinkron | undefined;
}

export async function simpanPengaturanSinkron(p: PengaturanSinkron) {
  await db.pengaturan.put({ kunci: 'sinkron', nilai: p });
}

let sinkronBerjalan: Promise<{ sesi: number; jawaban: number }> | undefined;

export async function sinkronkan(): Promise<{ sesi: number; jawaban: number }> {
  return (sinkronBerjalan ??= jalankanSinkron().finally(() => { sinkronBerjalan = undefined; }));
}

async function jalankanSinkron() {
  const p = await ambilPengaturanSinkron();
  if (!p?.url || !p.kunciAnon || !p.kode) throw new Error('Isi dan simpan pengaturan sinkron terlebih dahulu.');

  const jauh = await ambilProgresJauh(p);
  const gabung = await db.transaction('rw', tabelProgres, async () => {
    const lokal = await ambilDataProgres();
    const hasil = jauh ? gabungProgres(lokal, jauh) : lokal;
    await gantiDataProgres(hasil);
    return hasil;
  });

  await simpanProgresJauh(p, siapUnggah(gabung));
  await db.transaction('rw', db.pengaturan, async () => {
    const kini = await ambilPengaturanSinkron();
    if (kini?.url === p.url && kini.kunciAnon === p.kunciAnon && kini.kode === p.kode) {
      await simpanPengaturanSinkron({ ...kini, terakhir: Date.now() });
    }
  });
  return { sesi: gabung.sesi.length, jawaban: gabung.jawaban.length };
}

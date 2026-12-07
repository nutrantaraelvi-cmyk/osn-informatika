// ===== Konten (hanya-baca, berasal dari PDF di Google Drive) =====

export type JenisSumber = 'paket' | 'modul';

export interface Sumber {
  id: string; // contoh: "paket-01", "pemrograman-dasar-09-array"
  judul: string;
  file: string; // nama file asli di Drive
  driveFileId: string;
  jenis: JenisSumber;
  seri: string;
  nomor: number;
  punyaPembahasan: boolean;
  topik: string[]; // id topik, atau "campuran" / "simulasi"
}

export interface Subtopik {
  id: string;
  nama: string;
}

export interface Topik {
  id: string;
  nama: string;
  urutan: number;
  subtopik: Subtopik[];
}

export interface Materi {
  id: string;
  subtopikId: string;
  sumberId: string;
  judul: string;
  isi: string; // Markdown sederhana + LaTeX dalam $...$
  kode?: { pascal?: string; cpp?: string };
  contohSoalId?: string;
  cekCepat?: CekCepat[]; // pertanyaan singkat untuk mengecek pemahaman kartu ini
}

/** Pertanyaan cek cepat: dijawab di kepala/kertas, lalu jawabannya dibuka. Markdown sederhana + $LaTeX$. */
export interface CekCepat {
  tanya: string;
  jawab: string; // jawaban + alasan singkat
}

export type Opsi = 'A' | 'B' | 'C' | 'D' | 'E';
export const DAFTAR_OPSI: Opsi[] = ['A', 'B', 'C', 'D', 'E'];

export type Tingkat = 'mudah' | 'sedang' | 'sulit';
export type TipeSoal = 'pg' | 'telusur-kode';
export type StatusKunci = 'resmi' | 'terverifikasi-sendiri' | 'perlu-cek';

/** Diagram Venn 2 atau 3 himpunan untuk pembahasan. */
export interface DataVenn {
  himpunan: string[]; // 2 atau 3 label, urutannya = huruf A, B, C. Label boleh berisi LaTeX inline $...$
  // Kunci daerah = huruf himpunan yang MEMUAT daerah itu, urut alfabet: "A", "B", "AB", "C", "AC", "BC", "ABC".
  // "luar" = di semesta tapi di luar semua himpunan. Nilai = angka banyak anggota, atau teks pendek (mis. "x", "?", "12-x").
  // Daerah yang tidak disebut tidak diberi label (dibiarkan kosong).
  daerah: Partial<Record<string, number | string>>;
  semesta?: string; // label persegi semesta, mis. "S = {1..100}" atau "S (40 siswa)"
  sorot?: string[]; // kunci daerah yang diarsir (mis. yang ditanyakan soal)
}

export interface Soal {
  id: string; // contoh: "p01-07"
  sumberId: string;
  nomorAsli: number;
  subtopikId: string;
  tingkat: Tingkat;
  tipe: TipeSoal;
  teks: string;
  kode?: string; // untuk soal telusur kode
  gambar?: string[]; // path di public/, mis. "gambar/paket-05/no06-tol.jpg"
  opsi: Record<Opsi, string>;
  kunci: Opsi;
  petunjuk?: string;
  pembahasan: string;
  venn?: DataVenn;
  catatan?: string; // soal ambigu / data janggal
  statusKunci: StatusKunci;
  labelSumberLain?: string[]; // soal yang sama muncul di paket lain
  nomorSumberLain?: Record<string, number>; // nomor soal di paket lain itu, mis. { "paket-13": 1 }
  dataCacat?: boolean; // data di PDF tidak konsisten (tak ada jawaban sah): tidak dipakai di Simulasi
}

// ===== Progres (ditulis aplikasi, disimpan di IndexedDB) =====

export type ModeSesi = 'latihan' | 'simulasi' | 'ulasan' | 'belajar'; // belajar = cek pemahaman satu subtopik

export interface AturanSkor {
  benar: number;
  salah: number;
  kosong: number;
}

export const SKOR_BAWAAN: AturanSkor = { benar: 4, salah: -1, kosong: 0 };

export interface Sesi {
  id?: number;
  mode: ModeSesi;
  soalIds: string[];
  sumberId?: string; // simulasi paket asli
  mulai: number;
  selesai?: number;
  batasDetik?: number;
  aturanSkor: AturanSkor;
  skor?: number;
}

export interface Jawaban {
  id?: number;
  sesiId: number;
  soalId: string;
  pilihan: Opsi | null; // null = kosong
  benar: boolean;
  durasiDetik: number;
  pakaiPetunjuk: boolean;
  ragu: boolean;
  waktu: number;
}

export interface JadwalUlasan {
  soalId: string;
  jatuhTempo: number; // epoch ms
  intervalHari: number;
  benarBeruntun: number;
}

export interface Catatan {
  kunci: string; // "soal:p01-07" atau "materi:md-logika" (ringkasan subtopik dengan kata-kata sendiri)
  isi: string;
  diubah: number;
}

export interface Baca {
  materiId: string;
  selesai: number;
}

export interface PengaturanEfek {
  suara: boolean;
  animasi: boolean; // konfeti & animasi perayaan
}

export const EFEK_BAWAAN: PengaturanEfek = { suara: true, animasi: true };

export type BahasaKode = 'cpp' | 'pascal';

// ===== Rencana, insight & evaluasi (dihitung dari progres, tidak disimpan) =====

export interface RingkasanPeriode {
  dari: number; // epoch ms, inklusif
  sampai: number; // epoch ms, eksklusif
  dijawab: number;
  benar: number;
  akurasi: number | null;
  menit: number; // total waktu mengerjakan
  hariAktif: number;
  detikPerSoal: number | null; // median
  perTopik: { id: string; dijawab: number; akurasi: number | null }[];
}

export type JenisPeriode = 'hari' | 'minggu' | 'bulan';

export type NadaPesan = 'baik' | 'perhatian' | 'info';

export interface PesanInsight {
  nada: NadaPesan;
  teks: string;
  aksi?: { label: string; ke: string }; // tautan langkah lanjutan, mis. ke /belajar/md-logika
}

export interface HariAktivitas {
  tanggal: number; // epoch ms awal hari lokal
  dijawab: number;
  benar: number;
}

export interface Insight {
  jenis: JenisPeriode;
  ini: RingkasanPeriode;
  lalu: RingkasanPeriode;
  target: number; // target soal untuk periode ini
  kesimpulan: PesanInsight; // satu kalimat utama
  pesan: PesanInsight[];
  perHari: HariAktivitas[]; // kosong untuk periode 'hari'
}

export type FaseBelajar = 'fondasi' | 'pendalaman' | 'simulasi' | 'pemantapan';

export interface HariRencana {
  hari: string; // "Senin", ...
  tanggal: number; // epoch ms awal hari
  tugas: string[];
}

export interface MingguRencana {
  ke: number; // 1 = minggu ini
  mulai: number; // epoch ms Senin 00:00 lokal
  fase: FaseBelajar;
  fokus: string[]; // id topik
  targetSoal: number;
  hari: HariRencana[];
}

export interface IndikatorEvaluasi {
  id: string;
  nama: string;
  nilai: string; // teks yang ditampilkan, mis. "4 dari 5 hari"
  skor: number | null; // 0–100, null = belum ada data
  catatan: string;
}

// ===== Penguasaan materi (dihitung dari baca, catatan, sesi belajar, jawaban) =====

/** belum → dibaca → paham (lulus cek pemahaman) → mahir (akurasi latihan ≥ 80%); perlu-ulang = akurasi terbaru jatuh. */
export type TahapPenguasaan = 'belum' | 'dibaca' | 'paham' | 'mahir' | 'perlu-ulang';

export interface PenguasaanSubtopik {
  id: string;
  tahap: TahapPenguasaan;
  kartuDibaca: number;
  kartuTotal: number;
  adaSoal: boolean;
  adaRingkasan: boolean;
  cekTerakhir: { benar: number; total: number; lulus: boolean; waktu: number } | null;
  dijawab: number; // jawaban terbaru yang dihitung (maks. 10)
  akurasi: number | null;
}

export interface Evaluasi {
  skor: number | null; // 0–100
  label: string;
  indikator: IndikatorEvaluasi[];
  saran: string[];
}

// ===== Cadangan progres =====

export interface DataProgres {
  sesi: Sesi[];
  jawaban: Jawaban[];
  ulasan: JadwalUlasan[];
  catatan: Catatan[];
  baca: Baca[];
  pengaturan: { kunci: string; nilai: unknown }[];
}

/** Format file cadangan versi 2: ringkasan yang mudah dibaca + data mentah untuk dipulihkan. */
export interface Cadangan {
  versi: 2;
  aplikasi: 'osnk-belajar';
  diekspor: string; // ISO
  ringkasan: {
    totalJawaban: number;
    totalSesi: number;
    akurasiTotal: number | null;
    perTopik: { id: string; nama: string; dijawab: number; akurasi: number | null }[];
    perMinggu: RekapMinggu[];
    evaluasi: { skor: number | null; label: string };
  };
  data: DataProgres;
}

export interface RekapMinggu {
  mingguMulai: string; // YYYY-MM-DD (Senin)
  dijawab: number;
  benar: number;
  akurasi: number | null;
  hariAktif: number;
  menit: number;
}

// ===== Pencarian (dihitung di memori, tidak disimpan) =====

export type JenisDokumen = 'soal' | 'materi';

export interface BidangCari {
  teks: string; // teks polos (tanpa simbol Markdown/LaTeX)
  bobot: number; // makin besar makin penting, mis. judul > isi
  metadata?: boolean; // true = ikut dicari, tapi tidak dipakai sebagai cuplikan
}

export interface DokumenCari {
  jenis: JenisDokumen;
  id: string;
  bidang: BidangCari[];
}

export interface HasilCari {
  jenis: JenisDokumen;
  id: string;
  skor: number;
  cuplikan: string;
}

// ===== Pewarnaan kode (dihitung di memori) =====

export type JenisToken = 'kata-kunci' | 'tipe' | 'angka' | 'string' | 'komentar' | 'praprosesor' | 'fungsi' | 'teks';

export interface PotonganKode {
  teks: string;
  jenis: JenisToken;
}

// ===== Tabel kebenaran (dihitung di memori) =====

// 'ekuivalen' (≡) dihitung sama dengan ↔, tetapi ikatannya paling lemah: A ≡ B membandingkan dua ruas utuh.
export type OperatorBiner = 'dan' | 'atau' | 'xor' | 'implikasi' | 'biimplikasi' | 'ekuivalen';

export type EkspresiBoolean =
  | { jenis: 'konstanta'; nilai: boolean }
  | { jenis: 'variabel'; nama: string }
  | { jenis: 'negasi'; isi: EkspresiBoolean }
  | { jenis: 'biner'; op: OperatorBiner; kiri: EkspresiBoolean; kanan: EkspresiBoolean };

export type SifatEkspresi = 'tautologi' | 'kontradiksi' | 'kontingensi';

export interface TabelKebenaran {
  variabel: string[]; // urut abjad
  baris: { nilai: boolean[]; hasil: boolean }[]; // 2^n baris, mulai dari semua salah
  jumlahBenar: number;
  sifat: SifatEkspresi;
}

// ===== Sinkronisasi Supabase =====

/** Disimpan di pengaturan perangkat (kunci 'sinkron'); tidak ikut diunggah. */
export interface PengaturanSinkron {
  url: string; // Project URL Supabase, mis. https://abcd.supabase.co
  kunciAnon: string; // anon (public) key
  kode: string; // kode rahasia yang sama di semua perangkat
  terakhir?: number; // epoch ms sinkron terakhir yang berhasil
}

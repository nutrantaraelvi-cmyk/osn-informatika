# Belajar OSN-K Informatika

Web belajar pribadi untuk persiapan OSN-K Informatika. Isinya materi, bank soal, latihan adaptif, simulasi dengan timer, ulasan soal salah (1 → 3 → 7 hari), dasbor akurasi per topik, rencana belajar sampai hari H, pencarian, tabel kebenaran interaktif, dan catatan pribadi per soal. Bisa dipasang sebagai aplikasi (PWA) dan dipakai offline, serta disinkronkan antara laptop dan HP. Kontennya diambil dari folder Drive **MATERI & SOAL OSN INFORMATIKA** (61 PDF).

## Menjalankan

```bash
npm install
npm run dev        # buka http://localhost:5173
npm test           # uji logika inti (skor, adaptif, ulasan, statistik, pencarian, sinkron, boolean, warna kode, …)
npm run validasi   # cek semua file di content/
npm run build      # validasi + typecheck + build ke dist/
npm run preview    # jalankan hasil build (service worker/offline hanya aktif di sini, bukan di npm run dev)
```

Hasil `dist/` bisa langsung di-deploy ke Vercel, Netlify, atau GitHub Pages. Untuk GitHub Pages atau hosting statis lain, atur agar semua rute diarahkan ke `index.html` (SPA fallback).

## Sinkronisasi (Supabase)

1. Buat proyek dengan paket **Free** di [Supabase](https://supabase.com/dashboard) dan aktifkan **Data API** untuk skema `public`.
2. Buka **SQL Editor**, tempel isi [supabase/skema.sql](supabase/skema.sql), lalu jalankan.
3. Salin **Project URL** dari **Connect** atau **Integrations → Data API**. Di **Settings → API Keys**, salin kunci lama **anon**. [Panduan kunci API Supabase](https://supabase.com/docs/guides/getting-started/api-keys)
4. Di aplikasi, buka **Pengaturan → Sinkronisasi laptop ↔ HP**. Masukkan URL dan anon key, pilih **Buat kode baru**, lalu pilih **Simpan** dan **Sinkronkan sekarang**.
5. Di perangkat kedua, masukkan URL, anon key, dan kode yang sama, lalu simpan dan sinkronkan. Aplikasi juga mencoba sinkron sekali saat dibuka dalam keadaan online.

Simpan kode dan file cadangan secara pribadi. Siapa pun yang tahu kode sinkron bisa membaca atau menimpa progres.

Fungsi `simpan_progres` menolak data lebih dari 5 MB dan kode sinkron ke-4. Untuk mengganti kode, hapus baris lama di **Table Editor → progres** dulu.

## Deploy (Vercel)

1. Di [Vercel](https://vercel.com/new), pilih **Import** repo ini dari GitHub. Pengaturan build sudah ada di `vercel.json` (`npm run build` → `dist`), jadi tidak perlu diubah.
2. Tidak ada environment variable: URL dan anon key Supabase diisi di halaman Pengaturan aplikasi.
3. Setiap push ke `main` otomatis di-deploy ulang. Tab lama di HP memakai versi baru setelah semua tab aplikasi ditutup lalu dibuka lagi.

## Struktur

```
content/                 ← DATABASE KONTEN (hanya-baca, dari Drive)
  sumber.json            61 PDF: 15 paket + 46 modul, lengkap dengan driveFileId
  topik.json             7 topik, 38 subtopik
  soal/paket-NN.json     14 file paket (Paket 12 tidak ada di Drive), 418 soal + kunci + pembahasan
  materi/*.json          48 kartu materi untuk 7 topik
public/                  manifest PWA, ikon, gambar soal
scripts/
  validasi-konten.ts     pemeriksa content/ (npm run validasi)
  sw.js                  service worker; build menyusun dist/sw.js beserta daftar precache
supabase/skema.sql       tabel + fungsi untuk sinkronisasi
src/
  types.ts               skema data (sumber kebenaran untuk semua bentuk data)
  content/index.ts       memuat semua JSON di content/ secara otomatis
  db.ts                  IndexedDB (Dexie): sesi, jawaban, ulasan, catatan, baca, pengaturan + sinkron
  supabase.ts            panggilan REST ke Supabase (tanpa dependensi)
  lib/                   logika murni, tanpa UI (semuanya diuji di tests/lib.test.ts)
    skor.ts              aturan skor (bawaan +4 / −1 / 0)
    pilihSoal.ts         saring soal + mode adaptif (60% dari subtopik terlemah)
    ulasan.ts            spaced repetition 1 → 3 → 7 hari
    statistik.ts         akurasi per subtopik / topik
    gamifikasi.ts        XP, level, streak, combo, lencana
    insight.ts           insight hari/minggu/bulan, jadwal mingguan, evaluasi efektivitas
    cadangan.ts          format file cadangan versi 2
    pencarian.ts         indeks & pencarian soal + materi
    sinkron.ts           penggabungan progres antarperangkat
    boolean.ts           pengurai ekspresi boolean + tabel kebenaran
    warnaKode.ts         pewarnaan sintaks C++/Pascal
    validasi.ts          pemeriksa konten
  components/            Teks (Markdown + KaTeX), KartuSoal, Pengerjaan, BilahAkurasi,
                         BlokKode, TabelKebenaran, CatatanSoal
  pages/                 Dasbor, Materi, Latihan, Simulasi, Ulasan, Hasil, Rencana,
                         Sumber, Cari, Pengaturan
tests/lib.test.ts
```

## Menambah paket soal

1. Buat `content/soal/paket-NN.json` (contoh format: `paket-01.json`). File otomatis ikut termuat.
2. Isi `sumberId` sesuai id di `content/sumber.json` (contoh `paket-02`) dan `subtopikId` sesuai `content/topik.json`.
3. Tulis rumus dalam `$...$` (LaTeX). Untuk soal menelusuri kode, pakai `"tipe": "telusur-kode"` dan isi `kode`.
4. Isi `statusKunci`: `resmi` (dari pembahasan resmi), `terverifikasi-sendiri`, atau `perlu-cek` (wajib disertai `catatan`).
5. Jika ada soal yang sama di paket lain, jangan diduplikasi; tambahkan `labelSumberLain`.
6. Jalankan `npm run validasi`.

Kartu materi ditambahkan dengan cara yang sama di `content/materi/*.json`.

## Status

| Bagian | Status |
| --- | --- |
| Soal semua paket yang ada (1–11, 13–15) | ✅ 418 soal: 352 `resmi`, 62 `terverifikasi-sendiri`, 4 `perlu-cek` (p03-06 & p06-06 datanya cacat di PDF, tidak dipakai di Simulasi; p05-12 & p05-25 kuncinya beda dari pembahasan resmi; alasan di `catatan`) |
| Soal menelusuri kode | ✅ 145 soal, kode berwarna + nomor baris |
| Kartu materi | ✅ 48 kartu untuk 7 topik (topik Struktur Data belum punya soal di sumber mana pun) |
| Latihan, simulasi, ulasan, dasbor, rencana | ✅ |
| Pencarian, tabel kebenaran, catatan per soal | ✅ |
| PWA offline | ✅ Aktif di build produksi |
| Sinkronisasi laptop–HP (Supabase) | ✅ Tersedia lewat Pengaturan |

Data progres tersimpan di browser (IndexedDB). Unduh cadangan secara rutin dari halaman **Pengaturan**, atau aktifkan sinkronisasi.

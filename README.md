# Belajar OSN-K Informatika

Web belajar pribadi untuk persiapan OSN-K Informatika. Isinya materi, bank soal, latihan adaptif, simulasi dengan timer, ulasan soal salah (1 → 3 → 7 hari), dan dasbor akurasi per topik. Kontennya diambil dari folder Drive **MATERI & SOAL OSN INFORMATIKA** (61 PDF).

## Menjalankan

```bash
npm install
npm run dev        # buka http://localhost:5173
npm test           # uji logika inti (skor, adaptif, ulasan, statistik, validasi)
npm run validasi   # cek semua file di content/
npm run build      # validasi + typecheck + build ke dist/
```

Hasil `dist/` bisa langsung di-deploy ke Vercel, Netlify, atau GitHub Pages. Untuk GitHub Pages atau hosting statis lain, atur agar semua rute diarahkan ke `index.html` (SPA fallback).

## Struktur

```
content/                 ← DATABASE KONTEN (hanya-baca, dari Drive)
  sumber.json            61 PDF: 15 paket + 46 modul, lengkap dengan driveFileId
  topik.json             7 topik, 35 subtopik
  soal/paket-01.json     30 soal Paket 1 + kunci + pembahasan
  materi/md.json         kartu materi Matematika Diskrit
src/
  types.ts               skema data (Sumber, Topik, Materi, Soal, Sesi, Jawaban, …)
  content/index.ts       memuat semua JSON di content/ secara otomatis
  db.ts                  IndexedDB (Dexie): sesi, jawaban, ulasan, catatan, baca, pengaturan
  lib/                   logika murni, tanpa UI (sudah diuji)
    skor.ts              aturan skor (bawaan +4 / −1 / 0)
    pilihSoal.ts         saring soal + mode adaptif (60% dari subtopik terlemah)
    ulasan.ts            spaced repetition 1 → 3 → 7 hari
    statistik.ts         akurasi per subtopik / topik
    validasi.ts          pemeriksa konten
  components/            Teks (Markdown + KaTeX), KartuSoal, Pengerjaan, BilahAkurasi
  pages/                 Dasbor, Materi, Latihan, Simulasi, Ulasan, Hasil, Sumber, Pengaturan
scripts/validasi-konten.ts
tests/lib.test.ts
```

## Menambah paket soal

1. Buat `content/soal/paket-NN.json` (contoh format: `paket-01.json`). File otomatis ikut termuat.
2. Isi `sumberId` sesuai id di `content/sumber.json` (contoh `paket-02`) dan `subtopikId` sesuai `content/topik.json`.
3. Tulis rumus dalam `$...$` (LaTeX). Untuk soal menelusuri kode, pakai `"tipe": "telusur-kode"` dan isi `kode`.
4. Isi `statusKunci`: `resmi` (dari pembahasan resmi, misalnya Paket 15), `terverifikasi-sendiri`, atau `perlu-cek`.
5. Jika ada soal yang sama di paket lain, jangan diduplikasi; tambahkan `labelSumberLain`.
6. Jalankan `npm run validasi`.

Kartu materi ditambahkan dengan cara yang sama di `content/materi/*.json`.

## Status

| Bagian | Status |
| --- | --- |
| Paket 1: 30 soal + kunci + pembahasan | ✅ (4 soal bertanda `perlu-cek`: no. 4, 14, 17, 22) |
| Kartu materi Matematika Diskrit | ✅ 6 kartu |
| Paket 2–11, 13–15 | ⏳ belum dimasukkan |
| Modul pemrograman | ⏳ baru tercatat di `sumber.json`; isi bab belum ditulis |
| Sinkronisasi laptop–HP (Supabase), PWA offline | ⏳ P1 |

Data progres tersimpan di browser (IndexedDB). Unduh cadangan secara rutin dari halaman **Pengaturan**.

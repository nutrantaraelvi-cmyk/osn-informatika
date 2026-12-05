# Instruksi untuk Codex

Proyek: web belajar pribadi persiapan OSN-K Informatika
(Vite 6 + React 19 + TypeScript strict + React Router 7 + Tailwind v4 + Dexie/IndexedDB + KaTeX).
Kamu sering bekerja **paralel dengan agen lain (Claude)**. Setiap tugas akan menyebutkan: tugasnya, batas file yang boleh diubah, dan kontrak API (jika ada). Aturan di bawah berlaku untuk semua tugas.

## 0. Wajib

Baca `CLAUDE.md` dan patuhi semua aturannya. Ringkasnya:

- Nama fungsi/variabel/komponen dalam Bahasa Indonesia (`hitungSkor`, `pilihAdaptif`). Istilah teknis umum (props, hook, id) boleh Inggris.
- Logika murni ditaruh di `src/lib/` beserta ujinya di `tests/lib.test.ts`. Komponen hanya memanggil fungsi itu.
- Akses IndexedDB hanya lewat `src/db.ts`. Tipe baru di `src/types.ts`. Dilarang `any`.
- **Dilarang menambah dependensi baru.**
- UI nyaman di HP 360 px, mendukung mode gelap (`dark:`), teks soal minimal 16 px.
- Ubah sesedikit mungkin. Jangan merapikan, memformat ulang, atau mengganti nama kode di luar tugas.
- `content/` hanya-baca. Jangan menebak kunci jawaban.
- Privasi: jangan membuka file di luar proyek ini. Folder `BERKAS`, foto, dan surat di Drive bukan materi.

## 1. Kerja paralel

- Ubah **hanya** file yang disebut di tugas. File lain (terutama milik agen lain yang disebut di tugas, `package.json`, `content/`) jangan disentuh.
- Jika butuh perubahan di file terlarang, tulis kebutuhannya di laporan; jangan mengubahnya sendiri.
- Jika tugas memberi kontrak API dari agen lain, anggap fungsi/tipe itu sudah ada. Kalau belum ada saat kamu mengetes, tunggu lalu cek lagi; jangan menulis versimu sendiri.

## 2. Aturan teknis

- Akhir baris **LF**, bukan CRLF. Encoding UTF-8 tanpa BOM.
- Jangan pakai `dangerouslySetInnerHTML`.
- Pesan galat untuk pengguna dalam Bahasa Indonesia yang jelas: sebutkan penyebab dan apa yang harus dilakukan.
- Service worker hanya aktif di build produksi. Saat menguji ulang setelah build di Chrome, pakai `--user-data-dir` baru, karena SW lama menyajikan JS versi sebelumnya.
- Grid/flex yang berisi blok kode atau tabel lebar: pakai `minmax(0,1fr)` / `min-w-0` agar yang digulir hanya bloknya, bukan seluruh halaman.

## 3. Verifikasi (tugas belum selesai sebelum semua lulus)

1. `npm test`
2. `npm run validasi`
3. `npm run build` (termasuk `tsc`)
4. Uji khusus yang diminta tugas (mis. memalsukan `fetch`, mengukur chunk, brute force kecil). Jangan simpan skrip uji sementara di repo.
5. Jika menyentuh UI: cek di lebar 360 px (terang dan gelap) dengan Chrome headless lewat CDP (`Emulation.setDeviceMetricsOverride` width 360, mobile true). Pastikan `document.documentElement.scrollWidth === 360`. Jika tidak bisa dijalankan, katakan terus terang di laporan.

## 4. Laporan akhir (Bahasa Indonesia, singkat)

- File yang dibuat/diubah, masing-masing 1 baris: apa yang berubah.
- Hasil ketiga perintah verifikasi (jumlah uji lulus, peringatan build).
- Hasil uji khusus dan cek 360 px, atau alasan jika tidak dijalankan.
- Keputusan desain yang perlu diketahui dan hal yang perlu dicek pengguna.
- Apa pun yang belum selesai atau masih ragu. Jangan klaim selesai jika belum terverifikasi.

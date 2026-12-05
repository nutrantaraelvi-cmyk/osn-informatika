import { DAFTAR_OPSI, type Materi, type Soal, type Sumber, type Topik } from '../types';

/** Periksa konsistensi seluruh konten. Mengembalikan daftar pesan galat (kosong = lolos). */
export function validasiKonten(
  sumber: Sumber[],
  topik: Topik[],
  soal: Soal[],
  materi: Materi[],
  adaFile?: (path: string) => boolean, // cek file gambar di public/ (opsional, hanya di skrip)
): string[] {
  const galat: string[] = [];
  const idSumber = new Set(sumber.map((s) => s.id));
  const idSub = new Set(topik.flatMap((t) => t.subtopik.map((s) => s.id)));
  const idSoal = new Set<string>();

  const unik = (label: string, ids: string[]) => {
    const lihat = new Set<string>();
    for (const id of ids) {
      if (lihat.has(id)) galat.push(`${label}: id ganda "${id}"`);
      lihat.add(id);
    }
  };
  unik('sumber', sumber.map((s) => s.id));
  unik('sumber.driveFileId', sumber.map((s) => s.driveFileId));
  unik('subtopik', topik.flatMap((t) => t.subtopik.map((s) => s.id)));
  unik('soal', soal.map((s) => s.id));
  unik('materi', materi.map((m) => m.id));

  for (const s of soal) {
    idSoal.add(s.id);
    const p = `soal ${s.id}`;
    if (!idSumber.has(s.sumberId)) galat.push(`${p}: sumberId "${s.sumberId}" tidak dikenal`);
    if (!idSub.has(s.subtopikId)) galat.push(`${p}: subtopikId "${s.subtopikId}" tidak dikenal`);
    if (!DAFTAR_OPSI.includes(s.kunci)) galat.push(`${p}: kunci "${s.kunci}" bukan A–E`);
    for (const o of DAFTAR_OPSI) {
      if (!s.opsi?.[o]?.trim()) galat.push(`${p}: opsi ${o} kosong`);
    }
    const isiOpsi = DAFTAR_OPSI.map((o) => s.opsi?.[o]?.trim());
    if (new Set(isiOpsi).size !== isiOpsi.length) galat.push(`${p}: ada opsi yang isinya sama`);
    if (!s.teks?.trim()) galat.push(`${p}: teks kosong`);
    if (!s.pembahasan?.trim()) galat.push(`${p}: pembahasan kosong`);
    if (s.tipe === 'telusur-kode' && !s.kode) galat.push(`${p}: soal telusur kode tanpa kode`);
    for (const g of s.gambar ?? []) {
      if (!/^gambar\/[\w./-]+\.(png|jpe?g|svg|webp)$/.test(g)) galat.push(`${p}: path gambar "${g}" tidak valid`);
      else if (adaFile && !adaFile(g)) galat.push(`${p}: file gambar "${g}" tidak ada di public/`);
    }
    for (const l of s.labelSumberLain ?? []) {
      if (!idSumber.has(l)) galat.push(`${p}: labelSumberLain "${l}" tidak dikenal`);
    }
    const dolar = (s.teks + s.pembahasan + (s.petunjuk ?? '')).split('$').length - 1;
    if (dolar % 2 !== 0) galat.push(`${p}: jumlah tanda $ ganjil (LaTeX tidak tertutup)`);
    // \t, \r, \f, \b di JSON tanpa backslash ganda berubah jadi karakter kontrol (mis. "\text" → TAB + "ext")
    const semuaTeks = [s.teks, s.pembahasan, s.petunjuk, s.catatan, ...Object.values(s.opsi ?? {})].join('');
    if (/[\u0000-\u0009\u000B-\u001F]/.test(semuaTeks)) galat.push(`${p}: ada karakter kontrol (backslash LaTeX harus ditulis ganda)`);
  }

  for (const m of materi) {
    const p = `materi ${m.id}`;
    if (!idSub.has(m.subtopikId)) galat.push(`${p}: subtopikId "${m.subtopikId}" tidak dikenal`);
    if (!idSumber.has(m.sumberId)) galat.push(`${p}: sumberId "${m.sumberId}" tidak dikenal`);
    if (m.contohSoalId && !idSoal.has(m.contohSoalId)) galat.push(`${p}: contohSoalId "${m.contohSoalId}" tidak ada`);
  }
  return galat;
}

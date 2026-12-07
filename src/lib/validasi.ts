import { DAFTAR_OPSI, type Materi, type Soal, type Sumber, type Topik } from '../types';
import { periksaVenn } from './venn';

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
    if (s.venn !== undefined) galat.push(...periksaVenn(s.venn).map((pesan) => `${p}: venn ${pesan}`));
    if (s.tipe === 'telusur-kode' && !s.kode) galat.push(`${p}: soal telusur kode tanpa kode`);
    for (const g of s.gambar ?? []) {
      if (!/^gambar\/[\w./-]+\.(png|jpe?g|svg|webp)$/.test(g)) galat.push(`${p}: path gambar "${g}" tidak valid`);
      else if (adaFile && !adaFile(g)) galat.push(`${p}: file gambar "${g}" tidak ada di public/`);
    }
    for (const l of s.labelSumberLain ?? []) {
      if (!idSumber.has(l)) galat.push(`${p}: labelSumberLain "${l}" tidak dikenal`);
      const n = s.nomorSumberLain?.[l];
      if (!Number.isInteger(n) || n! < 1) galat.push(`${p}: nomorSumberLain["${l}"] wajib diisi (nomor soal di paket itu)`);
    }
    for (const l of Object.keys(s.nomorSumberLain ?? {})) {
      if (!s.labelSumberLain?.includes(l)) galat.push(`${p}: nomorSumberLain "${l}" tidak ada di labelSumberLain`);
    }
    if (s.statusKunci === 'perlu-cek' && !s.catatan?.trim()) galat.push(`${p}: status perlu-cek wajib disertai catatan`);
    if (s.dataCacat && s.statusKunci !== 'perlu-cek') galat.push(`${p}: dataCacat hanya untuk soal berstatus perlu-cek`);
    const dolar = (s.teks + s.pembahasan + (s.petunjuk ?? '')).split('$').length - 1;
    if (dolar % 2 !== 0) galat.push(`${p}: jumlah tanda $ ganjil (LaTeX tidak tertutup)`);
    // \t, \r, \f, \b di JSON tanpa backslash ganda berubah jadi karakter kontrol (mis. "\text" → TAB + "ext")
    const semuaTeks = [s.teks, s.pembahasan, s.petunjuk, s.catatan, ...Object.values(s.opsi ?? {})].join('');
    if (/[\u0000-\u0009\u000B-\u001F]/.test(semuaTeks)) galat.push(`${p}: ada karakter kontrol (backslash LaTeX harus ditulis ganda)`);
  }

  // Setiap paket bersoal harus bernomor 1..N tanpa ganda dan tanpa lubang
  // (soal dari paket lain dihitung lewat nomorSumberLain).
  const nomorPerPaket = new Map<string, number[]>();
  const catat = (paket: string, nomor: number) => nomorPerPaket.set(paket, [...(nomorPerPaket.get(paket) ?? []), nomor]);
  for (const s of soal) {
    catat(s.sumberId, s.nomorAsli);
    for (const [paket, nomor] of Object.entries(s.nomorSumberLain ?? {})) catat(paket, nomor);
  }
  for (const [paket, daftar] of nomorPerPaket) {
    const urut = [...daftar].sort((a, b) => a - b);
    const ganda = urut.filter((n, i) => n === urut[i - 1]);
    const lubang = Array.from({ length: urut[urut.length - 1] ?? 0 }, (_, i) => i + 1).filter((n) => !urut.includes(n));
    if (ganda.length) galat.push(`${paket}: nomor soal ganda ${[...new Set(ganda)].join(', ')}`);
    if (lubang.length) galat.push(`${paket}: nomor soal tidak ada ${lubang.join(', ')} (lupa nomorSumberLain?)`);
  }

  for (const m of materi) {
    const p = `materi ${m.id}`;
    if (!idSub.has(m.subtopikId)) galat.push(`${p}: subtopikId "${m.subtopikId}" tidak dikenal`);
    if (!idSumber.has(m.sumberId)) galat.push(`${p}: sumberId "${m.sumberId}" tidak dikenal`);
    if (m.contohSoalId && !idSoal.has(m.contohSoalId)) galat.push(`${p}: contohSoalId "${m.contohSoalId}" tidak ada`);
    m.cekCepat?.forEach((c, i) => {
      if (!c.tanya?.trim() || !c.jawab?.trim()) galat.push(`${p}: cekCepat ke-${i + 1} harus punya tanya dan jawab`);
    });
    for (const [bagian, teks] of [['isi', m.isi], ...(m.cekCepat ?? []).flatMap((c, i) => [[`cekCepat ke-${i + 1}`, `${c.tanya ?? ''}${c.jawab ?? ''}`]])]) {
      if ((teks.split('$').length - 1) % 2 !== 0) galat.push(`${p}: ${bagian} jumlah tanda $ ganjil (LaTeX tidak tertutup)`);
      if (/[\u0000-\u0009\u000B-\u001F]/.test(teks)) galat.push(`${p}: ${bagian} ada karakter kontrol (backslash LaTeX harus ditulis ganda)`);
    }
  }
  return galat;
}

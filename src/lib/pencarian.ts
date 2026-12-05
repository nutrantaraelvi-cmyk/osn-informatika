import type { DokumenCari, HasilCari, Materi, Soal, Topik } from '../types';

/** Buang simbol Markdown/LaTeX agar "$\binom{5}{2}$" bisa ditemukan dengan kata "binom 5 2". */
export function teksPolos(s: string): string {
  return s
    .replace(/\\(text|mathrm|mathbf|left|right|quad|qquad|displaystyle)\b/g, ' ')
    .replace(/\\(cdot|times)\b/g, ' × ')
    .replace(/\\([a-zA-Z]+)/g, ' $1 ')
    .replace(/[\\$*`{}^_~|#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Pecah kueri jadi token huruf kecil (tanpa duplikat). */
export function tokenKueri(kueri: string): string[] {
  const teks = teksPolos(kueri).toLowerCase()
    .replace(/\bpaket(?:\s+|\s*-\s*)(\d{1,2})\b/g, (_cocok, nomor: string) => `paket-${nomor.padStart(2, '0')}`);
  return [...new Set(teks.split(' ').filter(Boolean))];
}

export function buatIndeks(soal: Soal[], materi: Materi[], topik: Topik[]): DokumenCari[] {
  const namaTopikSubtopik = new Map(topik.flatMap((t) =>
    t.subtopik.map((s) => [s.id, `${t.nama} ${s.nama}`] as const),
  ));
  return [
    ...soal.map((q): DokumenCari => {
      const sumber = [q.sumberId, ...(q.labelSumberLain ?? [])];
      return {
        jenis: 'soal',
        id: q.id,
        bidang: [
          { teks: q.teks, bobot: 3 },
          { teks: [q.id, namaTopikSubtopik.get(q.subtopikId), q.tingkat, ...sumber].join(' '), bobot: 2, metadata: true },
          { teks: [q.kode ?? '', ...Object.values(q.opsi)].join(' '), bobot: 1 },
          { teks: q.pembahasan, bobot: 1, metadata: true }, // jangan bocorkan jawaban di cuplikan
        ].map((b) => ({ ...b, teks: teksPolos(b.teks) })),
      };
    }),
    ...materi.map((m): DokumenCari => ({
      jenis: 'materi',
      id: m.id,
      bidang: [
        { teks: m.judul, bobot: 5 },
        { teks: m.isi, bobot: 3 },
        { teks: `${namaTopikSubtopik.get(m.subtopikId) ?? ''} ${m.sumberId}`, bobot: 2, metadata: true },
        { teks: [m.kode?.cpp ?? '', m.kode?.pascal ?? ''].join(' '), bobot: 1 },
      ].map((b) => ({ ...b, teks: teksPolos(b.teks) })),
    })),
  ];
}

const awalKata = (teks: string, i: number) => i === 0 || !/[a-z0-9]/.test(teks[i - 1]);

/** Potongan ±panjang karakter di sekitar kemunculan pertama salah satu token. */
export function cuplikan(teks: string, token: string[], panjang = 140): string {
  const kecil = teks.toLowerCase();
  const posisi = token.map((t) => kecil.indexOf(t)).filter((i) => i >= 0);
  const pusat = posisi.length ? Math.min(...posisi) : 0;
  const mulai = Math.max(0, pusat - Math.floor(panjang / 3));
  const akhir = Math.min(teks.length, mulai + panjang);
  return (mulai > 0 ? '…' : '') + teks.slice(mulai, akhir).trim() + (akhir < teks.length ? '…' : '');
}

/**
 * Semua token harus muncul di dokumen (AND). Skor tiap token = bobot bidang terbaik tempat
 * ia muncul, ×2 jika muncul di awal kata. Id yang persis sama (mis. "p02-07") selalu teratas.
 */
export function cari(indeks: DokumenCari[], kueri: string, batas = 50): HasilCari[] {
  const token = tokenKueri(kueri);
  if (token.length === 0) return [];
  const kueriId = kueri.trim().toLowerCase();
  const hasil: HasilCari[] = [];
  for (const d of indeks) {
    const kecil = d.bidang.map((b) => b.teks.toLowerCase());
    let skor = 0;
    let lengkap = true;
    for (const t of token) {
      let terbaik = 0;
      kecil.forEach((teks, i) => {
        const p = teks.indexOf(t);
        if (p >= 0) terbaik = Math.max(terbaik, d.bidang[i].bobot * (awalKata(teks, p) ? 2 : 1));
      });
      if (terbaik === 0) { lengkap = false; break; }
      skor += terbaik;
    }
    if (!lengkap) continue;
    if (d.id.toLowerCase() === kueriId) skor += 1000;
    // Cuplikan dari bidang berbobot tertinggi yang memuat token.
    const isi = d.bidang.filter((b) => !b.metadata);
    const bidang = [...isi].sort((a, b) => b.bobot - a.bobot)
      .find((b) => token.some((t) => b.teks.toLowerCase().includes(t))) ?? isi[0];
    hasil.push({ jenis: d.jenis, id: d.id, skor, cuplikan: cuplikan(bidang.teks, token) });
  }
  return hasil.sort((a, b) => b.skor - a.skor || a.id.localeCompare(b.id)).slice(0, batas);
}

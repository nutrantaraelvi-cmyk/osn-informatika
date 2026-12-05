import type { BahasaKode, JenisToken, PotonganKode } from '../types';

const KATA_KUNCI: Record<BahasaKode, Set<string>> = {
  cpp: new Set([
    'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return', 'goto',
    'using', 'namespace', 'const', 'static', 'struct', 'class', 'public', 'private', 'protected', 'template',
    'typename', 'new', 'delete', 'true', 'false', 'nullptr', 'sizeof', 'typedef', 'auto', 'inline', 'operator',
    'and', 'or', 'not', 'xor', 'this',
  ]),
  // Pascal tidak peka huruf besar/kecil: dicocokkan dalam huruf kecil.
  pascal: new Set([
    'program', 'var', 'const', 'type', 'begin', 'end', 'if', 'then', 'else', 'for', 'to', 'downto', 'do', 'while',
    'repeat', 'until', 'case', 'of', 'function', 'procedure', 'array', 'record', 'and', 'or', 'not', 'xor', 'div',
    'mod', 'shl', 'shr', 'in', 'true', 'false', 'nil', 'uses', 'exit', 'break', 'continue', 'with', 'set', 'string',
  ]),
};

const TIPE: Record<BahasaKode, Set<string>> = {
  cpp: new Set([
    'int', 'long', 'short', 'char', 'bool', 'float', 'double', 'void', 'unsigned', 'signed', 'string', 'vector',
    'pair', 'map', 'set', 'queue', 'stack', 'priority_queue', 'deque', 'size_t', 'std', 'cin', 'cout', 'endl',
  ]),
  pascal: new Set([
    'integer', 'longint', 'int64', 'byte', 'word', 'real', 'double', 'extended', 'boolean', 'char', 'qword',
    'cardinal', 'shortint', 'smallint',
  ]),
};

/** Kode soal OSN-K lama memakai pseudo-Pascal; contoh materi bisa keduanya. */
export function tebakBahasa(kode: string): BahasaKode {
  return /:=|\bbegin\b|\bend\s*[.;]|\bwriteln?\b/i.test(kode) ? 'pascal' : 'cpp';
}

type Aturan = { pola: RegExp; jenis: JenisToken | 'kata' };

// Setiap pola diberi flag "y" (sticky): dicocokkan tepat di posisi sekarang.
const ATURAN: Record<BahasaKode, Aturan[]> = {
  cpp: [
    { pola: /\/\/[^\n]*/y, jenis: 'komentar' },
    { pola: /\/\*[\s\S]*?(?:\*\/|$)/y, jenis: 'komentar' },
    { pola: /#[ \t]*\w+(?:[ \t]*<[^>\n]*>)?/y, jenis: 'praprosesor' },
    { pola: /"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?/y, jenis: 'string' },
    { pola: /\d[\d']*(?:\.\d+)?(?:e[+-]?\d+)?[uUlLfF]*|\.\d+/y, jenis: 'angka' },
    { pola: /[A-Za-z_]\w*/y, jenis: 'kata' },
  ],
  pascal: [
    { pola: /\/\/[^\n]*/y, jenis: 'komentar' },
    { pola: /\{[\s\S]*?(?:\}|$)/y, jenis: 'komentar' },
    { pola: /\(\*[\s\S]*?(?:\*\)|$)/y, jenis: 'komentar' },
    { pola: /'(?:[^'\n]|'')*'?/y, jenis: 'string' },
    { pola: /\$[0-9A-Fa-f]+|\d+(?:\.\d+)?(?:e[+-]?\d+)?/y, jenis: 'angka' },
    { pola: /[A-Za-z_]\w*/y, jenis: 'kata' },
  ],
};

function jenisKata(kata: string, bahasa: BahasaKode, berikut: string): JenisToken {
  const kunci = bahasa === 'pascal' ? kata.toLowerCase() : kata;
  if (KATA_KUNCI[bahasa].has(kunci)) return 'kata-kunci';
  if (TIPE[bahasa].has(kunci)) return 'tipe';
  return /^\s*\(/.test(berikut) ? 'fungsi' : 'teks';
}

/**
 * Pecah kode jadi token berwarna, dikelompokkan per baris (untuk nomor baris).
 * Token yang melintasi baris (komentar blok) dipotong di setiap '\n'. Baris kosong = [].
 * Menggabungkan semua teks dengan '\n' menghasilkan kode asli (tanpa '\n' penutup); tidak ada karakter hilang.
 */
export function warnaiKode(kode: string, bahasa: BahasaKode): PotonganKode[][] {
  const token: PotonganKode[] = [];
  const tambah = (teks: string, jenis: JenisToken) => {
    const akhir = token[token.length - 1];
    if (akhir && akhir.jenis === jenis && jenis === 'teks') akhir.teks += teks;
    else token.push({ teks, jenis });
  };
  let i = 0;
  while (i < kode.length) {
    let cocok = false;
    for (const { pola, jenis } of ATURAN[bahasa]) {
      pola.lastIndex = i;
      const m = pola.exec(kode);
      if (!m || m[0].length === 0) continue;
      const teks = m[0];
      tambah(teks, jenis === 'kata' ? jenisKata(teks, bahasa, kode.slice(i + teks.length, i + teks.length + 3)) : jenis);
      i += teks.length;
      cocok = true;
      break;
    }
    if (!cocok) tambah(kode[i++], 'teks');
  }

  const baris: PotonganKode[][] = [[]];
  for (const t of token) {
    t.teks.split('\n').forEach((bagian, j) => {
      if (j > 0) baris.push([]);
      if (bagian) baris[baris.length - 1].push({ teks: bagian, jenis: t.jenis });
    });
  }
  // '\n' penutup tidak perlu jadi baris kosong bernomor di akhir.
  if (kode.endsWith('\n') && baris.length > 1) baris.pop();
  return baris;
}

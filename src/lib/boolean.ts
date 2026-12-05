import type { EkspresiBoolean, OperatorBiner, TabelKebenaran } from '../types';

/** Batas variabel: 6 variabel = 64 baris, masih nyaman dibaca di HP. */
export const MAKS_VARIABEL = 6;

type Token =
  | { t: 'var'; nama: string; pos: number }
  | { t: 'konst'; nilai: boolean; pos: number }
  | { t: 'tidak'; pos: number }
  | { t: 'op'; op: OperatorBiner; pos: number }
  | { t: '('; pos: number }
  | { t: ')'; pos: number };

// Simbol yang dikenali. Urutan penting: yang lebih panjang dicoba lebih dulu.
const SIMBOL: [string, Token['t'] | OperatorBiner][] = [
  ['≡', 'ekuivalen'], ['==', 'ekuivalen'],
  ['<->', 'biimplikasi'], ['<=>', 'biimplikasi'], ['↔', 'biimplikasi'], ['⇔', 'biimplikasi'],
  ['->', 'implikasi'], ['=>', 'implikasi'], ['→', 'implikasi'], ['⇒', 'implikasi'],
  ['&&', 'dan'], ['&', 'dan'], ['∧', 'dan'], ['*', 'dan'], ['.', 'dan'],
  ['||', 'atau'], ['|', 'atau'], ['∨', 'atau'], ['+', 'atau'],
  ['^', 'xor'], ['⊕', 'xor'],
  ['!', 'tidak'], ['~', 'tidak'], ['¬', 'tidak'], ["'", 'tidak'],
  ['(', '('], [')', ')'],
];

// Kata (Pascal/C++/Indonesia) dan perintah LaTeX yang dipakai di soal, mis. $p \land \neg q$.
const KATA: Record<string, Token['t'] | OperatorBiner | boolean> = {
  and: 'dan', dan: 'dan', land: 'dan', wedge: 'dan',
  or: 'atau', atau: 'atau', lor: 'atau', vee: 'atau',
  xor: 'xor', oplus: 'xor',
  not: 'tidak', tidak: 'tidak', neg: 'tidak', lnot: 'tidak',
  to: 'implikasi', rightarrow: 'implikasi', implies: 'implikasi', imp: 'implikasi',
  leftrightarrow: 'biimplikasi', iff: 'biimplikasi', eqv: 'biimplikasi',
  equiv: 'ekuivalen', ekuivalen: 'ekuivalen',
  true: true, false: false, benar: true, salah: false,
};

// Konstanta huruf besar tunggal seperti di materi: p ∧ T ≡ p, p ∨ F ≡ p.
const KONSTANTA_HURUF: Record<string, boolean> = { T: true, F: false };

// Perintah LaTeX yang hanya mengatur tampilan; isinya tetap dibaca, mis. \text{pizza} → pizza.
const PERINTAH_TAMPILAN = new Set(['text', 'mathrm', 'mathit', 'mathbf', 'textit', 'textbf', 'left', 'right']);

function buatToken(teks: string): Token[] {
  const hasil: Token[] = [];
  let i = 0;
  while (i < teks.length) {
    const c = teks[i];
    if (/[\s${}]/.test(c)) { i++; continue; }
    // Spasi LaTeX: \, \; \: \! dan "\ "
    if (c === '\\' && /[,;:! ]/.test(teks[i + 1] ?? '')) { i += 2; continue; }
    if (c === '0' || c === '1') { hasil.push({ t: 'konst', nilai: c === '1', pos: i }); i++; continue; }
    const awal = i;
    const garisMiring = c === '\\';
    if (garisMiring || /[A-Za-z_]/.test(c)) {
      if (garisMiring) i++;
      let j = i;
      while (j < teks.length && /[A-Za-z0-9_]/.test(teks[j])) j++;
      const kata = teks.slice(i, j);
      i = j;
      if (garisMiring && PERINTAH_TAMPILAN.has(kata)) continue;
      if (!garisMiring && kata in KONSTANTA_HURUF) { hasil.push({ t: 'konst', nilai: KONSTANTA_HURUF[kata], pos: awal }); continue; }
      const arti = KATA[kata.toLowerCase()];
      if (typeof arti === 'boolean') hasil.push({ t: 'konst', nilai: arti, pos: awal });
      else if (arti === 'tidak') hasil.push({ t: 'tidak', pos: awal });
      else if (arti) hasil.push({ t: 'op', op: arti as OperatorBiner, pos: awal });
      else if (garisMiring) throw new Error(`Perintah \\${kata} tidak dikenali (posisi ${awal + 1}).`);
      else hasil.push({ t: 'var', nama: kata, pos: awal });
      continue;
    }
    const cocok = SIMBOL.find(([s]) => teks.startsWith(s, i));
    if (!cocok) throw new Error(`Karakter "${c}" tidak dikenali (posisi ${i + 1}).`);
    const [s, arti] = cocok;
    if (arti === '(' || arti === ')' || arti === 'tidak') hasil.push({ t: arti, pos: i });
    else hasil.push({ t: 'op', op: arti as OperatorBiner, pos: i });
    i += s.length;
  }
  return hasil;
}

// Tingkat ikatan: makin besar makin kuat. ¬ > ∧ > ⊕ > ∨ > → > ↔ (urutan yang umum di buku logika).
const KEKUATAN: Record<OperatorBiner, number> = { ekuivalen: 1, biimplikasi: 2, implikasi: 3, atau: 4, xor: 5, dan: 6 };

/**
 * Ubah teks jadi pohon ekspresi. Notasi pasca-negasi `p'` juga didukung (gaya aljabar boolean).
 * Implikasi bersifat asosiatif kanan: p → q → r = p → (q → r).
 */
export function uraiEkspresi(teks: string): EkspresiBoolean {
  const token = buatToken(teks);
  if (token.length === 0) throw new Error('Ekspresi masih kosong.');
  let k = 0;
  const lihat = () => token[k];
  const posisi = () => (lihat() ? `posisi ${lihat().pos + 1}` : 'akhir ekspresi');

  function satuan(): EkspresiBoolean {
    const tk = lihat();
    if (!tk) throw new Error('Ekspresi terpotong: masih butuh variabel atau "(" di akhir.');
    k++;
    let e: EkspresiBoolean;
    if (tk.t === 'tidak' && tk.pos >= 0 && !(teks[tk.pos] === "'")) e = { jenis: 'negasi', isi: satuan() };
    else if (tk.t === 'var') e = { jenis: 'variabel', nama: tk.nama };
    else if (tk.t === 'konst') e = { jenis: 'konstanta', nilai: tk.nilai };
    else if (tk.t === '(') {
      e = biner(0);
      if (lihat()?.t !== ')') throw new Error(`Kurung tutup ")" kurang (${posisi()}).`);
      k++;
    } else throw new Error(`Tidak terduga di posisi ${tk.pos + 1}: butuh variabel, "¬", atau "(".`);
    // Pasca-negasi: p'  atau (p ∧ q)'
    while (lihat()?.t === 'tidak' && teks[lihat().pos] === "'") { k++; e = { jenis: 'negasi', isi: e }; }
    return e;
  }

  function biner(minimal: number): EkspresiBoolean {
    let kiri = satuan();
    for (;;) {
      const tk = lihat();
      if (!tk || tk.t !== 'op' || KEKUATAN[tk.op] < minimal) {
        // Dua operand berdampingan tanpa operator, mis. "p q".
        if (tk && (tk.t === 'var' || tk.t === 'konst' || tk.t === '(' || (tk.t === 'tidak' && teks[tk.pos] !== "'"))) {
          throw new Error(`Operator kurang sebelum posisi ${tk.pos + 1}.`);
        }
        return kiri;
      }
      k++;
      const kuat = KEKUATAN[tk.op];
      const kanan = biner(tk.op === 'implikasi' ? kuat : kuat + 1);
      kiri = { jenis: 'biner', op: tk.op, kiri, kanan };
    }
  }

  const hasil = biner(0);
  if (k < token.length) {
    const sisa = token[k];
    throw new Error(sisa.t === ')' ? `Kurung tutup ")" berlebih (posisi ${sisa.pos + 1}).` : `Tidak terduga di posisi ${sisa.pos + 1}.`);
  }
  return hasil;
}

export function daftarVariabel(e: EkspresiBoolean, kumpulan = new Set<string>()): string[] {
  if (e.jenis === 'variabel') kumpulan.add(e.nama);
  else if (e.jenis === 'negasi') daftarVariabel(e.isi, kumpulan);
  else if (e.jenis === 'biner') { daftarVariabel(e.kiri, kumpulan); daftarVariabel(e.kanan, kumpulan); }
  return [...kumpulan].sort((a, b) => a.localeCompare(b));
}

export function evaluasi(e: EkspresiBoolean, nilai: Record<string, boolean>): boolean {
  switch (e.jenis) {
    case 'konstanta': return e.nilai;
    case 'variabel': return nilai[e.nama] ?? false;
    case 'negasi': return !evaluasi(e.isi, nilai);
    case 'biner': {
      const a = evaluasi(e.kiri, nilai);
      const b = evaluasi(e.kanan, nilai);
      switch (e.op) {
        case 'dan': return a && b;
        case 'atau': return a || b;
        case 'xor': return a !== b;
        case 'implikasi': return !a || b;
        case 'biimplikasi':
        case 'ekuivalen': return a === b;
      }
    }
  }
}

/** Baris ke-i: bit variabel pertama paling kiri (0…0, 0…1, …, 1…1), seperti di buku. */
export function buatTabel(e: EkspresiBoolean, variabel = daftarVariabel(e)): TabelKebenaran {
  if (variabel.length > MAKS_VARIABEL) throw new Error(`Maksimal ${MAKS_VARIABEL} variabel (ada ${variabel.length}).`);
  const n = variabel.length;
  const baris = Array.from({ length: 2 ** n }, (_, i) => {
    const nilai = variabel.map((_, j) => ((i >> (n - 1 - j)) & 1) === 1);
    return { nilai, hasil: evaluasi(e, Object.fromEntries(variabel.map((v, j) => [v, nilai[j]]))) };
  });
  const jumlahBenar = baris.filter((b) => b.hasil).length;
  return {
    variabel,
    baris,
    jumlahBenar,
    sifat: jumlahBenar === baris.length ? 'tautologi' : jumlahBenar === 0 ? 'kontradiksi' : 'kontingensi',
  };
}

/**
 * Bandingkan dua ekspresi pada gabungan variabelnya.
 * Mengembalikan null jika ekuivalen, atau baris pertama yang hasilnya berbeda (contoh penyangkal).
 */
export function cariPembeda(a: EkspresiBoolean, b: EkspresiBoolean): Record<string, boolean> | null {
  const variabel = [...new Set([...daftarVariabel(a), ...daftarVariabel(b)])].sort((x, y) => x.localeCompare(y));
  const ta = buatTabel(a, variabel);
  const tb = buatTabel(b, variabel);
  const i = ta.baris.findIndex((r, idx) => r.hasil !== tb.baris[idx].hasil);
  return i < 0 ? null : Object.fromEntries(variabel.map((v, j) => [v, ta.baris[i].nilai[j]]));
}

const SIMBOL_TAMPIL: Record<OperatorBiner, string> = { dan: '∧', atau: '∨', xor: '⊕', implikasi: '→', biimplikasi: '↔', ekuivalen: '≡' };

/** Ekspresi berbentuk "A ≡ B" di tingkat teratas: kedua ruasnya, untuk dicek ekuivalensinya. */
export function pecahEkuivalen(e: EkspresiBoolean): [EkspresiBoolean, EkspresiBoolean] | null {
  return e.jenis === 'biner' && e.op === 'ekuivalen' ? [e.kiri, e.kanan] : null;
}

/** Tulis ulang ekspresi dengan simbol baku dan kurung lengkap, agar pengguna bisa mengecek cara bacanya. */
export function tulisEkspresi(e: EkspresiBoolean, luar = true): string {
  switch (e.jenis) {
    case 'konstanta': return e.nilai ? '1' : '0';
    case 'variabel': return e.nama;
    case 'negasi': return `¬${tulisEkspresi(e.isi, false)}`;
    case 'biner': {
      const isi = `${tulisEkspresi(e.kiri, false)} ${SIMBOL_TAMPIL[e.op]} ${tulisEkspresi(e.kanan, false)}`;
      return luar ? isi : `(${isi})`;
    }
  }
}

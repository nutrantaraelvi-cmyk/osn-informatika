import type { DataVenn } from '../types';

export function daftarDaerah(n: 2 | 3): string[] {
  return n === 2 ? ['A', 'B', 'AB'] : ['A', 'B', 'AB', 'C', 'AC', 'BC', 'ABC'];
}

export function periksaVenn(data: DataVenn): string[] {
  if (!data || typeof data !== 'object') return ['harus berupa objek'];

  const galat: string[] = [];
  const label = data.himpunan;
  const n = Array.isArray(label) ? label.length : 0;
  if (n !== 2 && n !== 3) galat.push('harus berisi 2 atau 3 label himpunan');
  if (Array.isArray(label)) {
    label.forEach((isi, i) => {
      if (typeof isi !== 'string' || !isi.trim()) galat.push(`label himpunan ke-${i + 1} harus berupa teks yang tidak kosong`);
    });
  }

  const kunciSah = n === 2 || n === 3 ? [...daftarDaerah(n), 'luar'] : ['luar'];
  if (!data.daerah || typeof data.daerah !== 'object' || Array.isArray(data.daerah)) {
    galat.push('daerah harus berupa objek');
  } else {
    for (const [kunci, nilai] of Object.entries(data.daerah)) {
      if (!kunciSah.includes(kunci)) galat.push(`kunci daerah "${kunci}" tidak valid`);
      if (typeof nilai === 'number') {
        if (!Number.isInteger(nilai) || nilai < 0) galat.push(`nilai daerah "${kunci}" harus bilangan bulat tidak negatif`);
      } else if (typeof nilai !== 'string' || !nilai.trim() || [...nilai].length > 8) {
        galat.push(`nilai daerah "${kunci}" harus berupa angka atau teks berisi 1–8 karakter`);
      }
    }
  }

  if (data.sorot !== undefined) {
    if (!Array.isArray(data.sorot)) galat.push('sorot harus berupa daftar kunci daerah');
    else {
      for (const kunci of data.sorot) {
        if (!kunciSah.includes(kunci)) galat.push(`kunci sorot "${kunci}" tidak valid`);
      }
    }
  }
  if (data.semesta !== undefined && typeof data.semesta !== 'string') galat.push('label semesta harus berupa teks');
  return galat;
}

export function jumlahHimpunan(data: DataVenn, huruf: string): number | null {
  const n = data.himpunan.length;
  if (n !== 2 && n !== 3) return null;
  const daerah = daftarDaerah(n);
  if (huruf.length !== 1 || !daerah.includes(huruf)) return null;

  let jumlah = 0;
  for (const kunci of daerah) {
    if (!kunci.includes(huruf)) continue;
    const nilai = data.daerah[kunci];
    if (typeof nilai !== 'number') return null;
    jumlah += nilai;
  }
  return jumlah;
}

// Jalankan: npm run validasi
// Memeriksa semua file di content/ sebelum build. Gagal (exit 1) jika ada galat.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validasiKonten } from '../src/lib/validasi';
import type { Materi, Soal, Sumber, Topik } from '../src/types';

const akar = join(import.meta.dirname, '..', 'content');
const baca = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8'));
const bacaFolder = <T>(dir: string): T[] =>
  readdirSync(join(akar, dir))
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => baca<T[]>(join(akar, dir, f)));

const sumber = baca<Sumber[]>(join(akar, 'sumber.json'));
const topik = baca<Topik[]>(join(akar, 'topik.json'));
const soal = bacaFolder<Soal>('soal');
const materi = bacaFolder<Materi>('materi');

const publik = join(import.meta.dirname, '..', 'public');
const galat = validasiKonten(sumber, topik, soal, materi, (p) => existsSync(join(publik, p)));
const paket = sumber.filter((s) => s.jenis === 'paket').length;
console.log(`Sumber: ${sumber.length} PDF (${paket} paket, ${sumber.length - paket} modul)`);
console.log(`Topik: ${topik.length}, subtopik: ${topik.reduce((n, t) => n + t.subtopik.length, 0)}`);
console.log(`Soal: ${soal.length}, materi: ${materi.length}`);
const perStatus = soal.reduce<Record<string, number>>((a, s) => ((a[s.statusKunci] = (a[s.statusKunci] ?? 0) + 1), a), {});
console.log('Status kunci:', perStatus);

if (galat.length) {
  console.error(`\n${galat.length} galat:`);
  for (const g of galat) console.error(' - ' + g);
  process.exit(1);
}
console.log('\nKonten valid ✓');

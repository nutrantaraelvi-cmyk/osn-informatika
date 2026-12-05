// Jalankan: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hitungSkor } from '../src/lib/skor';
import { buatAcak, kocok } from '../src/lib/acak';
import { perbaruiJadwal, jatuhTempo } from '../src/lib/ulasan';
import { akurasiPerSubtopik, akurasiPerTopik } from '../src/lib/statistik';
import { layakSimulasi, nomorDiPaket, pilihAdaptif, saring, soalPaketAsli } from '../src/lib/pilihSoal';
import { validasiKonten } from '../src/lib/validasi';
import { bintang, comboTerpanjang, daftarLencana, infoLevel, streakHari, totalXp } from '../src/lib/gamifikasi';
import { awalPeriode, buatInsight, buatJadwal, evaluasiEfektivitas, hariDalamMinggu, rekapMingguan } from '../src/lib/insight';
import { bacaCadangan, namaFileCadangan, perluCadangan, susunCadangan } from '../src/lib/cadangan';
import { buatIndeks, cari, cuplikan, teksPolos, tokenKueri } from '../src/lib/pencarian';
import { tebakBahasa, warnaiKode } from '../src/lib/warnaKode';
import { buatTabel, cariPembeda, daftarVariabel, evaluasi, pecahEkuivalen, tulisEkspresi, uraiEkspresi } from '../src/lib/boolean';
import { buatKodeSinkron, gabungProgres, hitungUlangUlasan, KUNCI_PENGATURAN_LOKAL, kodeSah, normalisasiUrl, siapUnggah } from '../src/lib/sinkron';
import { SKOR_BAWAAN, type DataProgres, type Jawaban, type Sesi, type Soal, type Topik } from '../src/types';

const akar = join(import.meta.dirname, '..', 'content');
const soal: Soal[] = JSON.parse(readFileSync(join(akar, 'soal', 'paket-01.json'), 'utf8'));
const topik: Topik[] = JSON.parse(readFileSync(join(akar, 'topik.json'), 'utf8'));
const soalById = new Map(soal.map((s) => [s.id, s]));
const subKeTopik = new Map(topik.flatMap((t) => t.subtopik.map((s) => [s.id, t.id] as const)));
let lulus = 0;
const uji = (nama: string, f: () => void) => {
  f();
  lulus++;
  console.log('✓', nama);
};

uji('skor: +4 benar, −1 salah, 0 kosong', () => {
  const [a, b, c] = soal;
  const salahB = (['A', 'B', 'C', 'D', 'E'] as const).find((o) => o !== b.kunci)!;
  const r = hitungSkor([a, b, c], { [a.id]: a.kunci, [b.id]: salahB, [c.id]: null }, SKOR_BAWAAN);
  assert.deepEqual([r.benar, r.salah, r.kosong, r.skor, r.skorMaks], [1, 1, 1, 3, 12]);
});

uji('kocok: deterministik dengan seed & tidak kehilangan elemen', () => {
  const x = kocok([1, 2, 3, 4, 5, 6], buatAcak(42));
  const y = kocok([1, 2, 3, 4, 5, 6], buatAcak(42));
  assert.deepEqual(x, y);
  assert.deepEqual([...x].sort(), [1, 2, 3, 4, 5, 6]);
});

uji('ulasan: salah → 1 hari, benar beruntun → 3 → 7 → keluar', () => {
  const H = 864e5;
  let j = perbaruiJadwal(undefined, 's', false, 0)!;
  assert.equal(j.jatuhTempo, H);
  j = perbaruiJadwal(j, 's', true, H)!;
  assert.equal(j.intervalHari, 3);
  j = perbaruiJadwal(j, 's', true, 4 * H)!;
  assert.equal(j.intervalHari, 7);
  assert.equal(perbaruiJadwal(j, 's', true, 11 * H), null);
  assert.equal(perbaruiJadwal(undefined, 's', true, 0), null);
  assert.equal(jatuhTempo([j], 10 * H).length, 0);
  assert.equal(jatuhTempo([j], 11 * H).length, 1);
});

const jwb = (soalId: string, benar: boolean, waktu: number): Jawaban => ({
  sesiId: 1, soalId, pilihan: 'A', benar, durasiDetik: 10, pakaiPetunjuk: false, ragu: false, waktu,
});

uji('statistik: akurasi subtopik, jendela, dan agregasi topik', () => {
  const js = [jwb('p01-01', false, 1), jwb('p01-02', true, 2), jwb('p01-12', true, 3)];
  const sub = akurasiPerSubtopik(topik, soalById, js);
  assert.equal(sub.find((a) => a.id === 'md-logika')!.akurasi, 0.5);
  assert.equal(sub.find((a) => a.id === 'md-peluang')!.akurasi, null);
  const jendela = akurasiPerSubtopik(topik, soalById, js, 1);
  assert.equal(jendela.find((a) => a.id === 'md-logika')!.akurasi, 1);
  const md = akurasiPerTopik(topik, sub).find((t) => t.id === 'md')!;
  assert.deepEqual([md.dijawab, md.benar], [3, 2]);
});

uji('pilih soal: saring per topik & adaptif mengutamakan subtopik lemah', () => {
  assert.equal(saring(soal, { topikId: 'md' }, subKeTopik).length, 30);
  assert.equal(saring(soal, { topikId: 'gr' }, subKeTopik).length, 0);
  assert.equal(saring(soal, { sumberId: 'paket-13' }, subKeTopik).length, 1); // soal "terlihat prima"
  const js = soal.filter((s) => s.subtopikId !== 'md-peluang').map((s, i) => jwb(s.id, true, i));
  js.push(jwb('p01-01', false, 99));
  const akurasi = akurasiPerSubtopik(topik, soalById, js);
  const hasil = pilihAdaptif(soal, akurasi, 10, buatAcak(1));
  assert.equal(hasil.length, 10);
  assert.equal(new Set(hasil.map((s) => s.id)).size, 10);
  assert.ok(hasil.some((s) => s.subtopikId === 'md-peluang')); // belum dicoba = dianggap terlemah
});

uji('validasi: menangkap kunci tidak valid & subtopik tidak dikenal', () => {
  const rusak = { ...soal[0], id: 'x', kunci: 'F' as never, subtopikId: 'tidak-ada' };
  const g = validasiKonten([{ id: 'paket-01', driveFileId: 'a' } as never], topik, [rusak], []);
  assert.ok(g.some((x) => x.includes('kunci')));
  assert.ok(g.some((x) => x.includes('subtopikId')));
});

uji('validasi: menangkap LaTeX rusak menjadi karakter kontrol', () => {
  const rusak = { ...soal[0], id: 'y', pembahasan: '$\text{KPK}$' }; // \t → TAB
  const g = validasiKonten([{ id: 'paket-01', driveFileId: 'a' } as never], topik, [rusak], []);
  assert.ok(g.some((x) => x.includes('karakter kontrol')));
});

uji('simulasi: urutan asli ikut soal dari paket lain, soal data cacat dilewati', () => {
  const q = (id: string, sumberId: string, nomorAsli: number, lain?: Record<string, number>, dataCacat?: boolean): Soal => ({
    ...soal[0], id, sumberId, nomorAsli, labelSumberLain: lain && Object.keys(lain), nomorSumberLain: lain, dataCacat,
  });
  const bank = [q('p13-02', 'paket-13', 2), q('p01-30', 'paket-01', 30, { 'paket-13': 1 }), q('p13-03', 'paket-13', 3, undefined, true)];
  assert.deepEqual(soalPaketAsli(bank, 'paket-13').map((s) => s.id), ['p01-30', 'p13-02']);
  assert.deepEqual(soalPaketAsli(bank, 'paket-01').map((s) => s.id), ['p01-30']);
  assert.equal(nomorDiPaket(bank[1], 'paket-13'), 1);
  assert.equal(nomorDiPaket(bank[1], 'paket-01'), 30);
  assert.deepEqual(bank.filter(layakSimulasi).map((s) => s.id), ['p13-02', 'p01-30']);
});

uji('validasi: nomor paket lengkap, nomorSumberLain, perlu-cek & dataCacat', () => {
  const sumber = [{ id: 'paket-01', driveFileId: 'a' }, { id: 'paket-13', driveFileId: 'b' }] as never[];
  const a = { ...soal[0], id: 'a', nomorAsli: 1 };
  const lompat = { ...soal[0], id: 'b', nomorAsli: 3 };
  const g = validasiKonten(sumber, topik, [a, lompat], []);
  assert.ok(g.some((x) => x.includes('paket-01') && x.includes('tidak ada 2')));
  const ganda = validasiKonten(sumber, topik, [a, { ...a, id: 'c' }], []);
  assert.ok(ganda.some((x) => x.includes('ganda 1')));
  // labelSumberLain tanpa nomor → galat; dengan nomor → paket-13 dihitung bernomor 1.
  const label = { ...a, labelSumberLain: ['paket-13'] };
  assert.ok(validasiKonten(sumber, topik, [label], []).some((x) => x.includes('nomorSumberLain["paket-13"]')));
  assert.deepEqual(validasiKonten(sumber, topik, [{ ...label, nomorSumberLain: { 'paket-13': 1 } }], []), []);
  assert.ok(validasiKonten(sumber, topik, [{ ...a, statusKunci: 'perlu-cek' as const, catatan: undefined }], []).some((x) => x.includes('wajib disertai catatan')));
  assert.ok(validasiKonten(sumber, topik, [{ ...a, statusKunci: 'resmi' as const, dataCacat: true }], []).some((x) => x.includes('dataCacat')));
});

uji('validasi: path gambar harus di gambar/ dan filenya ada', () => {
  const sumber = [{ id: 'paket-01', driveFileId: 'a' } as never];
  const salahPath = { ...soal[0], id: 'g1', gambar: ['../rahasia.jpg'] };
  const tidakAda = { ...soal[0], id: 'g2', gambar: ['gambar/paket-01/x.png'] };
  const g = validasiKonten(sumber, topik, [salahPath, tidakAda], [], () => false);
  assert.ok(g.some((x) => x.includes('g1') && x.includes('tidak valid')));
  assert.ok(g.some((x) => x.includes('g2') && x.includes('tidak ada')));
  assert.equal(validasiKonten(sumber, topik, [tidakAda], [], () => true).length, 0);
});

uji('kunci Paket 1 sesuai pembahasan resmi', () => {
  const kunci = soal.map((s) => s.kunci).join('');
  assert.equal(kunci, 'CDEDCBEEBBEBBBBADCADDBDCDEACDC');
});

uji('gamifikasi: XP per tingkat, petunjuk setengah, salah dapat XP usaha', () => {
  const [a] = soal;
  const xpPenuh = { mudah: 10, sedang: 15, sulit: 20 }[a.tingkat];
  const j = jwb(a.id, true, 1);
  assert.equal(totalXp([j], soalById), xpPenuh);
  assert.equal(totalXp([{ ...j, pakaiPetunjuk: true }], soalById), Math.round(xpPenuh / 2));
  assert.equal(totalXp([jwb(a.id, false, 1)], soalById), 2);
  assert.equal(totalXp([{ ...j, pilihan: null }], soalById), 0);
});

uji('gamifikasi: level naik dengan biaya 100, 150, 200, ...', () => {
  assert.deepEqual(infoLevel(0), { level: 1, gelar: 'Pemula', xpDiLevel: 0, xpPerlu: 100 });
  assert.equal(infoLevel(99).level, 1);
  assert.equal(infoLevel(100).level, 2);
  assert.deepEqual([infoLevel(260).level, infoLevel(260).xpDiLevel], [3, 10]);
  assert.equal(infoLevel(450).gelar, 'Penjelajah Bit'); // level 4
});

uji('gamifikasi: streak hari, combo, bintang', () => {
  const H = 864e5;
  const js = [jwb('p01-01', true, 0), jwb('p01-02', true, H + 5), jwb('p01-03', true, 2 * H + 5)];
  assert.equal(streakHari(js, 2 * H + 100, 0), 3);
  assert.equal(streakHari(js, 3 * H + 100, 0), 3); // kemarin masih dihitung
  assert.equal(streakHari(js, 4 * H + 100, 0), 0); // putus
  assert.equal(streakHari([jwb('p01-01', true, 23 * 3600e3)], 25 * 3600e3, -420), 1); // WIB: hari yang sama
  assert.equal(comboTerpanjang([...js, jwb('p01-04', false, 3 * H), jwb('p01-05', true, 4 * H)]), 3);
  assert.deepEqual([bintang(8, 10), bintang(6, 10), bintang(3, 10), bintang(2, 10), bintang(0, 0)], [3, 2, 1, 0, 0]);
});

uji('gamifikasi: lencana langkah pertama & sempurna', () => {
  const ids = soal.slice(0, 5).map((s) => s.id);
  const js = ids.map((id, i) => ({ ...jwb(id, true, i), pilihan: soalById.get(id)!.kunci }));
  const sesi = [{ id: 1, mode: 'latihan' as const, soalIds: ids, mulai: 0, selesai: 10, aturanSkor: SKOR_BAWAAN }];
  const l = daftarLencana(js, sesi, soalById, subKeTopik, topik.length, 100, 0);
  const dapat = new Set(l.filter((x) => x.dapat).map((x) => x.id));
  assert.ok(dapat.has('langkah-pertama') && dapat.has('sempurna') && dapat.has('combo-5'));
  assert.ok(!dapat.has('simulator') && !dapat.has('seratus-benar'));
  assert.equal(daftarLencana([], [], soalById, subKeTopik, topik.length, 0, 0).filter((x) => x.dapat).length, 0);
});

// ===== Insight, jadwal, evaluasi =====
const HARI = 864e5;
const SABTU = Date.UTC(2026, 11, 5, 12); // Sabtu 5 Des 2026, 12:00 UTC

uji('insight: hari dalam minggu & awal periode (UTC dan WIB)', () => {
  assert.equal(hariDalamMinggu(Date.UTC(2026, 11, 7), 0), 0); // Senin
  assert.equal(hariDalamMinggu(Date.UTC(2026, 11, 6), 0), 6); // Minggu
  assert.equal(awalPeriode('minggu', SABTU, 0), Date.UTC(2026, 10, 30));
  assert.equal(awalPeriode('bulan', SABTU, 0), Date.UTC(2026, 11, 1));
  // 5 Des 20:00 UTC = 6 Des 03:00 WIB → hari dimulai 5 Des 17:00 UTC
  assert.equal(awalPeriode('hari', Date.UTC(2026, 11, 5, 20), -420), Date.UTC(2026, 11, 5, 17));
});

uji('insight: minggu ini vs minggu lalu, target, dan pesan', () => {
  const js = [jwb('p01-01', true, SABTU - HARI), jwb('p01-02', false, SABTU), jwb('p01-03', true, SABTU), jwb('p01-04', true, SABTU - 7 * HARI)];
  const r = buatInsight('minggu', js, soalById, subKeTopik, topik, SABTU, 0);
  assert.deepEqual([r.ini.dijawab, r.ini.benar, r.ini.hariAktif, r.lalu.dijawab, r.target], [3, 2, 2, 1, 60]);
  assert.ok(r.pesan[0].includes('kurang 57'));
  assert.equal(buatInsight('hari', js, soalById, subKeTopik, topik, SABTU, 0).ini.dijawab, 2);
  assert.equal(buatInsight('bulan', js, soalById, subKeTopik, topik, SABTU, 0).target, Math.ceil((60 / 7) * 31));
  assert.ok(buatInsight('hari', [], soalById, subKeTopik, topik, SABTU, 0).pesan[0].startsWith('Belum ada soal'));
});

uji('jadwal: fondasi → simulasi → pemantapan, topik tuntas dilewati', () => {
  const osn = SABTU + 20 * 7 * HARI;
  const j = buatJadwal(osn, SABTU, 0, topik, []);
  assert.equal(j.length, 21);
  assert.equal(j[20].fase, 'pemantapan');
  assert.ok(j.slice(12, 20).every((m) => m.fase === 'simulasi'));
  assert.deepEqual([j[0].fase, j[0].fokus], ['fondasi', [topik[0].id]]);
  assert.ok(j.every((m) => m.hari.length === 7 && m.hari.every((h) => h.tugas.length > 0)));
  assert.equal(j[1].mulai - j[0].mulai, 7 * HARI);
  const k = buatJadwal(osn, SABTU, 0, topik, [{ id: topik[0].id, dijawab: 30, akurasi: 0.9 }]);
  assert.deepEqual(k[0].fokus, [topik[1].id]);
  const satu = buatJadwal(SABTU + HARI, SABTU, 0, topik, []);
  assert.deepEqual(satu.map((m) => m.fase), ['pemantapan']);
});

uji('evaluasi: tanpa data dan dengan 20 hari aktif', () => {
  const kosong = evaluasiEfektivitas([], [], soalById, subKeTopik, topik, SABTU, 0);
  assert.deepEqual([kosong.skor, kosong.label], [null, 'Belum ada data']);
  const js = Array.from({ length: 20 }, (_, d) => ({ ...jwb(soal[d].id, true, SABTU - d * HARI), durasiDetik: 100 }));
  const e = evaluasiEfektivitas(js, [], soalById, subKeTopik, topik, SABTU, 0);
  const skor = Object.fromEntries(e.indikator.map((i) => [i.id, i.skor]));
  assert.deepEqual(skor, { konsistensi: 100, volume: 8, akurasi: 100, kemajuan: null, retensi: null, kecepatan: 100 });
  assert.deepEqual([e.skor, e.label], [77, 'Efektif']);
  assert.equal(e.saran.length, 1); // hanya volume yang < 70
});

uji('rekap mingguan: dikelompokkan per Senin', () => {
  const r = rekapMingguan([jwb('p01-01', true, SABTU), jwb('p01-02', false, SABTU - HARI), jwb('p01-03', true, SABTU - 7 * HARI)], 0);
  assert.deepEqual(r.map((m) => [m.mingguMulai, m.dijawab, m.benar]), [['2026-11-23', 1, 1], ['2026-11-30', 2, 1]]);
});

// ===== Cadangan =====
uji('cadangan: versi 2 bolak-balik, versi 1 lama, dan file rusak', () => {
  const data = { sesi: [], jawaban: [jwb('p01-01', true, SABTU)], ulasan: [], catatan: [], baca: [], pengaturan: [] };
  const evaluasi = evaluasiEfektivitas(data.jawaban, [], soalById, subKeTopik, topik, SABTU, 0);
  const c = susunCadangan(data, [], rekapMingguan(data.jawaban, 0), evaluasi, SABTU);
  assert.deepEqual([c.versi, c.ringkasan.totalJawaban, c.ringkasan.akurasiTotal], [2, 1, 1]);
  assert.deepEqual(bacaCadangan(JSON.stringify(c)), data);
  assert.deepEqual(bacaCadangan(JSON.stringify({ versi: 1, ...data })), data);
  assert.throws(() => bacaCadangan('bukan json'), /JSON/);
  assert.throws(() => bacaCadangan(JSON.stringify({ versi: 2, data: { ...data, jawaban: undefined } })), /jawaban/);
  assert.throws(() => bacaCadangan('{"versi":9}'), /tidak dikenali/);
  assert.equal(namaFileCadangan('2026-12-05'), 'progres-osnk-2026-12-05.json');
});

uji('cadangan: pengingat mingguan', () => {
  assert.equal(perluCadangan(undefined, false, SABTU), false); // belum ada progres
  assert.equal(perluCadangan(undefined, true, SABTU), true);
  assert.equal(perluCadangan(SABTU - 6 * HARI, true, SABTU), false);
  assert.equal(perluCadangan(SABTU - 7 * HARI, true, SABTU), true);
});

uji('pencarian: teks polos, token, AND, id persis teratas', () => {
  assert.equal(teksPolos('Hitung $\\binom{5}{2}$ **cepat**'), 'Hitung binom 5 2 cepat');
  assert.deepEqual(tokenKueri('  Graf  graf BFS '), ['graf', 'bfs']);
  const m = { id: 'm-x', subtopikId: soal[0].subtopikId, sumberId: 'paket-01', judul: 'Prinsip Sarang Merpati', isi: 'Jika $n+1$ merpati masuk $n$ sarang…' };
  const indeks = buatIndeks(soal, [m], topik);
  assert.equal(indeks.length, soal.length + 1);
  assert.deepEqual(cari(indeks, ''), []);
  const h = cari(indeks, 'sarang merpati');
  assert.equal(h[0].id, 'm-x');
  assert.equal(h[0].jenis, 'materi');
  assert.deepEqual(cari(indeks, 'merpati zzzqqq'), []); // semua token wajib ada
  const id = soal[6].id;
  assert.equal(cari(indeks, id.toUpperCase())[0].id, id);
  assert.ok(cari(indeks, 'paket', 5).length <= 5);
  // Kata yang hanya ada di pembahasan tetap ketemu, tapi cuplikannya dari teks soal.
  const q = { ...soal[0], id: 'pX-01', teks: 'Soal pendek.', pembahasan: 'Jawabannya rahasiaxyz.' };
  const hp = cari(buatIndeks([q], [], topik), 'rahasiaxyz');
  assert.equal(hp[0].cuplikan, 'Soal pendek.');
});

uji('pencarian: nama topik, paket sumber, dan paket soal duplikat', () => {
  const q = { ...soal[0], sumberId: 'paket-01', labelSumberLain: ['paket-13'] };
  const lain = { ...q, id: 'p02-01', sumberId: 'paket-02', labelSumberLain: [], teks: 'Hitung 13 bilangan.' };
  const m = { id: 'm-x', subtopikId: q.subtopikId, sumberId: 'paket-01', judul: 'Ringkasan', isi: 'Isi.' };
  const indeks = buatIndeks([q, lain], [m], topik);
  const nama = topik.find((t) => t.subtopik.some((s) => s.id === q.subtopikId))!.nama;
  assert.equal(cari(indeks, nama).length, 3);
  assert.equal(cari(indeks, 'paket-01').length, 2);
  assert.equal(cari(indeks, 'Paket 1').length, 2);
  assert.deepEqual(cari(indeks, 'paket-13').map((h) => h.id), [q.id]);
  assert.deepEqual(cari(indeks, 'paket 13').map((h) => h.id), [q.id]);
});

uji('pencarian: cuplikan memusat ke kata yang dicari', () => {
  const t = 'a'.repeat(300) + ' kata kunci ' + 'b'.repeat(300);
  const c = cuplikan(t, ['kunci'], 60);
  assert.ok(c.startsWith('…') && c.endsWith('…') && c.includes('kunci'));
  assert.equal(cuplikan('pendek', ['x']), 'pendek');
});

const sesiUji = (id: number, mulai: number, selesai?: number): Sesi => ({
  id, mode: 'latihan', soalIds: ['a', 'b'], mulai, selesai, aturanSkor: SKOR_BAWAAN,
});
const jwbUji = (id: number, sesiId: number, soalId: string, benar: boolean, waktu: number): Jawaban => ({
  id, sesiId, soalId, pilihan: benar ? 'A' : 'B', benar, durasiDetik: 5, pakaiPetunjuk: false, ragu: false, waktu,
});
const kosongProgres = (): DataProgres => ({ sesi: [], jawaban: [], ulasan: [], catatan: [], baca: [], pengaturan: [] });

uji('sinkron: id bentrok antar perangkat dinomori ulang, jawaban ikut sesinya', () => {
  // Laptop dan HP sama-sama punya "sesi #1", tetapi isinya berbeda.
  const laptop = { ...kosongProgres(), sesi: [sesiUji(1, 1000, 1100)], jawaban: [jwbUji(1, 1, 'a', false, 1050)] };
  const hp = { ...kosongProgres(), sesi: [sesiUji(1, 2000, 2100)], jawaban: [jwbUji(1, 1, 'b', true, 2050)] };
  const g = gabungProgres(laptop, hp);
  assert.deepEqual(g.sesi.map((s) => [s.id, s.mulai]), [[1, 1000], [2, 2000]]);
  assert.deepEqual(g.jawaban.map((j) => [j.id, j.sesiId, j.soalId]), [[1, 1, 'a'], [2, 2, 'b']]);
  // Id sesi lokal tidak berubah walau sesi dari HP lebih lama: sesi yang sedang dikerjakan tetap aman.
  const dariHp = gabungProgres(hp, laptop);
  assert.deepEqual(dariHp.sesi.map((s) => [s.id, s.mulai]), [[1, 2000], [2, 1000]]);
  assert.deepEqual(dariHp.jawaban.map((j) => [j.sesiId, j.soalId]), [[2, 'a'], [1, 'b']]);
  const lompat = { ...kosongProgres(), sesi: [sesiUji(7, 5000)] };
  assert.deepEqual(gabungProgres(lompat, laptop).sesi.map((s) => s.id), [7, 8]);
  // Sinkron dua kali tidak menggandakan data (idempoten).
  assert.deepEqual(gabungProgres(g, g), g);
  assert.deepEqual(gabungProgres(g, laptop), g);
});

uji('sinkron: sesi sama → versi selesai menang; jawaban terakhir menang', () => {
  const a = { ...kosongProgres(), sesi: [sesiUji(5, 1000)], jawaban: [jwbUji(9, 5, 'a', false, 1010)] };
  const b = { ...kosongProgres(), sesi: [sesiUji(2, 1000, 1200)], jawaban: [jwbUji(3, 2, 'a', true, 1100)] };
  const g = gabungProgres(a, b);
  assert.equal(g.sesi.length, 1);
  assert.equal(g.sesi[0].selesai, 1200);
  assert.deepEqual(g.jawaban.map((j) => [j.sesiId, j.benar]), [[5, true]]); // id lokal (5) dipertahankan
  // Jawaban yatim (sesinya tidak ada) dibuang.
  assert.equal(gabungProgres({ ...kosongProgres(), jawaban: [jwbUji(1, 99, 'a', true, 1)] }, kosongProgres()).jawaban.length, 0);
});

uji('sinkron: ulasan dihitung ulang dari jawaban sesi selesai', () => {
  const H = 864e5;
  // Salah di laptop (hari 0), lalu benar 3x di HP → soal keluar dari antrean.
  const laptop = { ...kosongProgres(), sesi: [sesiUji(1, 0, 10)], jawaban: [jwbUji(1, 1, 'a', false, 5)],
    ulasan: [{ soalId: 'a', jatuhTempo: 10 + H, intervalHari: 1, benarBeruntun: 0 }] };
  const hp = { ...kosongProgres(),
    sesi: [sesiUji(1, H, H + 10), sesiUji(2, 4 * H, 4 * H + 10), sesiUji(3, 11 * H, 11 * H + 10)],
    jawaban: [jwbUji(1, 1, 'a', true, H + 5), jwbUji(2, 2, 'a', true, 4 * H + 5), jwbUji(3, 3, 'a', true, 11 * H + 5)] };
  assert.deepEqual(gabungProgres(laptop, hp).ulasan, []);
  assert.deepEqual(gabungProgres(laptop, kosongProgres()).ulasan, laptop.ulasan);
  // Sesi yang belum selesai tidak memengaruhi ulasan (sama seperti selesaikanSesi).
  assert.deepEqual(hitungUlangUlasan([sesiUji(1, 0)], [jwbUji(1, 1, 'a', false, 5)]), []);
});

uji('sinkron: catatan terbaru, baca terawal, pengaturan lokal menang, siapUnggah', () => {
  const a = { ...kosongProgres(),
    catatan: [{ kunci: 'soal:x', isi: 'lama', diubah: 1 }], baca: [{ materiId: 'm', selesai: 50 }],
    pengaturan: [{ kunci: 'bahasaKode', nilai: 'pascal' }, { kunci: 'sinkron', nilai: { kode: 'rahasia' } }] };
  const b = { ...kosongProgres(),
    catatan: [{ kunci: 'soal:x', isi: 'baru', diubah: 2 }], baca: [{ materiId: 'm', selesai: 10 }, { materiId: 'n', selesai: 7 }],
    pengaturan: [{ kunci: 'bahasaKode', nilai: 'cpp' }, { kunci: 'efek', nilai: { suara: false, animasi: true } }] };
  const g = gabungProgres(a, b);
  assert.deepEqual(g.catatan.map((c) => c.isi), ['baru']);
  assert.deepEqual(g.baca.map((x) => [x.materiId, x.selesai]), [['m', 10], ['n', 7]]);
  assert.equal(g.pengaturan.find((p) => p.kunci === 'bahasaKode')?.nilai, 'pascal');
  assert.deepEqual(siapUnggah(g).pengaturan.map((p) => p.kunci), ['bahasaKode', 'efek']);
  assert.ok(KUNCI_PENGATURAN_LOKAL.includes('sinkron'));
});

uji('sinkron: kode acak 26 karakter, validasi kode & URL', () => {
  const kode = buatKodeSinkron(new Uint8Array(16).map((_, i) => i * 37));
  assert.equal(kode.length, 26);
  assert.ok(kodeSah(kode));
  assert.equal(buatKodeSinkron(new Uint8Array(16)), 'a'.repeat(26));
  assert.notEqual(buatKodeSinkron(new Uint8Array(16).fill(255)), kode);
  assert.throws(() => buatKodeSinkron(new Uint8Array(8)));
  assert.equal(kodeSah('pendek'), false);
  assert.equal(kodeSah('HURUF-BESAR-TIDAK-BOLEH-123'), false);
  assert.equal(normalisasiUrl(' https://abc.supabase.co/// '), 'https://abc.supabase.co');
});

uji('boolean: notasi simbol, kata Pascal, dan LaTeX dari soal dibaca sama', () => {
  const baku = 'p ∧ ¬q → r';
  for (const t of ['p & !q -> r', 'p and not q => r', '$p \\land \\neg q \\to r$', "p.q' -> r", 'p && ~q → r']) {
    assert.equal(tulisEkspresi(uraiEkspresi(t)), '(p ∧ ¬q) → r', t);
  }
  assert.deepEqual(daftarVariabel(uraiEkspresi(baku)), ['p', 'q', 'r']);
  // Prioritas: ¬ > ∧ > ⊕ > ∨ > → > ↔ ; implikasi asosiatif kanan.
  assert.equal(tulisEkspresi(uraiEkspresi('a | b & c')), 'a ∨ (b ∧ c)');
  assert.equal(tulisEkspresi(uraiEkspresi('a xor b or c')), '(a ⊕ b) ∨ c');
  assert.equal(tulisEkspresi(uraiEkspresi('p -> q -> r')), 'p → (q → r)');
  assert.equal(tulisEkspresi(uraiEkspresi('p -> q <-> r')), '(p → q) ↔ r');
  assert.equal(tulisEkspresi(uraiEkspresi("(a + b)'")), '¬(a ∨ b)');
  assert.equal(evaluasi(uraiEkspresi('1 and not 0'), {}), true);
  // Notasi materi: ≡ paling lemah, \text{...}, spasi LaTeX, konstanta T/F.
  assert.equal(tulisEkspresi(uraiEkspresi('p \\to q \\equiv \\neg p \\lor q')), '(p → q) ≡ (¬p ∨ q)');
  assert.equal(tulisEkspresi(uraiEkspresi('\\neg(\\text{pizza} \\land \\text{burger})')), '¬(pizza ∧ burger)');
  assert.equal(tulisEkspresi(uraiEkspresi('a\\,\\land\\; b')), 'a ∧ b');
  assert.equal(buatTabel(uraiEkspresi('p \\land T \\equiv p')).sifat, 'tautologi');
  assert.equal(buatTabel(uraiEkspresi('p \\lor F \\equiv T')).sifat, 'kontingensi');
  assert.deepEqual(daftarVariabel(uraiEkspresi('T or F or t')), ['t']);
  const [kiri, kanan] = pecahEkuivalen(uraiEkspresi('p -> q == !p | q'))!;
  assert.equal(tulisEkspresi(kiri) + ' | ' + tulisEkspresi(kanan), 'p → q | ¬p ∨ q');
  assert.equal(pecahEkuivalen(uraiEkspresi('p <-> q')), null);
});

uji('boolean: pesan galat yang jelas', () => {
  assert.throws(() => uraiEkspresi(''), /kosong/);
  assert.throws(() => uraiEkspresi('(p and q'), /Kurung tutup/);
  assert.throws(() => uraiEkspresi('p and q)'), /berlebih/);
  assert.throws(() => uraiEkspresi('p q'), /Operator kurang/);
  assert.throws(() => uraiEkspresi('p and'), /terpotong/);
  assert.throws(() => uraiEkspresi('p # q'), /tidak dikenali/);
  assert.throws(() => uraiEkspresi('\\foo p'), /\\foo/);
  assert.throws(() => buatTabel(uraiEkspresi('a&b&c&d&e&f&g')), /Maksimal 6/);
});

uji('boolean: tabel, sifat, dan hukum-hukum logika', () => {
  const t = buatTabel(uraiEkspresi('p -> q'));
  assert.deepEqual(t.baris.map((b) => [...b.nilai, b.hasil].map(Number).join('')), ['001', '011', '100', '111']);
  assert.equal(t.jumlahBenar, 3);
  assert.equal(t.sifat, 'kontingensi');
  assert.equal(buatTabel(uraiEkspresi('p or not p')).sifat, 'tautologi');
  assert.equal(buatTabel(uraiEkspresi('p and not p')).sifat, 'kontradiksi');
  const sama = (a: string, b: string) => cariPembeda(uraiEkspresi(a), uraiEkspresi(b)) === null;
  assert.ok(sama('not (p and q)', 'not p or not q')); // De Morgan
  assert.ok(sama('p -> q', 'not q -> not p')); // kontraposisi
  assert.ok(sama('p -> q', '!p | q'));
  assert.ok(sama('p xor q', '(p | q) & !(p & q)'));
  assert.ok(sama('p <-> q', '(p -> q) & (q -> p)'));
  assert.ok(!sama('p -> q', 'q -> p')); // konvers TIDAK ekuivalen
  assert.deepEqual(cariPembeda(uraiEkspresi('p -> q'), uraiEkspresi('q -> p')), { p: false, q: true });
  // Variabel yang hanya ada di satu sisi tetap ikut dibandingkan.
  assert.ok(sama('p', 'p and (q or not q)'));
});

const gabungKode = (b: ReturnType<typeof warnaiKode>) => b.map((r) => r.map((t) => t.teks).join('')).join('\n');
const jenisDari = (b: ReturnType<typeof warnaiKode>, teks: string) => b.flat().find((t) => t.teks === teks)?.jenis;

uji('warna kode: Pascal (tak peka huruf, komentar blok multi-baris, string \'\')', () => {
  const kode = "var i: Integer;\nBEGIN\n  { komentar\n  dua baris }\n  for i := 1 to 10 do\n    writeln('it''s', i mod 3);\nend.";
  const b = warnaiKode(kode, 'pascal');
  assert.equal(b.length, 7);
  assert.equal(gabungKode(b), kode); // tidak ada karakter hilang
  assert.equal(jenisDari(b, 'BEGIN'), 'kata-kunci');
  assert.equal(jenisDari(b, 'Integer'), 'tipe');
  assert.equal(jenisDari(b, 'mod'), 'kata-kunci');
  assert.equal(jenisDari(b, 'writeln'), 'fungsi');
  assert.equal(jenisDari(b, "'it''s'"), 'string');
  assert.equal(jenisDari(b, '10'), 'angka');
  assert.deepEqual(b[2].map((t) => t.jenis), ['teks', 'komentar']); // baris 3: indentasi + awal komentar
  assert.deepEqual(b[3].map((t) => t.jenis), ['komentar']); // baris 4 tetap komentar
});

uji('warna kode: C++ (praprosesor, string, komentar, peka huruf)', () => {
  const kode = '#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n\n  long long x = 1\'000LL; // ribuan\n  cout << "a\\"b" << max(x, 2.5e3);\n}\n';
  const b = warnaiKode(kode, 'cpp');
  assert.equal(b.length, 7); // '\n' penutup tidak jadi baris kosong
  assert.equal(gabungKode(b) + '\n', kode);
  assert.deepEqual(b[3], []); // baris kosong
  assert.equal(jenisDari(b, '#include <bits/stdc++.h>'), 'praprosesor');
  assert.equal(jenisDari(b, 'using'), 'kata-kunci');
  assert.equal(jenisDari(b, 'main'), 'fungsi');
  assert.equal(jenisDari(b, "1'000LL"), 'angka');
  assert.equal(jenisDari(b, '// ribuan'), 'komentar');
  assert.equal(jenisDari(b, '"a\\"b"'), 'string');
  assert.equal(jenisDari(b, '2.5e3'), 'angka');
  // C++ peka huruf: "Int" bukan tipe; token teks yang berurutan digabung.
  assert.deepEqual(warnaiKode('Int x;', 'cpp'), [[{ teks: 'Int x;', jenis: 'teks' }]]);
});

uji('warna kode: tebak bahasa', () => {
  assert.equal(tebakBahasa('x := x + 1;'), 'pascal');
  assert.equal(tebakBahasa('begin\n  a\nend.'), 'pascal');
  assert.equal(tebakBahasa('int x = 1;\nx += 2;'), 'cpp');
});

console.log(`\n${lulus} uji lulus`);

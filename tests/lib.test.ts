// Jalankan: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hitungSkor } from '../src/lib/skor';
import { buatAcak, kocok } from '../src/lib/acak';
import { perbaruiJadwal, jatuhTempo } from '../src/lib/ulasan';
import { akurasiPerSubtopik, akurasiPerTopik } from '../src/lib/statistik';
import { pilihAdaptif, saring } from '../src/lib/pilihSoal';
import { validasiKonten } from '../src/lib/validasi';
import { bintang, comboTerpanjang, daftarLencana, infoLevel, streakHari, totalXp } from '../src/lib/gamifikasi';
import { awalPeriode, buatInsight, buatJadwal, evaluasiEfektivitas, hariDalamMinggu, rekapMingguan } from '../src/lib/insight';
import { bacaCadangan, namaFileCadangan, perluCadangan, susunCadangan } from '../src/lib/cadangan';
import { SKOR_BAWAAN, type Jawaban, type Soal, type Topik } from '../src/types';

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

console.log(`\n${lulus} uji lulus`);

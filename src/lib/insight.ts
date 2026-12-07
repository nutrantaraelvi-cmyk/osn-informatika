import type {
  Evaluasi,
  FaseBelajar,
  HariAktivitas,
  HariRencana,
  IndikatorEvaluasi,
  Insight,
  Jawaban,
  JenisPeriode,
  MingguRencana,
  PesanInsight,
  RekapMinggu,
  RingkasanPeriode,
  Sesi,
  Soal,
} from '../types';
import { nomorHari } from './gamifikasi';

// Semua waktu memakai `offsetMenit` = Date#getTimezoneOffset() (WIB = -420),
// supaya fungsi tetap murni dan bisa diuji tanpa bergantung zona waktu mesin.

const HARI_MS = 864e5;
export const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const;

/** Target dari PRD: ≥ 60 soal per minggu, akurasi ≥ 80%. */
export const TARGET_MINGGUAN = 60;
export const TARGET_AKURASI = 0.8;
/** OSN-K: 40 soal pemecahan masalah dalam 150 menit ≈ 225 detik per soal. */
export const DETIK_PER_SOAL_OSNK = 225;

/** Epoch ms awal hari lokal untuk nomor hari `n`. */
const awalHari = (n: number, offsetMenit: number) => n * HARI_MS + offsetMenit * 60000;

/** Senin = 0 … Minggu = 6. Tanggal 1 Jan 1970 adalah hari Kamis. */
export const hariDalamMinggu = (t: number, offsetMenit: number) => (nomorHari(t, offsetMenit) + 3) % 7;

export function awalPeriode(jenis: JenisPeriode, t: number, offsetMenit: number): number {
  const n = nomorHari(t, offsetMenit);
  if (jenis === 'hari') return awalHari(n, offsetMenit);
  if (jenis === 'minggu') return awalHari(n - hariDalamMinggu(t, offsetMenit), offsetMenit);
  const lokal = new Date(t - offsetMenit * 60000);
  return Date.UTC(lokal.getUTCFullYear(), lokal.getUTCMonth(), 1) + offsetMenit * 60000;
}

/** Awal periode sebelumnya (kemarin, Senin minggu lalu, tanggal 1 bulan lalu). */
function awalPeriodeLalu(jenis: JenisPeriode, awal: number, offsetMenit: number): number {
  if (jenis === 'hari') return awal - HARI_MS;
  if (jenis === 'minggu') return awal - 7 * HARI_MS;
  return awalPeriode('bulan', awal - HARI_MS, offsetMenit);
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Ringkasan semua jawaban (yang diisi) dalam rentang [dari, sampai). */
export function ringkasPeriode(
  jawaban: Jawaban[],
  soalById: Map<string, Soal>,
  subtopikKeTopik: Map<string, string>,
  topikIds: string[],
  dari: number,
  sampai: number,
  offsetMenit: number,
): RingkasanPeriode {
  const isi = jawaban.filter((j) => j.pilihan != null && j.waktu >= dari && j.waktu < sampai);
  const benar = isi.filter((j) => j.benar).length;
  const hari = new Set(isi.map((j) => nomorHari(j.waktu, offsetMenit)));
  const perTopik = topikIds.map((id) => {
    const milik = isi.filter((j) => subtopikKeTopik.get(soalById.get(j.soalId)?.subtopikId ?? '') === id);
    const b = milik.filter((j) => j.benar).length;
    return { id, dijawab: milik.length, akurasi: milik.length ? b / milik.length : null };
  });
  return {
    dari,
    sampai,
    dijawab: isi.length,
    benar,
    akurasi: isi.length ? benar / isi.length : null,
    menit: Math.round(isi.reduce((n, j) => n + j.durasiDetik, 0) / 60),
    hariAktif: hari.size,
    detikPerSoal: median(isi.map((j) => j.durasiDetik).filter((d) => d > 0)),
    perTopik,
  };
}

const persen = (x: number) => `${Math.round(x * 100)}%`;

/** Soal dijawab & benar per hari dalam rentang [dari, sampai). */
export function aktivitasHarian(jawaban: Jawaban[], dari: number, sampai: number, offsetMenit: number): HariAktivitas[] {
  const n0 = nomorHari(dari, offsetMenit);
  const n1 = nomorHari(sampai - 1, offsetMenit);
  const hasil: HariAktivitas[] = [];
  for (let n = n0; n <= n1; n++) hasil.push({ tanggal: awalHari(n, offsetMenit), dijawab: 0, benar: 0 });
  for (const j of jawaban) {
    if (j.pilihan == null || j.waktu < dari || j.waktu >= sampai) continue;
    const h = hasil[nomorHari(j.waktu, offsetMenit) - n0];
    if (!h) continue;
    h.dijawab++;
    if (j.benar) h.benar++;
  }
  return hasil;
}

/** Insight hari ini / minggu ini / bulan ini, dibandingkan dengan periode sebelumnya. */
export function buatInsight(
  jenis: JenisPeriode,
  jawaban: Jawaban[],
  soalById: Map<string, Soal>,
  subtopikKeTopik: Map<string, string>,
  topik: { id: string; nama: string }[],
  sekarang: number,
  offsetMenit: number,
): Insight {
  const ids = topik.map((t) => t.id);
  const awal = awalPeriode(jenis, sekarang, offsetMenit);
  const awalLalu = awalPeriodeLalu(jenis, awal, offsetMenit);
  const ini = ringkasPeriode(jawaban, soalById, subtopikKeTopik, ids, awal, sekarang + 1, offsetMenit);
  const lalu = ringkasPeriode(jawaban, soalById, subtopikKeTopik, ids, awalLalu, awal, offsetMenit);
  const awalBerikut = jenis === 'hari' ? awal + HARI_MS : jenis === 'minggu' ? awal + 7 * HARI_MS : awalPeriode('bulan', awal + 32 * HARI_MS, offsetMenit);
  const hariPeriode = Math.round((awalBerikut - awal) / HARI_MS);
  const target = Math.ceil((TARGET_MINGGUAN / 7) * hariPeriode);
  const kata = { hari: ['hari ini', 'kemarin'], minggu: ['minggu ini', 'minggu lalu'], bulan: ['bulan ini', 'bulan lalu'] }[jenis];
  const pesan: PesanInsight[] = [];
  const perHari = jenis === 'hari' ? [] : aktivitasHarian(jawaban, awal, awalBerikut, offsetMenit);

  // Target yang wajar sampai hari ini (bukan target penuh periode), supaya awal minggu tidak langsung "tertinggal".
  const hariBerjalan = Math.min(hariPeriode, nomorHari(sekarang, offsetMenit) - nomorHari(awal, offsetMenit) + 1);
  const targetSejauhIni = Math.ceil((target * hariBerjalan) / hariPeriode);

  let kesimpulan: PesanInsight;
  if (ini.dijawab === 0) {
    kesimpulan = { nada: 'info', teks: `Belum ada soal ${kata[0]}. Mulai dengan 10 soal latihan adaptif.`, aksi: { label: 'Mulai latihan', ke: '/latihan?adaptif=1' } };
  } else if (ini.dijawab >= target) {
    kesimpulan = { nada: 'baik', teks: `Target ${kata[0]} tercapai: ${ini.dijawab} dari ${target} soal.` };
  } else if (ini.dijawab >= targetSejauhIni) {
    kesimpulan = { nada: 'baik', teks: `Sesuai jadwal: ${ini.dijawab} soal, target ${kata[0]} ${target} soal (kurang ${target - ini.dijawab}).` };
  } else {
    kesimpulan = {
      nada: 'perhatian',
      teks: `Tertinggal ${targetSejauhIni - ini.dijawab} soal dari jadwal. Target ${kata[0]} ${target} soal, baru ${ini.dijawab}.`,
      aksi: { label: 'Latihan 10 soal', ke: '/latihan?adaptif=1' },
    };
  }

  if (ini.dijawab > 0) {
    if (ini.akurasi != null) {
      const d = lalu.akurasi != null && lalu.dijawab >= 5 ? Math.round((ini.akurasi - lalu.akurasi) * 100) : 0;
      const banding = d ? ` (${d > 0 ? 'naik' : 'turun'} ${Math.abs(d)} poin dari ${kata[1]})` : '';
      pesan.push(
        ini.akurasi >= TARGET_AKURASI
          ? { nada: 'baik', teks: `Akurasi ${persen(ini.akurasi)}, sudah di atas target 80%${banding}.` }
          : { nada: 'perhatian', teks: `Akurasi ${persen(ini.akurasi)}, masih di bawah target 80%${banding}. Baca pembahasan setiap soal yang salah.` },
      );
    }
    const lemah = ini.perTopik.filter((p) => p.dijawab >= 3 && p.akurasi != null).sort((a, b) => a.akurasi! - b.akurasi!)[0];
    if (lemah && lemah.akurasi! < TARGET_AKURASI) {
      pesan.push({
        nada: 'perhatian',
        teks: `Topik terlemah: ${topik.find((t) => t.id === lemah.id)?.nama} (${persen(lemah.akurasi!)}). Ulangi materinya sebelum menambah latihan.`,
        aksi: { label: 'Buka materi', ke: `/materi/${lemah.id}` },
      });
    }
    if (ini.detikPerSoal != null) {
      const dtk = Math.round(ini.detikPerSoal);
      pesan.push(
        ini.detikPerSoal <= DETIK_PER_SOAL_OSNK
          ? { nada: 'baik', teks: `Tempo ${dtk} detik per soal, sudah cukup cepat untuk OSN-K (maks. ${DETIK_PER_SOAL_OSNK} detik).` }
          : { nada: 'perhatian', teks: `Tempo ${dtk} detik per soal, lebih lambat dari tempo OSN-K (${DETIK_PER_SOAL_OSNK} detik). Ulangi soal yang sudah dikuasai supaya lebih cepat.` },
      );
    }
    if (jenis !== 'hari') pesan.push({ nada: ini.hariAktif >= Math.min(5, hariBerjalan) * (hariPeriode / 7) ? 'baik' : 'info', teks: `Belajar ${ini.hariAktif} dari ${hariBerjalan} hari ${kata[0]}.` });
  }
  return { jenis, ini, lalu, target, kesimpulan, pesan, perHari };
}

// ===== Jadwal mingguan =====

const TARGET_FASE: Record<FaseBelajar, number> = { fondasi: 60, pendalaman: 70, simulasi: 80, pemantapan: 30 };

function tugasHarian(fase: FaseBelajar, fokus: string[], nama: (id: string) => string): string[][] {
  const a = nama(fokus[0] ?? 'md');
  const b = fokus[1] ? nama(fokus[1]) : a;
  switch (fase) {
    case 'fondasi':
      return [
        [`Baca kartu materi ${a}`, '10 soal latihan topik ini (mudah)'],
        [`10 soal latihan ${a}`, 'Tulis 1 jebakan yang ditemukan'],
        [`10 soal latihan ${a} (sedang)`, 'Kerjakan ulasan jatuh tempo'],
        [`Baca PDF modul pendukung ${a}`, '10 soal latihan'],
        ['10 soal campuran dari topik minggu lalu', 'Kerjakan ulasan jatuh tempo'],
        [`10 soal ${a} (sedang/sulit)`, 'Cek akurasi minggu ini di halaman Rencana'],
        ['Istirahat atau ringan: ulasan jatuh tempo saja', 'Ekspor cadangan progres'],
      ];
    case 'pendalaman':
      return [
        [`Ulang kartu materi ${a}`, `12 soal ${a}`],
        [`12 soal ${b}`, 'Kerjakan ulasan jatuh tempo'],
        [`12 soal adaptif (fokus ${a})`],
        [`Baca ulang pembahasan soal salah ${b}`, '12 soal campuran'],
        [`12 soal ${a} (sulit)`, 'Kerjakan ulasan jatuh tempo'],
        ['10 soal campuran dengan timer 225 detik/soal'],
        ['Istirahat atau ringan: ulasan', 'Ekspor cadangan progres'],
      ];
    case 'simulasi':
      return [
        ['Bahas ulang semua soal salah simulasi kemarin', `8 soal ${a}`],
        [`10 soal ${a}`, 'Kerjakan ulasan jatuh tempo'],
        [`10 soal ${b}`],
        ['10 soal telusur kode (C++ / Pascal)', 'Kerjakan ulasan jatuh tempo'],
        ['10 soal adaptif'],
        ['Simulasi format OSN-K: 40 soal, 150 menit'],
        ['Catat pola kesalahan simulasi', 'Ekspor cadangan progres'],
      ];
    case 'pemantapan':
      return [
        ['Ulang kartu materi yang ditandai lemah', '5 soal ringan'],
        ['Ulasan jatuh tempo', '5 soal ringan'],
        ['Baca ulang catatan jebakan'],
        ['5 soal telusur kode C++', 'Ulasan'],
        ['Siapkan kartu peserta, alat tulis, perangkat & koneksi'],
        ['Istirahat cukup'],
        ['Istirahat, tidur cukup'],
      ];
  }
}

/**
 * Jadwal per minggu dari minggu ini sampai minggu OSN-K.
 * Fase: fondasi (satu topik per minggu sesuai urutan belajar, lewati topik yang sudah ≥ 80%),
 * pendalaman (dua topik terlemah), simulasi (8 minggu terakhir, simulasi tiap Sabtu),
 * pemantapan (minggu terakhir).
 */
export function buatJadwal(
  tanggalOsn: number,
  sekarang: number,
  offsetMenit: number,
  topik: { id: string; nama: string }[],
  akurasiTopik: { id: string; dijawab: number; akurasi: number | null }[],
): MingguRencana[] {
  const senin = awalPeriode('minggu', sekarang, offsetMenit);
  const seninOsn = awalPeriode('minggu', tanggalOsn, offsetMenit);
  const jumlah = Math.max(1, Math.round((seninOsn - senin) / (7 * HARI_MS)) + 1);
  const nama = (id: string) => topik.find((t) => t.id === id)?.nama ?? id;
  const ak = new Map(akurasiTopik.map((a) => [a.id, a]));
  const tuntas = (id: string) => {
    const a = ak.get(id);
    return !!a && a.dijawab >= 20 && (a.akurasi ?? 0) >= TARGET_AKURASI;
  };
  const antreFondasi = topik.map((t) => t.id).filter((id) => !tuntas(id));
  // Topik terlemah: yang belum pernah dicoba dianggap paling lemah, lalu urut akurasi.
  const terlemah = [...topik.map((t) => t.id)].sort((x, y) => (ak.get(x)?.akurasi ?? -1) - (ak.get(y)?.akurasi ?? -1));

  const mingguSimulasi = Math.min(8, Math.max(0, jumlah - 1));
  const hasil: MingguRencana[] = [];
  for (let i = 0; i < jumlah; i++) {
    const sisa = jumlah - i; // 1 = minggu OSN-K
    let fase: FaseBelajar;
    let fokus: string[];
    if (sisa === 1) {
      fase = 'pemantapan';
      fokus = terlemah.slice(0, 2);
    } else if (sisa - 1 <= mingguSimulasi) {
      fase = 'simulasi';
      fokus = [terlemah[(i * 2) % terlemah.length], terlemah[(i * 2 + 1) % terlemah.length]];
    } else if (i < antreFondasi.length) {
      fase = 'fondasi';
      fokus = [antreFondasi[i]];
    } else {
      fase = 'pendalaman';
      const k = (i - antreFondasi.length) * 2;
      fokus = [terlemah[k % terlemah.length], terlemah[(k + 1) % terlemah.length]];
    }
    const mulai = senin + i * 7 * HARI_MS;
    const tugas = tugasHarian(fase, fokus, nama);
    const hari: HariRencana[] = NAMA_HARI.map((h, d) => ({ hari: h, tanggal: mulai + d * HARI_MS, tugas: tugas[d] }));
    hasil.push({ ke: i + 1, mulai, fase, fokus, targetSoal: TARGET_FASE[fase], hari });
  }
  return hasil;
}

// ===== Evaluasi efektivitas =====

const batas = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

/**
 * Seberapa efektif cara belajar 28 hari terakhir. Setiap indikator diberi skor 0–100,
 * lalu dirata-rata (indikator tanpa data tidak ikut dihitung).
 */
export function evaluasiEfektivitas(
  jawaban: Jawaban[],
  sesi: Sesi[],
  soalById: Map<string, Soal>,
  subtopikKeTopik: Map<string, string>,
  topik: { id: string; nama: string }[],
  sekarang: number,
  offsetMenit: number,
): Evaluasi {
  const ids = topik.map((t) => t.id);
  const akhir = awalHari(nomorHari(sekarang, offsetMenit) + 1, offsetMenit);
  const r28 = ringkasPeriode(jawaban, soalById, subtopikKeTopik, ids, akhir - 28 * HARI_MS, akhir, offsetMenit);
  const baru = ringkasPeriode(jawaban, soalById, subtopikKeTopik, ids, akhir - 14 * HARI_MS, akhir, offsetMenit);
  const lama = ringkasPeriode(jawaban, soalById, subtopikKeTopik, ids, akhir - 28 * HARI_MS, akhir - 14 * HARI_MS, offsetMenit);

  const ind: IndikatorEvaluasi[] = [];
  const perMinggu = r28.dijawab / 4;
  ind.push({
    id: 'konsistensi', nama: 'Konsistensi', nilai: `${r28.hariAktif} hari aktif dari 28`,
    skor: batas((r28.hariAktif / 20) * 100),
    catatan: 'Target: minimal 5 hari belajar per minggu (20 dari 28 hari).',
  });
  ind.push({
    id: 'volume', nama: 'Volume latihan', nilai: `${Math.round(perMinggu)} soal/minggu`,
    skor: batas((perMinggu / TARGET_MINGGUAN) * 100),
    catatan: `Target: ${TARGET_MINGGUAN} soal per minggu.`,
  });
  ind.push({
    id: 'akurasi', nama: 'Akurasi', nilai: r28.akurasi == null ? '–' : persen(r28.akurasi),
    skor: r28.akurasi == null ? null : batas((r28.akurasi / TARGET_AKURASI) * 100),
    catatan: 'Target: 80% di setiap topik.',
  });
  const delta = baru.akurasi != null && lama.akurasi != null && baru.dijawab >= 10 && lama.dijawab >= 10 ? baru.akurasi - lama.akurasi : null;
  ind.push({
    id: 'kemajuan', nama: 'Kemajuan', nilai: delta == null ? '–' : `${delta >= 0 ? '+' : ''}${Math.round(delta * 100)} poin`,
    skor: delta == null ? null : batas(50 + delta * 250),
    catatan: 'Akurasi 14 hari terakhir dibanding 14 hari sebelumnya (butuh ≥ 10 soal di tiap periode).',
  });
  const idUlasan = new Set(sesi.filter((s) => s.mode === 'ulasan' && s.id != null).map((s) => s.id as number));
  const jwbUlasan = jawaban.filter((j) => idUlasan.has(j.sesiId) && j.pilihan != null && j.waktu >= akhir - 28 * HARI_MS);
  const retensi = jwbUlasan.length ? jwbUlasan.filter((j) => j.benar).length / jwbUlasan.length : null;
  ind.push({
    id: 'retensi', nama: 'Retensi ulasan', nilai: retensi == null ? '–' : `${persen(retensi)} dari ${jwbUlasan.length} soal`,
    skor: retensi == null ? null : batas((retensi / TARGET_AKURASI) * 100),
    catatan: 'Soal yang dulu salah, apakah sekarang sudah benar? Ini ukuran apakah pembahasan benar-benar dipahami.',
  });
  ind.push({
    id: 'kecepatan', nama: 'Kecepatan', nilai: r28.detikPerSoal == null ? '–' : `${Math.round(r28.detikPerSoal)} detik/soal`,
    skor: r28.detikPerSoal == null ? null : batas((DETIK_PER_SOAL_OSNK / r28.detikPerSoal) * 100),
    catatan: `Tempo OSN-K ≈ ${DETIK_PER_SOAL_OSNK} detik per soal (40 soal, 150 menit).`,
  });

  const ada = ind.filter((i) => i.skor != null);
  const skor = r28.dijawab === 0 || !ada.length ? null : Math.round(ada.reduce((n, i) => n + i.skor!, 0) / ada.length);
  const label =
    skor == null ? 'Belum ada data' : skor >= 80 ? 'Sangat efektif' : skor >= 60 ? 'Efektif' : skor >= 40 ? 'Cukup, perlu penyesuaian' : 'Belum efektif';

  const SARAN: Record<string, string> = {
    konsistensi: 'Belajar sedikit tapi rutin: 10 soal per hari lebih baik dari 60 soal sekaligus di akhir pekan.',
    volume: 'Tambah porsi latihan: pakai Latihan adaptif 10 soal setiap hari.',
    akurasi: 'Kurangi kecepatan, perbanyak pemahaman: baca kartu materi topik terlemah sebelum latihan, dan baca pembahasan setiap soal salah.',
    kemajuan: 'Akurasi menurun atau stagnan: ulangi topik terlemah dari kartu materi, jangan langsung pindah ke topik baru.',
    retensi: 'Soal yang pernah salah masih sering salah lagi: tulis ulang langkah pembahasannya dengan kata-kata sendiri sebelum menutup soal.',
    kecepatan: 'Latih tempo: kerjakan sesi latihan dengan target 3–4 menit per soal, dan lewati soal yang terlalu lama lalu kembali di akhir.',
  };
  const saran = skor == null
    ? ['Kerjakan minimal 10 soal untuk mendapat evaluasi pertama.']
    : ind.filter((i) => i.skor != null && i.skor < 70).sort((a, b) => a.skor! - b.skor!).slice(0, 3).map((i) => SARAN[i.id]);
  if (skor != null && saran.length === 0) saran.push('Semua indikator baik. Pertahankan, dan tambah simulasi format OSN-K tiap minggu.');
  return { skor, label, indikator: ind, saran };
}

// ===== Rekap per minggu (untuk cadangan terstruktur) =====

function tanggalIso(t: number, offsetMenit: number) {
  return new Date(t - offsetMenit * 60000).toISOString().slice(0, 10);
}

export function rekapMingguan(jawaban: Jawaban[], offsetMenit: number): RekapMinggu[] {
  const peta = new Map<number, Jawaban[]>();
  for (const j of jawaban) {
    if (j.pilihan == null) continue;
    const m = awalPeriode('minggu', j.waktu, offsetMenit);
    peta.set(m, [...(peta.get(m) ?? []), j]);
  }
  return [...peta.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([m, js]) => {
      const benar = js.filter((j) => j.benar).length;
      return {
        mingguMulai: tanggalIso(m, offsetMenit),
        dijawab: js.length,
        benar,
        akurasi: js.length ? benar / js.length : null,
        hariAktif: new Set(js.map((j) => nomorHari(j.waktu, offsetMenit))).size,
        menit: Math.round(js.reduce((n, j) => n + j.durasiDetik, 0) / 60),
      };
    });
}

export { tanggalIso };

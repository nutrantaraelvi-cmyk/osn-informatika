import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ambilTanggalOsn, simpanTanggalOsn } from '../db';
import { soalById, subtopikKeTopik, topik } from '../content';
import { akurasiPerSubtopik, akurasiPerTopik } from '../lib/statistik';
import { awalPeriode, buatInsight, buatJadwal, evaluasiEfektivitas } from '../lib/insight';
import { useProgres } from '../components/useProgres';
import type { FaseBelajar, HariAktivitas, JenisPeriode, NadaPesan, PesanInsight, RingkasanPeriode } from '../types';

const NAMA_PERIODE: Record<JenisPeriode, [string, string]> = {
  hari: ['Hari ini', 'kemarin'],
  minggu: ['Minggu ini', 'minggu lalu'],
  bulan: ['Bulan ini', 'bulan lalu'],
};

const WARNA_FASE: Record<FaseBelajar, string> = {
  fondasi: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  pendalaman: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300',
  simulasi: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  pemantapan: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
};

const namaTopik = new Map(topik.map((t) => [t.id, t.nama]));
const persen = (a: number | null) => (a == null ? '–' : `${Math.round(a * 100)}%`);
const tglPendek = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

export default function Rencana() {
  const { jawaban, sesi } = useProgres();
  const osn = useLiveQuery(() => ambilTanggalOsn(), []);
  const [periode, setPeriode] = useState<JenisPeriode>('minggu');
  const [lihatSemua, setLihatSemua] = useState(false);

  const sekarang = Date.now();
  const offset = new Date().getTimezoneOffset();
  const tanggalOsn = osn ? new Date(`${osn.tanggal}T00:00`).getTime() : sekarang;
  const sisaHari = Math.ceil((tanggalOsn - awalPeriode('hari', sekarang, offset)) / 864e5);

  const insight = buatInsight(periode, jawaban, soalById, subtopikKeTopik, topik, sekarang, offset);
  const evaluasi = evaluasiEfektivitas(jawaban, sesi, soalById, subtopikKeTopik, topik, sekarang, offset);
  const akurasiTopik = akurasiPerTopik(topik, akurasiPerSubtopik(topik, soalById, jawaban, 30));
  const jadwal = osn ? buatJadwal(tanggalOsn, sekarang, offset, topik, akurasiTopik) : [];
  const mingguIni = jadwal[0];
  const hariIni = awalPeriode('hari', sekarang, offset);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Rencana</h1>
      {/* Hitung mundur */}
      <section className="kartu space-y-3">
        <h2 className="judul">Menuju OSN-K</h2>
        {osn && (
          <>
            <p className="text-3xl font-bold">
              {sisaHari > 0 ? `${sisaHari} hari lagi` : sisaHari === 0 ? 'Hari ini' : 'Sudah lewat'}
            </p>
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Tanggal OSN-K
              <input
                type="date"
                className="input w-auto"
                value={osn.tanggal}
                onChange={(e) => e.target.value && simpanTanggalOsn(e.target.value)}
              />
              {osn.perkiraan && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-300">perkiraan</span>}
            </label>
            {osn.perkiraan && (
              <p className="text-xs text-slate-500">
                Jadwal OSN-K 2027 belum diumumkan. OSN-K 2025 dan 2026 digelar pertengahan Juni (2026: 18–19 Juni), jadi dipakai perkiraan ini. Ganti setelah jadwal resmi keluar.
              </p>
            )}
          </>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Format ujian OSN-K Informatika</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
            <li>30–50 soal dalam ±150 menit (2026: 40 soal, 150 menit ≈ 3¾ menit per soal).</li>
            <li>Bagian A: Abstraksi Berpikir Komputasional (mirip Bebras).</li>
            <li>Bagian B: Pemecahan Masalah Komputasional (studi kasus, beberapa soal per kasus, boleh coret-coret di kertas).</li>
            <li>Bagian C: Pemahaman Algoritma dalam bahasa <strong>C++</strong> (beberapa soal per potongan kode).</li>
            <li>Bentuk soal: pilihan ganda, isian singkat, benar/salah. Tidak ada esai atau menulis program.</li>
            <li>Aturan skor (benar/salah/kosong) tidak dicantumkan di silabus; atur sendiri di Pengaturan.</li>
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Sumber:{' '}
            <a className="text-indigo-600 underline dark:text-indigo-400" href="https://osn.toki.id/silabus/kota" target="_blank" rel="noreferrer">
              osn.toki.id/silabus/kota
            </a>
          </p>
        </details>
        <Link className="tombol inline-block" to="/simulasi?format=osnk">Simulasi format OSN-K (40 soal, 150 menit)</Link>
      </section>

      {/* Insight */}
      <section className="kartu space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="judul">Insight</h2>
          <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="tablist">
            {(['hari', 'minggu', 'bulan'] as const).map((p) => (
              <button
                key={p}
                role="tab"
                aria-selected={periode === p}
                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${periode === p ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                onClick={() => setPeriode(p)}
              >
                {NAMA_PERIODE[p][0]}
              </button>
            ))}
          </div>
        </div>
        <Kesimpulan p={insight.kesimpulan} />
        <BilahTargetSoal dijawab={insight.ini.dijawab} target={insight.target} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Angka label="Soal dijawab" nilai={`${insight.ini.dijawab}`} ubah={banding(insight.ini.dijawab, insight.lalu.dijawab, 'soal', true)} lalu={NAMA_PERIODE[periode][1]} />
          <Angka
            label="Akurasi"
            nilai={persen(insight.ini.akurasi)}
            ubah={insight.ini.akurasi != null && insight.lalu.akurasi != null ? banding(Math.round(insight.ini.akurasi * 100), Math.round(insight.lalu.akurasi * 100), 'poin', true) : null}
            lalu={NAMA_PERIODE[periode][1]}
          />
          <Angka label="Waktu belajar" nilai={`${insight.ini.menit} mnt`} ubah={banding(insight.ini.menit, insight.lalu.menit, 'mnt', true)} lalu={NAMA_PERIODE[periode][1]} />
          <Angka
            label="Waktu per soal"
            nilai={insight.ini.detikPerSoal == null ? '–' : `${Math.round(insight.ini.detikPerSoal)} dtk`}
            ubah={insight.ini.detikPerSoal != null && insight.lalu.detikPerSoal != null ? banding(Math.round(insight.ini.detikPerSoal), Math.round(insight.lalu.detikPerSoal), 'dtk', false) : null}
            lalu={NAMA_PERIODE[periode][1]}
            catatan="target ≤ 225 dtk"
          />
        </div>
        {insight.perHari.length > 0 && <GrafikHarian key={periode} hari={insight.perHari} hariIni={hariIni} jenis={periode} />}
        <TopikPeriode r={insight.ini} />
        {insight.pesan.length > 0 && (
          <ul className="space-y-2">
            {insight.pesan.map((p) => <BarisPesan key={p.teks} p={p} />)}
          </ul>
        )}
      </section>

      {/* Evaluasi efektivitas */}
      <section className="kartu space-y-4">
        <h2 className="judul">Seberapa efektif caramu belajar? <span className="font-normal text-slate-500">(28 hari terakhir)</span></h2>
        <div className="flex items-center gap-4">
          <CincinSkor skor={evaluasi.skor} />
          <div>
            <p className="text-lg font-semibold">{evaluasi.label}</p>
            <p className="text-xs text-slate-500">Skor 0–100 dari 6 indikator di bawah. 70 ke atas = baik.</p>
          </div>
        </div>
        {evaluasi.saran.length > 0 && (
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-slate-800">
            <p className="font-semibold">{evaluasi.skor == null ? 'Untuk memulai' : 'Yang paling perlu diperbaiki'}</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
              {evaluasi.saran.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </div>
        )}
        <ul className="grid gap-2 sm:grid-cols-2">
          {evaluasi.indikator.map((i) => {
            const st = statusSkor(i.skor);
            return (
              <li key={i.id} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{i.nama}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${st.gaya}`}>{st.simbol} {st.label}</span>
                </div>
                <p className="mt-0.5 tabular-nums">{i.nilai}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${st.bilah}`} style={{ width: `${i.skor ?? 0}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{i.catatan}</p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Jadwal mingguan */}
      {mingguIni && (
        <section className="kartu space-y-3">
          <h2 className="judul">Jadwal minggu ini</h2>
          <InfoMinggu m={mingguIni} />
          <ol className="space-y-2">
            {mingguIni.hari.map((h) => {
              const ini = h.tanggal === hariIni;
              const lewat = h.tanggal < hariIni;
              return (
                <li
                  key={h.tanggal}
                  className={`rounded-xl border p-3 text-sm ${ini ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-slate-200 dark:border-slate-800'} ${lewat ? 'opacity-60' : ''}`}
                >
                  <p className="font-semibold">
                    {h.hari}, {tglPendek(h.tanggal)} {ini && <span className="text-indigo-600 dark:text-indigo-400">· hari ini</span>}
                  </p>
                  <ul className="mt-1 list-disc pl-5">
                    {h.tugas.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {jadwal.length > 1 && (
        <section className="kartu space-y-3">
          <h2 className="judul">Minggu-minggu berikutnya</h2>
          <ol className="space-y-2">
            {(lihatSemua ? jadwal.slice(1) : jadwal.slice(1, 9)).map((m) => (
              <li key={m.ke} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-800">
                <p className="font-semibold">Minggu ke-{m.ke} · mulai {tglPendek(m.mulai)}</p>
                <InfoMinggu m={m} />
              </li>
            ))}
          </ol>
          {jadwal.length > 9 && (
            <button className="tombol-2" onClick={() => setLihatSemua((v) => !v)}>
              {lihatSemua ? 'Ringkas' : `Tampilkan semua (${jadwal.length - 1} minggu)`}
            </button>
          )}
          <p className="text-xs text-slate-500">
            Jadwal disusun ulang otomatis dari akurasimu: topik yang sudah tuntas (≥ 20 soal, ≥ 80%) dilewati, topik terlemah diberi minggu pendalaman, dan 8 minggu terakhir dipakai untuk simulasi.
          </p>
        </section>
      )}
    </div>
  );
}

function InfoMinggu({ m }: { m: { fase: FaseBelajar; fokus: string[]; targetSoal: number } }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${WARNA_FASE[m.fase]}`}>{m.fase}</span>
      {m.fokus.length > 0 && <span>Fokus: {m.fokus.map((id) => namaTopik.get(id) ?? id).join(', ')}</span>}
      <span className="text-slate-500">· target {m.targetSoal} soal</span>
    </p>
  );
}

const GAYA_NADA: Record<NadaPesan, { kotak: string; ikon: string; simbol: string }> = {
  baik: { kotak: 'border-emerald-300 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30', ikon: 'bg-emerald-600 text-white', simbol: '✓' },
  perhatian: { kotak: 'border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30', ikon: 'bg-amber-500 text-white', simbol: '!' },
  info: { kotak: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50', ikon: 'bg-slate-500 text-white', simbol: 'i' },
};

function Kesimpulan({ p }: { p: PesanInsight }) {
  const g = GAYA_NADA[p.nada];
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border p-4 ${g.kotak}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${g.ikon}`} aria-hidden="true">{g.simbol}</span>
      <p className="min-w-48 flex-1 font-semibold">{p.teks}</p>
      {p.aksi && <Link className="tombol" to={p.aksi.ke}>{p.aksi.label}</Link>}
    </div>
  );
}

function BarisPesan({ p }: { p: PesanInsight }) {
  const g = GAYA_NADA[p.nada];
  return (
    <li className="flex items-start gap-3 text-sm">
      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${g.ikon}`} aria-label={p.nada}>{g.simbol}</span>
      <span className="min-w-0 flex-1">
        {p.teks}
        {p.aksi && <> <Link className="font-medium text-indigo-600 underline dark:text-indigo-400" to={p.aksi.ke}>{p.aksi.label}</Link></>}
      </span>
    </li>
  );
}

function BilahTargetSoal({ dijawab, target }: { dijawab: number; target: number }) {
  const persenIsi = Math.min(100, (dijawab / target) * 100);
  return (
    <div>
      <div className="flex justify-between text-xs tabular-nums text-slate-500">
        <span>Progres target soal</span>
        <span><strong className="text-slate-900 dark:text-white">{dijawab}</strong> / {target}</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="img" aria-label={`${dijawab} dari ${target} soal`}>
        <div className={`h-full rounded-full ${dijawab >= target ? 'bg-emerald-500' : 'bg-indigo-600 dark:bg-indigo-400'}`} style={{ width: `${persenIsi}%` }} />
      </div>
    </div>
  );
}

type Ubah = { teks: string; baik: boolean | null };

/** Perubahan dibanding periode lalu. `naikBaik` = apakah angka naik itu kabar baik. */
function banding(ini: number, lalu: number, satuan: string, naikBaik: boolean): Ubah | null {
  const d = ini - lalu;
  if (d === 0) return { teks: 'sama', baik: null };
  return { teks: `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} ${satuan}`, baik: d > 0 === naikBaik };
}

function Angka({ label, nilai, ubah, lalu, catatan }: { label: string; nilai: string; ubah: Ubah | null; lalu: string; catatan?: string }) {
  const warna = ubah?.baik == null ? 'text-slate-500' : ubah.baik ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400';
  return (
    <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-bold tabular-nums">{nilai}</p>
      <p className="text-xs tabular-nums">
        {ubah ? <span className={`font-semibold ${warna}`}>{ubah.teks}</span> : <span className="text-slate-500">–</span>}
        <span className="text-slate-500"> vs {lalu}</span>
      </p>
      {catatan && <p className="text-xs text-slate-500">{catatan}</p>}
    </div>
  );
}

/** Batang soal per hari (satu seri). Ketuk/arahkan ke batang untuk rinciannya. */
function GrafikHarian({ hari, hariIni, jenis }: { hari: HariAktivitas[]; hariIni: number; jenis: JenisPeriode }) {
  const awal = hari.find((h) => h.tanggal === hariIni) ?? hari[hari.length - 1];
  const [pilih, setPilih] = useState<number>(awal.tanggal);
  const targetHarian = Math.ceil(60 / 7);
  const maks = Math.max(targetHarian, ...hari.map((h) => h.dijawab));
  const h = hari.find((x) => x.tanggal === pilih) ?? awal;
  const tgl = (t: number, opsi: Intl.DateTimeFormatOptions) => new Date(t).toLocaleDateString('id-ID', opsi);
  return (
    <figure className="space-y-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">Soal per hari</span>
        <span className="tabular-nums text-slate-600 dark:text-slate-300" aria-live="polite">
          {tgl(h.tanggal, { weekday: 'long', day: 'numeric', month: 'short' })}: <strong>{h.dijawab} soal</strong>
          {h.dijawab > 0 && `, ${h.benar} benar (${Math.round((h.benar / h.dijawab) * 100)}%)`}
        </span>
      </figcaption>
      <div className="relative h-28">
        <span
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-400 dark:border-slate-500"
          style={{ bottom: `${(targetHarian / maks) * 100}%` }}
        >
          <span className="absolute -top-4 right-0 text-[10px] text-slate-500">target {targetHarian}/hari</span>
        </span>
        <div className="flex h-full items-end gap-[2px]">
          {hari.map((x) => {
            const akanDatang = x.tanggal > hariIni;
            return (
              <button
                key={x.tanggal}
                type="button"
                onClick={() => setPilih(x.tanggal)}
                onMouseEnter={() => setPilih(x.tanggal)}
                aria-label={`${tgl(x.tanggal, { weekday: 'long', day: 'numeric', month: 'long' })}: ${x.dijawab} soal, ${x.benar} benar`}
                className="group flex h-full flex-1 items-end"
              >
                <span
                  className={`block w-full rounded-t-[4px] ${akanDatang ? '' : x.tanggal === pilih ? 'bg-indigo-700 dark:bg-indigo-300' : 'bg-indigo-500 group-hover:bg-indigo-600 dark:bg-indigo-400'}`}
                  style={{ height: x.dijawab ? `${Math.max(4, (x.dijawab / maks) * 100)}%` : '2px', background: x.dijawab ? undefined : 'var(--color-slate-300)' }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex justify-between text-[10px] tabular-nums text-slate-500" aria-hidden="true">
        {jenis === 'minggu'
          ? hari.map((x) => <span key={x.tanggal} className={`flex-1 text-center ${x.tanggal === hariIni ? 'font-bold text-slate-900 dark:text-white' : ''}`}>{tgl(x.tanggal, { weekday: 'short' })}</span>)
          : [hari[0], hari[Math.floor(hari.length / 2)], hari[hari.length - 1]].map((x) => <span key={x.tanggal}>{tgl(x.tanggal, { day: 'numeric', month: 'short' })}</span>)}
      </div>
    </figure>
  );
}

function TopikPeriode({ r }: { r: RingkasanPeriode }) {
  const ada = r.perTopik.filter((t) => t.dijawab > 0);
  if (ada.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Akurasi per topik <span className="font-normal text-slate-500">(garis = target 80%)</span></p>
      <ul className="space-y-2">
        {ada.map((t) => {
          const p = Math.round((t.akurasi ?? 0) * 100);
          const warna = p < 60 ? 'bg-rose-500' : p < 80 ? 'bg-amber-500' : 'bg-emerald-500';
          return (
            <li key={t.id} className="text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate">{namaTopik.get(t.id) ?? t.id}</span>
                <span className="shrink-0 tabular-nums text-slate-500">{p}% · {t.dijawab} soal</span>
              </div>
              <div className="relative mt-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800">
                <div className={`h-full rounded-full ${warna}`} style={{ width: `${p}%` }} />
                <span className="absolute -inset-y-1 left-[80%] w-px bg-slate-500" />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function statusSkor(skor: number | null) {
  if (skor == null) return { label: 'Belum ada data', simbol: '–', gaya: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', bilah: '' };
  if (skor >= 70) return { label: 'Baik', simbol: '✓', gaya: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300', bilah: 'bg-emerald-500' };
  if (skor >= 40) return { label: 'Cukup', simbol: '!', gaya: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300', bilah: 'bg-amber-500' };
  return { label: 'Perlu perbaikan', simbol: '✗', gaya: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300', bilah: 'bg-rose-500' };
}

function CincinSkor({ skor }: { skor: number | null }) {
  const r = 26;
  const k = 2 * Math.PI * r;
  const st = statusSkor(skor);
  const warna = skor == null ? '' : skor >= 70 ? 'stroke-emerald-500' : skor >= 40 ? 'stroke-amber-500' : 'stroke-rose-500';
  return (
    <svg viewBox="0 0 64 64" className="h-20 w-20 shrink-0" role="img" aria-label={`Skor ${skor ?? 'belum ada'}: ${st.label}`}>
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-slate-200 dark:stroke-slate-800" />
      {skor != null && (
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className={warna}
          strokeDasharray={`${(skor / 100) * k} ${k}`} transform="rotate(-90 32 32)" />
      )}
      <text x="32" y="37" textAnchor="middle" className="fill-current text-[16px] font-bold">{skor ?? '–'}</text>
    </svg>
  );
}

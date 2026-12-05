import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ambilTanggalOsn, simpanTanggalOsn } from '../db';
import { soalById, subtopikKeTopik, topik } from '../content';
import { akurasiPerSubtopik, akurasiPerTopik } from '../lib/statistik';
import { awalPeriode, buatInsight, buatJadwal, evaluasiEfektivitas } from '../lib/insight';
import { useProgres } from '../components/useProgres';
import type { FaseBelajar, JenisPeriode, RingkasanPeriode } from '../types';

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
      {/* Hitung mundur */}
      <section className="kartu space-y-3">
        <h2 className="judul">⏳ Menuju OSN-K</h2>
        {osn && (
          <>
            <p className="text-3xl font-bold">
              {sisaHari > 0 ? `${sisaHari} hari lagi` : sisaHari === 0 ? 'Hari ini! Semangat 💪' : 'Sudah lewat'}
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
        <Link className="tombol inline-block" to="/simulasi?format=osnk">⏱️ Simulasi format OSN-K (40 soal, 150 menit)</Link>
      </section>

      {/* Insight */}
      <section className="kartu space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="judul">💡 Insight</h2>
          <div className="flex gap-1" role="tablist">
            {(['hari', 'minggu', 'bulan'] as const).map((p) => (
              <button key={p} role="tab" aria-selected={periode === p} className={periode === p ? 'tombol' : 'tombol-2'} onClick={() => setPeriode(p)}>
                {NAMA_PERIODE[p][0]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Angka label="Soal dijawab" nilai={`${insight.ini.dijawab} / ${insight.target}`} lalu={`${insight.lalu.dijawab} ${NAMA_PERIODE[periode][1]}`} />
          <Angka label="Akurasi" nilai={persen(insight.ini.akurasi)} lalu={`${persen(insight.lalu.akurasi)} ${NAMA_PERIODE[periode][1]}`} />
          <Angka label="Waktu belajar" nilai={`${insight.ini.menit} menit`} lalu={`${insight.lalu.menit} menit ${NAMA_PERIODE[periode][1]}`} />
          <Angka
            label="Waktu per soal"
            nilai={insight.ini.detikPerSoal == null ? '–' : `${Math.round(insight.ini.detikPerSoal)} detik`}
            lalu="target OSN-K ≤ 225 detik"
          />
        </div>
        <TopikPeriode r={insight.ini} />
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {insight.pesan.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </section>

      {/* Evaluasi efektivitas */}
      <section className="kartu space-y-3">
        <h2 className="judul">📈 Evaluasi efektivitas belajar (28 hari terakhir)</h2>
        <div className="flex items-center gap-4">
          <p className="text-4xl font-bold">{evaluasi.skor ?? '–'}</p>
          <div>
            <p className="font-semibold">{evaluasi.label}</p>
            <p className="text-xs text-slate-500">Skor 0–100: rata-rata indikator yang sudah punya data.</p>
          </div>
        </div>
        <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
          {evaluasi.indikator.map((i) => (
            <li key={i.id} className="py-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{i.nama}</span>
                <span className="text-right">{i.nilai} · <strong>{i.skor ?? '–'}</strong></span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${i.skor == null ? '' : i.skor >= 70 ? 'bg-emerald-500' : i.skor >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: `${i.skor ?? 0}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">{i.catatan}</p>
            </li>
          ))}
        </ul>
        {evaluasi.saran.length > 0 && (
          <div>
            <p className="font-medium">Saran perbaikan</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {evaluasi.saran.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
        )}
      </section>

      {/* Jadwal mingguan */}
      {mingguIni && (
        <section className="kartu space-y-3">
          <h2 className="judul">📅 Jadwal minggu ini</h2>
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
          <h2 className="judul">🗓️ Minggu-minggu berikutnya</h2>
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

function Angka({ label, nilai, lalu }: { label: string; nilai: string; lalu: string }) {
  return (
    <div className="rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-lg font-bold">{nilai}</p>
      <p className="text-xs text-slate-500">{lalu}</p>
    </div>
  );
}

function TopikPeriode({ r }: { r: RingkasanPeriode }) {
  const ada = r.perTopik.filter((t) => t.dijawab > 0);
  if (ada.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2 text-xs">
      {ada.map((t) => (
        <li key={t.id} className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">
          {namaTopik.get(t.id) ?? t.id}: {t.dijawab} soal, {persen(t.akurasi)}
        </li>
      ))}
    </ul>
  );
}

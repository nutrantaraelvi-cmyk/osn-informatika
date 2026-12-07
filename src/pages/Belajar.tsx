import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ambilRingkasan, db, mulaiSesi, selesaikanSesi, simpanJawaban, simpanRingkasan, tandaiDibaca } from '../db';
import { linkDrive, materi, namaSubtopik, soal as semuaSoal, soalById, subtopikKeTopik, sumberById, topik } from '../content';
import { Teks } from '../components/Teks';
import { KodeTab } from '../components/KodeTab';
import { CekCepat } from '../components/CekCepat';
import { KartuSoal } from '../components/KartuSoal';
import { TabelKebenaran } from '../components/TabelKebenaran';
import { LencanaTahap } from '../components/LencanaTahap';
import { usePenguasaan } from '../components/usePenguasaan';
import { batasLulus, pilihSoalCek, siapLatihan } from '../lib/penguasaan';
import { bunyi, konfeti } from '../efek';
import type { Opsi, Soal } from '../types';

const LANGKAH = ['Pahami', 'Contoh', 'Jelaskan ulang', 'Cek pemahaman'] as const;

/** Pertanyaan pemandu ringkasan (teknik Feynman: kalau bisa menjelaskan dengan sederhana, berarti paham). */
const PANDUAN_RINGKASAN = [
  'Apa ide/rumus utamanya, dengan kata-katamu sendiri?',
  'Kapan rumus atau cara ini dipakai? Ciri soalnya seperti apa?',
  'Satu jebakan yang harus diwaspadai.',
];

/**
 * /belajar/:subtopikId — belajar satu subtopik sebelum latihan:
 * 1. Pahami kartu materi  2. Contoh soal terbimbing  3. Ringkasan dengan kata sendiri
 * 4. Cek pemahaman (3 soal, lulus ≥ 2/3) → siap latihan.
 */
export default function Belajar() {
  const { subtopikId = '' } = useParams();
  const nama = namaSubtopik.get(subtopikId);
  const topikId = subtopikKeTopik.get(subtopikId);
  const t = topik.find((x) => x.id === topikId);
  const kartu = materi.filter((m) => m.subtopikId === subtopikId);
  const soalSub = semuaSoal.filter((q) => q.subtopikId === subtopikId);
  const contoh = kartu.map((m) => m.contohSoalId && soalById.get(m.contohSoalId)).find((s): s is Soal => !!s);
  const { peta } = usePenguasaan();
  const p = peta.get(subtopikId);
  const [langkah, setLangkah] = useState(0);
  const atas = useRef<HTMLDivElement>(null);

  useEffect(() => { setLangkah(0); }, [subtopikId]);
  // Kurung kurawal penting: scrollIntoView di Chrome baru mengembalikan Promise, dan effect tidak boleh mengembalikan selain fungsi.
  useEffect(() => { atas.current?.scrollIntoView({ block: 'start' }); }, [langkah]);

  if (!nama || !t) return <p>Subtopik tidak ditemukan.</p>;

  // Subtopik berikutnya di urutan belajar (untuk tombol "lanjut").
  const semuaSub = topik.flatMap((x) => x.subtopik.map((s) => s.id));
  const berikut = semuaSub.slice(semuaSub.indexOf(subtopikId) + 1).find((id) => materi.some((m) => m.subtopikId === id));
  const adaCek = soalSub.some((q) => q.id !== contoh?.id);
  const pindah = (n: number) => setLangkah(Math.max(0, Math.min(LANGKAH.length - 1, n)));

  return (
    <div ref={atas} className="scroll-mt-24 space-y-5">
      <Link to={`/materi/${t.id}`} className="text-sm text-indigo-600 dark:text-indigo-400">← {t.nama}</Link>
      <header className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">{nama}</h1>
        {p && <LencanaTahap tahap={p.tahap} />}
      </header>

      {/* Penunjuk langkah */}
      <ol className="grid grid-cols-4 gap-1.5" aria-label="Langkah belajar">
        {LANGKAH.map((l, i) => (
          <li key={l}>
            <button
              type="button"
              onClick={() => pindah(i)}
              aria-current={i === langkah ? 'step' : undefined}
              className="w-full text-left"
            >
              <span className={`block h-1.5 rounded-full ${i <= langkah ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-200 dark:bg-slate-800'}`} />
              <span className={`mt-1.5 block text-xs ${i === langkah ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                {i + 1}. {l}
              </span>
            </button>
          </li>
        ))}
      </ol>

      {langkah === 0 && (
        <section className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Baca pelan-pelan. Untuk setiap rumus, tanyakan: <strong>dari mana asalnya</strong> dan <strong>kapan dipakai</strong>. Tulis contoh kecil di kertas.
          </p>
          {kartu.length === 0 && <p className="kartu text-sm text-slate-500">Kartu materi belum ditulis. Baca dari PDF sumber di halaman Materi.</p>}
          {kartu.map((m) => {
            const sb = sumberById.get(m.sumberId);
            return (
              <article key={m.id} className="kartu space-y-3">
                <h2 className="judul">{m.judul}</h2>
                <Teks isi={m.isi} className="text-base" />
                {m.kode && <KodeTab kode={m.kode} />}
                <CekCepat daftar={m.cekCepat} />
                {sb && (
                  <a className="text-xs text-indigo-600 dark:text-indigo-400" href={linkDrive(sb.driveFileId)} target="_blank" rel="noreferrer">
                    Baca lebih lengkap: {sb.file}
                  </a>
                )}
              </article>
            );
          })}
          {subtopikId === 'md-logika' && <TabelKebenaran />}
          <div className="flex justify-end">
            <button
              className="tombol"
              onClick={async () => {
                await tandaiDibaca(kartu.map((m) => m.id));
                pindah(contoh ? 1 : 2);
              }}
            >
              Sudah kubaca, lanjut {contoh ? 'ke contoh' : 'menjelaskan ulang'}
            </button>
          </div>
        </section>
      )}

      {langkah === 1 && (
        <ContohTerbimbing contoh={contoh} onLanjut={() => pindah(2)} onKembali={() => pindah(0)} />
      )}

      {langkah === 2 && (
        <Ringkasan subtopikId={subtopikId} adaCek={adaCek} onLanjut={() => pindah(3)} onKembali={() => pindah(contoh ? 1 : 0)} />
      )}

      {langkah === 3 && (
        adaCek ? (
          <CekPemahaman key={subtopikId} subtopikId={subtopikId} soalSub={soalSub} contohId={contoh?.id} berikut={berikut} onUlangMateri={() => pindah(0)} />
        ) : (
          <section className="kartu space-y-3">
            <h2 className="judul">Belum ada soal untuk subtopik ini</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Subtopik ini dianggap <strong>paham</strong> setelah semua kartu dibaca dan ringkasanmu ditulis.
              {p && siapLatihan(p.tahap) ? ' Keduanya sudah selesai.' : ' Lengkapi ringkasan di langkah 3.'}
            </p>
            {berikut && <Link className="tombol" to={`/belajar/${berikut}`}>Lanjut: {namaSubtopik.get(berikut)}</Link>}
          </section>
        )
      )}
    </div>
  );
}

function ContohTerbimbing({ contoh, onLanjut, onKembali }: { contoh?: Soal; onLanjut: () => void; onKembali: () => void }) {
  const [pilihan, setPilihan] = useState<Opsi | null>(null);
  const [petunjuk, setPetunjuk] = useState(false);
  const [buka, setBuka] = useState(false);
  if (!contoh) return null;
  const terbuka = buka || pilihan != null;
  return (
    <section className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
        <li>Baca soal dan tebak dulu rumus mana dari kartu yang cocok.</li>
        <li>Buntu? Buka petunjuk (tidak ada pengurangan apa pun di sini).</li>
        <li>Pilih jawaban, lalu cocokkan langkahmu dengan pembahasan.</li>
      </ol>
      <KartuSoal
        soal={contoh}
        nomor={1}
        pilihan={pilihan}
        onPilih={setPilihan}
        tampilkanJawaban={terbuka}
        petunjukTerbuka={petunjuk}
        onPetunjuk={() => setPetunjuk(true)}
        labelPetunjuk="Lihat petunjuk"
        ingatMateri={false}
      />
      <div className="flex flex-wrap gap-2">
        <button className="tombol-2" onClick={onKembali}>Baca materi lagi</button>
        {!terbuka && <button className="tombol-2" onClick={() => setBuka(true)}>Tunjukkan pembahasan</button>}
        <button className="tombol ml-auto" disabled={!terbuka} onClick={onLanjut}>Lanjut</button>
      </div>
    </section>
  );
}

function Ringkasan({ subtopikId, adaCek, onLanjut, onKembali }: { subtopikId: string; adaCek: boolean; onLanjut: () => void; onKembali: () => void }) {
  const [isi, setIsi] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  useEffect(() => {
    let aktif = true;
    void ambilRingkasan(subtopikId).then((c) => aktif && setIsi(c?.isi ?? ''));
    return () => { aktif = false; };
  }, [subtopikId]);
  // Simpan otomatis 0,6 detik setelah berhenti mengetik.
  useEffect(() => {
    if (isi == null) return;
    const t = setTimeout(() => void simpanRingkasan(subtopikId, isi).then(() => setStatus(isi.trim() ? 'Tersimpan' : '')), 600);
    return () => clearTimeout(t);
  }, [isi, subtopikId]);
  if (isi == null) return <p className="text-sm text-slate-500">Memuat…</p>;
  return (
    <section className="kartu space-y-3">
      <h2 className="judul">Jelaskan ulang dengan kata-katamu</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Bayangkan menjelaskan ke teman yang belum belajar. Bagian yang sulit ditulis biasanya bagian yang belum benar-benar dipahami: kembali ke kartunya.
      </p>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
        {PANDUAN_RINGKASAN.map((x) => <li key={x}>{x}</li>)}
      </ul>
      <textarea
        className="input min-h-40 text-base"
        value={isi}
        onChange={(e) => { setIsi(e.target.value); setStatus('Menyimpan…'); }}
        placeholder="Contoh: Permutasi dipakai kalau urutan penting…"
        aria-label="Ringkasan subtopik"
      />
      <p className="text-xs text-slate-500" role="status">{status || 'Disimpan otomatis. Bisa dibaca lagi di halaman Ulasan.'}</p>
      <div className="flex flex-wrap gap-2">
        <button className="tombol-2" onClick={onKembali}>Kembali</button>
        <button className="tombol ml-auto" onClick={onLanjut}>
          {adaCek ? (isi.trim() ? 'Lanjut cek pemahaman' : 'Lewati, langsung cek pemahaman') : 'Selesai'}
        </button>
      </div>
    </section>
  );
}

function CekPemahaman({ subtopikId, soalSub, contohId, berikut, onUlangMateri }: {
  subtopikId: string;
  soalSub: Soal[];
  contohId?: string;
  berikut?: string;
  onUlangMateri: () => void;
}) {
  const [cek, setCek] = useState<{ sesiId: number; soal: Soal[] } | null>(null);
  const [idx, setIdx] = useState(0);
  const [pilihan, setPilihan] = useState<Record<string, Opsi>>({});
  const [selesai, setSelesai] = useState(false);
  const [galat, setGalat] = useState('');
  const mulaiSoal = useRef(Date.now());
  const menyimpan = useRef(false);

  async function mulai() {
    // Soal yang pernah dipakai di cek subtopik ini ditaruh paling belakang.
    const lama = await db.sesi.where('mode').equals('belajar').toArray();
    const dipakai = new Set(lama.flatMap((s) => s.soalIds));
    const dipilih = pilihSoalCek(soalSub, contohId, dipakai);
    const sesiId = await mulaiSesi('belajar', dipilih.map((s) => s.id));
    setCek({ sesiId, soal: dipilih });
    setIdx(0);
    setPilihan({});
    setSelesai(false);
    mulaiSoal.current = Date.now();
  }

  if (!cek) {
    return (
      <section className="kartu space-y-3">
        <h2 className="judul">Cek pemahaman</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {Math.min(3, soalSub.filter((q) => q.id !== contohId).length)} soal dari yang termudah, tanpa batas waktu. Lulus jika benar minimal 2 dari 3.
          Setiap soal langsung dibahas, dan soal yang salah masuk antrean Ulasan.
        </p>
        <button className="tombol" onClick={mulai}>Mulai cek</button>
      </section>
    );
  }

  const s = cek.soal[idx];
  const benar = cek.soal.filter((q) => pilihan[q.id] === q.kunci).length;
  const lulus = benar >= batasLulus(cek.soal.length);

  async function pilih(o: Opsi) {
    if (pilihan[s.id] || menyimpan.current) return;
    menyimpan.current = true;
    setGalat('');
    try {
      const ok = await simpanJawaban(cek!.sesiId, s.id, o, {
        durasiDetik: Math.round((Date.now() - mulaiSoal.current) / 1000), pakaiPetunjuk: false, ragu: false,
      });
      if (!ok) return setGalat('Jawaban belum tersimpan. Coba lagi.');
      setPilihan((p) => ({ ...p, [s.id]: o }));
      bunyi(o === s.kunci ? 'benar' : 'salah');
    } finally {
      menyimpan.current = false;
    }
  }

  async function akhiri() {
    await selesaikanSesi(cek!.sesiId);
    setSelesai(true);
    if (lulus) {
      bunyi('menang');
      konfeti(120);
    }
  }

  if (selesai) {
    return (
      <section className="kartu space-y-4" role="status">
        <p className={`text-3xl font-bold ${lulus ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
          {benar} / {cek.soal.length} benar
        </p>
        {lulus ? (
          <>
            <p><strong>Paham.</strong> Kamu siap latihan subtopik ini. Target berikutnya: akurasi 80% dari minimal 5 soal latihan untuk status <strong>Mahir</strong>.</p>
            <div className="flex flex-wrap gap-2">
              <Link className="tombol" to={`/latihan?subtopik=${subtopikId}`}>Latihan subtopik ini</Link>
              {berikut && <Link className="tombol-2" to={`/belajar/${berikut}`}>Belajar berikutnya: {namaSubtopik.get(berikut)}</Link>}
            </div>
          </>
        ) : (
          <>
            <p>Belum lulus (perlu {batasLulus(cek.soal.length)} benar). Ini wajar: baca lagi kartunya, fokus pada langkah pembahasan yang tadi terlewat, lalu cek lagi dengan soal lain.</p>
            <div className="flex flex-wrap gap-2">
              <button className="tombol" onClick={onUlangMateri}>Baca materi lagi</button>
              <button className="tombol-2" onClick={mulai}>Cek lagi dengan soal lain</button>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {galat && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{galat}</p>}
      <p className="text-sm tabular-nums text-slate-500">Soal {idx + 1} dari {cek.soal.length} · {benar} benar</p>
      <KartuSoal
        key={s.id}
        soal={s}
        nomor={idx + 1}
        pilihan={pilihan[s.id] ?? null}
        onPilih={pilih}
        tampilkanJawaban={!!pilihan[s.id]}
      />
      <div className="flex justify-end">
        {idx < cek.soal.length - 1 ? (
          <button className="tombol" disabled={!pilihan[s.id]} onClick={() => { setIdx(idx + 1); mulaiSoal.current = Date.now(); }}>Soal berikutnya</button>
        ) : (
          <button className="tombol" disabled={!pilihan[s.id]} onClick={akhiri}>Lihat hasil cek</button>
        )}
      </div>
    </section>
  );
}

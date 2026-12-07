import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DAFTAR_OPSI, type Jawaban, type Opsi, type Soal } from '../types';
import { selesaikanSesi, simpanJawaban } from '../db';
import { XP_BENAR, XP_USAHA } from '../lib/gamifikasi';
import { sisaDetikSesi } from '../lib/waktuSesi';
import { bunyi, konfeti } from '../efek';
import { KartuSoal } from './KartuSoal';
import { Ikon } from './Ikon';

interface Props {
  sesiId: number;
  soal: Soal[];
  /** "langsung": pembahasan muncul setelah menjawab. "ujian": pembahasan di halaman Hasil. */
  gaya: 'langsung' | 'ujian';
  berakhirPada?: number;
  jawabanAwal?: Jawaban[];
}

export function Pengerjaan({ sesiId, soal, gaya, berakhirPada, jawabanAwal = [] }: Props) {
  const nav = useNavigate();
  const [pilihan, setPilihan] = useState<Record<string, Opsi | null>>(() =>
    Object.fromEntries(jawabanAwal.map((j) => [j.soalId, j.pilihan])),
  );
  const [idx, setIdx] = useState(() => {
    const belum = soal.findIndex((q) => pilihan[q.id] == null);
    return belum < 0 ? soal.length - 1 : belum;
  });
  const [terkunci, setTerkunci] = useState<Record<string, boolean>>({});
  const [ragu, setRagu] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(jawabanAwal.map((j) => [j.soalId, j.ragu])),
  );
  const [petunjuk, setPetunjuk] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(jawabanAwal.map((j) => [j.soalId, j.pakaiPetunjuk])),
  );
  const [sisa, setSisa] = useState(() => berakhirPada == null ? 0 : sisaDetikSesi(berakhirPada, Date.now()));
  const [galat, setGalat] = useState('');
  const sedangMenyimpan = useRef(false);
  const sedangMenutup = useRef(false);
  const [combo, setCombo] = useState(0);
  const [xpSesi, setXpSesi] = useState(0);
  const [melayang, setMelayang] = useState<{ kunci: number; teks: string; benar: boolean } | null>(null);
  const mulaiSoal = useRef(Date.now());
  const kartu = useRef<HTMLDivElement>(null);
  const s = soal[idx];
  const langsung = gaya === 'langsung';

  const selesai = useCallback(async () => {
    if (sedangMenutup.current) return;
    sedangMenutup.current = true;
    setGalat('');
    try {
      await selesaikanSesi(sesiId);
      nav(`/hasil/${sesiId}`, { replace: !langsung });
    } catch {
      sedangMenutup.current = false;
      setGalat('Sesi belum berhasil ditutup. Pilih Akhiri sesi untuk mencoba lagi.');
    }
  }, [langsung, nav, sesiId]);

  useEffect(() => {
    mulaiSoal.current = Date.now();
  }, [idx]);

  // Hitung dari batas tetap agar timer tetap akurat saat tab dijeda atau dipulihkan.
  useEffect(() => {
    if (berakhirPada == null) return;
    const perbarui = () => setSisa(sisaDetikSesi(berakhirPada, Date.now()));
    const t = setInterval(perbarui, 250);
    document.addEventListener('visibilitychange', perbarui);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', perbarui);
    };
  }, [berakhirPada]);
  useEffect(() => {
    if (berakhirPada != null && sisa === 0) void selesai();
  }, [berakhirPada, selesai, sisa]);

  function rayakan(benar: boolean) {
    const xp = benar ? (petunjuk[s.id] ? Math.round(XP_BENAR[s.tingkat] / 2) : XP_BENAR[s.tingkat]) : XP_USAHA;
    setXpSesi((x) => x + xp);
    const comboBaru = benar ? combo + 1 : 0;
    setCombo(comboBaru);
    setMelayang({ kunci: Date.now(), teks: `+${xp} XP`, benar });
    if (!benar) return bunyi('salah');
    const r = kartu.current?.getBoundingClientRect();
    const asal = r ? { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 260) } : undefined;
    if (comboBaru >= 3 && comboBaru % 3 === 0) {
      bunyi('combo');
      konfeti(90, asal);
    } else {
      bunyi('benar');
      konfeti(28, asal);
    }
  }

  async function pilih(o: Opsi) {
    if (sedangMenutup.current || sedangMenyimpan.current || (langsung && terkunci[s.id])) return;
    sedangMenyimpan.current = true;
    setGalat('');
    try {
      const tersimpan = await simpanJawaban(sesiId, s.id, o, {
        durasiDetik: Math.round((Date.now() - mulaiSoal.current) / 1000),
        pakaiPetunjuk: !!petunjuk[s.id],
        ragu: !!ragu[s.id],
      });
      if (!tersimpan) {
        if (berakhirPada != null && Date.now() >= berakhirPada) void selesai();
        else setGalat('Sesi ini tidak dapat menerima jawaban. Buka kembali sesi untuk memeriksa statusnya.');
        return;
      }
      setPilihan((p) => ({ ...p, [s.id]: o }));
      if (langsung) {
        setTerkunci((t) => ({ ...t, [s.id]: true }));
        rayakan(o === s.kunci);
      } else bunyi('klik');
    } catch {
      setGalat('Jawaban belum tersimpan. Pilih opsi sekali lagi.');
    } finally {
      sedangMenyimpan.current = false;
    }
  }

  // Pintasan keyboard: 1–5 atau A–E memilih, ← → pindah soal.
  const pilihRef = useRef(pilih);
  pilihRef.current = pilih;
  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const k = e.key.toUpperCase();
      const i = '12345'.indexOf(k);
      const o = i >= 0 ? DAFTAR_OPSI[i] : DAFTAR_OPSI.find((x) => x === k);
      if (o) void pilihRef.current(o);
      else if (e.key === 'ArrowRight') setIdx((x) => Math.min(x + 1, soal.length - 1));
      else if (e.key === 'ArrowLeft') setIdx((x) => Math.max(x - 1, 0));
    }
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [soal.length]);

  const menit = Math.floor(sisa / 60);
  const detik = String(Math.max(sisa % 60, 0)).padStart(2, '0');
  const terjawab = soal.filter((q) => pilihan[q.id]).length;
  const persen = Math.round((terjawab / soal.length) * 100);

  return (
    <div className="space-y-4">
      {galat && <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">{galat}</p>}
      {/* Bilah progres + combo */}
      <div className="flex items-center gap-3 text-sm">
        <span className="tabular-nums text-slate-500"><strong className="text-slate-900 dark:text-white">{terjawab}</strong> / {soal.length} dijawab</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-indigo-600 transition-all duration-500 dark:bg-indigo-400" style={{ width: `${persen}%` }} />
        </div>
        {langsung && combo >= 2 && (
          <span key={combo} className="anim-pop flex items-center gap-1 font-semibold tabular-nums text-orange-600 dark:text-orange-400">
            <Ikon nama="api" className="h-4 w-4" />
            {combo} beruntun
          </span>
        )}
        {langsung && <span className="font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">{xpSesi} XP</span>}
      </div>

      {/* minmax(0,1fr): kolom tidak ikut melebar oleh baris kode panjang; yang digulir hanya blok kode. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-4">
          <div ref={kartu} key={s.id} className="anim-muncul relative">
            {melayang && (
              <span
                key={melayang.kunci}
                className={`melayang-xp z-10 text-xl font-extrabold tabular-nums ${melayang.benar ? 'text-emerald-600' : 'text-slate-400'}`}
              >
                {melayang.teks}
              </span>
            )}
            <KartuSoal
              soal={s}
              nomor={idx + 1}
              pilihan={pilihan[s.id] ?? null}
              onPilih={pilih}
              tampilkanJawaban={langsung && !!terkunci[s.id]}
              petunjukTerbuka={!!petunjuk[s.id]}
              onPetunjuk={() => setPetunjuk((p) => ({ ...p, [s.id]: true }))}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="tombol-2 px-3" aria-label="Soal sebelumnya" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
              <Ikon nama="panahKiri" className="h-4 w-4" />
            </button>
            <button
              className={`tombol-2 ${ragu[s.id] ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200' : ''}`}
              aria-pressed={!!ragu[s.id]}
              onClick={() => setRagu((r) => ({ ...r, [s.id]: !r[s.id] }))}
            >
              <Ikon nama="ragu" className="h-4 w-4" />
              {ragu[s.id] ? 'Ditandai ragu' : 'Tandai ragu'}
            </button>
            {idx < soal.length - 1 ? (
              <button className="tombol ml-auto" onClick={() => setIdx(idx + 1)}>
                Berikutnya
                <Ikon nama="panahKanan" className="h-4 w-4" />
              </button>
            ) : (
              <button className="tombol ml-auto" onClick={selesai}>
                <Ikon nama="bendera" className="h-4 w-4" />
                Selesai dan lihat hasil
              </button>
            )}
          </div>
          <p className="hidden text-xs text-slate-400 sm:block">
            Pintasan: <kbd>1</kbd>–<kbd>5</kbd> atau <kbd>A</kbd>–<kbd>E</kbd> untuk menjawab, <kbd>←</kbd> <kbd>→</kbd> untuk pindah soal.
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-10 lg:self-start">
          {berakhirPada != null ? (
            <div
              role="timer"
              className={`rounded-xl border px-4 py-3 ${sisa < 300 ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300' : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}
            >
              <p className="text-xs text-slate-500">Sisa waktu</p>
              <p className="text-3xl font-bold tabular-nums tracking-tight">{menit}:{detik}</p>
            </div>
          ) : null}
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
            {soal.map((q, i) => {
              const p = pilihan[q.id];
              const warna = ragu[q.id]
                ? 'border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-100'
                : p && langsung && terkunci[q.id]
                  ? p === q.kunci
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-rose-600 bg-rose-600 text-white'
                  : p
                    ? 'bulatan-isi'
                    : '';
              return (
                <button
                  key={q.id}
                  onClick={() => setIdx(i)}
                  aria-label={`Soal ${i + 1}`}
                  aria-current={i === idx ? 'step' : undefined}
                  className={`bulatan aspect-square w-full text-xs font-semibold ${warna} ${i === idx ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-slate-50 dark:ring-offset-slate-950' : ''}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <button className="tombol-2 w-full" onClick={selesai}>
            Akhiri sesi
          </button>
        </aside>
      </div>
    </div>
  );
}

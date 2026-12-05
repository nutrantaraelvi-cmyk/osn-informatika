import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DAFTAR_OPSI, type Opsi, type Soal } from '../types';
import { selesaikanSesi, simpanJawaban } from '../db';
import { XP_BENAR, XP_USAHA } from '../lib/gamifikasi';
import { bunyi, konfeti } from '../efek';
import { KartuSoal } from './KartuSoal';

interface Props {
  sesiId: number;
  soal: Soal[];
  /** "langsung": pembahasan muncul setelah menjawab. "ujian": pembahasan di halaman Hasil. */
  gaya: 'langsung' | 'ujian';
  batasDetik?: number;
}

export function Pengerjaan({ sesiId, soal, gaya, batasDetik }: Props) {
  const nav = useNavigate();
  const [idx, setIdx] = useState(0);
  const [pilihan, setPilihan] = useState<Record<string, Opsi | null>>({});
  const [terkunci, setTerkunci] = useState<Record<string, boolean>>({});
  const [ragu, setRagu] = useState<Record<string, boolean>>({});
  const [petunjuk, setPetunjuk] = useState<Record<string, boolean>>({});
  const [sisa, setSisa] = useState(batasDetik ?? 0);
  const [combo, setCombo] = useState(0);
  const [xpSesi, setXpSesi] = useState(0);
  const [melayang, setMelayang] = useState<{ kunci: number; teks: string; benar: boolean } | null>(null);
  const mulaiSoal = useRef(Date.now());
  const kartu = useRef<HTMLDivElement>(null);
  const s = soal[idx];
  const langsung = gaya === 'langsung';

  useEffect(() => {
    mulaiSoal.current = Date.now();
  }, [idx]);

  // Timer simulasi: selesai otomatis saat waktu habis.
  useEffect(() => {
    if (!batasDetik) return;
    const t = setInterval(() => setSisa((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [batasDetik]);
  useEffect(() => {
    if (batasDetik && sisa <= 0) void selesai();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sisa]);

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
    if (langsung && terkunci[s.id]) return;
    setPilihan((p) => ({ ...p, [s.id]: o }));
    if (langsung) {
      setTerkunci((t) => ({ ...t, [s.id]: true }));
      rayakan(o === s.kunci);
    } else bunyi('klik');
    await simpanJawaban(sesiId, s.id, o, {
      durasiDetik: Math.round((Date.now() - mulaiSoal.current) / 1000),
      pakaiPetunjuk: !!petunjuk[s.id],
      ragu: !!ragu[s.id],
    });
  }

  const sudahSelesai = useRef(false);
  async function selesai() {
    if (sudahSelesai.current) return; // cegah dobel (timer + klik)
    sudahSelesai.current = true;
    await selesaikanSesi(sesiId);
    nav(`/hasil/${sesiId}`);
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
      {/* Bilah progres + combo */}
      <div className="flex items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-amber-400 transition-all duration-500" style={{ width: `${persen}%` }} />
        </div>
        <span className="text-sm tabular-nums text-slate-500">{terjawab}/{soal.length}</span>
        {langsung && (
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            ✨ {xpSesi} XP
          </span>
        )}
      </div>
      {langsung && combo >= 2 && (
        <div key={combo} className="anim-pop text-center">
          <span className="inline-block rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-4 py-1 text-sm font-extrabold tracking-wide text-white shadow-lg shadow-orange-500/30">
            <span className="anim-api">🔥</span> COMBO ×{combo}
          </span>
        </div>
      )}

      {/* minmax(0,1fr): kolom tidak ikut melebar oleh baris kode panjang; yang digulir hanya blok kode. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="space-y-4">
          <div ref={kartu} key={s.id} className="anim-muncul relative">
            {melayang && (
              <span
                key={melayang.kunci}
                className={`melayang-xp z-10 text-2xl font-black drop-shadow ${melayang.benar ? 'text-emerald-500' : 'text-slate-400'}`}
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
          <div className="flex flex-wrap gap-2">
            <button className="tombol-2" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
              ← Sebelumnya
            </button>
            <button className="tombol-2" onClick={() => setRagu((r) => ({ ...r, [s.id]: !r[s.id] }))}>
              {ragu[s.id] ? 'Batal ragu' : '🤔 Tandai ragu'}
            </button>
            {idx < soal.length - 1 ? (
              <button className={`tombol ${langsung && terkunci[s.id] ? 'anim-denyut' : ''}`} onClick={() => setIdx(idx + 1)}>
                Berikutnya →
              </button>
            ) : (
              <button className="tombol anim-denyut" onClick={selesai}>
                🏁 Selesai & lihat hasil
              </button>
            )}
          </div>
          <p className="hidden text-xs text-slate-400 sm:block">
            Pintasan: <kbd>1</kbd>–<kbd>5</kbd> atau <kbd>A</kbd>–<kbd>E</kbd> untuk menjawab, <kbd>←</kbd> <kbd>→</kbd> untuk pindah soal.
          </p>
        </div>

        <aside className="space-y-3">
          {batasDetik ? (
            <div
              className={`rounded-xl p-3 text-center text-2xl font-semibold tabular-nums ${sisa < 300 ? 'anim-denyut bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-slate-100 dark:bg-slate-800'}`}
            >
              ⏱️ {menit}:{detik}
            </div>
          ) : null}
          <div className="grid grid-cols-5 gap-1">
            {soal.map((q, i) => {
              const p = pilihan[q.id];
              const warna = ragu[q.id]
                ? 'bg-amber-300 dark:bg-amber-700'
                : p && langsung && terkunci[q.id]
                  ? p === q.kunci
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                  : p
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-700';
              return (
                <button
                  key={q.id}
                  onClick={() => setIdx(i)}
                  className={`rounded-md py-1 text-sm transition hover:scale-110 ${warna} ${i === idx ? 'ring-2 ring-indigo-400 ring-offset-1 dark:ring-offset-slate-950' : ''}`}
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

import { useMemo, useState } from 'react';
import { buatTabel, cariPembeda, evaluasi, pecahEkuivalen, tulisEkspresi, uraiEkspresi } from '../lib/boolean';
import type { SifatEkspresi } from '../types';

const CONTOH = ['p -> q', '!(p & q) == !p | !q', 'p -> q == q -> p', '(p | q) & !r', 'a xor b xor c'];

const WARNA_SIFAT: Record<SifatEkspresi, string> = {
  tautologi: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  kontradiksi: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  kontingensi: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

/** Ketik ekspresi boolean → tabel kebenaran langsung muncul. "A ≡ B" sekaligus mengecek ekuivalensi. */
export function TabelKebenaran() {
  const [teks, setTeks] = useState('p -> q');
  const [gaya, setGaya] = useState<'angka' | 'huruf'>('angka');
  const tampil = (v: boolean) => (gaya === 'angka' ? (v ? '1' : '0') : v ? 'B' : 'S');

  const hasil = useMemo(() => {
    try {
      const e = uraiEkspresi(teks);
      const ruas = pecahEkuivalen(e);
      const pembeda = ruas ? cariPembeda(ruas[0], ruas[1]) : undefined;
      return { e, tabel: buatTabel(e), ruas, pembeda };
    } catch (galat) {
      return { galat: (galat as Error).message };
    }
  }, [teks]);

  return (
    <section className="kartu space-y-3">
      <h2 className="judul">Tabel kebenaran interaktif</h2>
      <input
        className="input font-mono text-base"
        value={teks}
        onChange={(e) => setTeks(e.target.value)}
        aria-label="Ekspresi boolean"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="mis. not (p and q) == not p or not q"
      />
      <div className="flex flex-wrap gap-1 text-xs">
        {CONTOH.map((c) => (
          <button key={c} type="button" onClick={() => setTeks(c)} className="rounded-md bg-slate-200 px-2 py-1 font-mono dark:bg-slate-800">
            {c}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Operator: <code>not ! ~ ¬</code>, <code>and & ∧</code>, <code>xor ^ ⊕</code>, <code>or | ∨</code>, <code>-&gt; →</code>, <code>&lt;-&gt; ↔</code>,{' '}
        <code>== ≡</code> (bandingkan dua ruas). Konstanta <code>1 0 T F</code>. Rumus LaTeX dari soal (<code>\land</code>, <code>\neg</code>, …) bisa ditempel langsung.
      </p>

      {'galat' in hasil ? (
        <p role="alert" className="rounded-lg bg-rose-50 p-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{hasil.galat}</p>
      ) : (
        <>
          <p className="text-sm">
            Dibaca sebagai: <span className="font-mono">{tulisEkspresi(hasil.e)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${WARNA_SIFAT[hasil.tabel.sifat]}`}>{hasil.tabel.sifat}</span>
            <span>
              benar di {hasil.tabel.jumlahBenar} dari {hasil.tabel.baris.length} baris
            </span>
            <button type="button" className="ml-auto text-xs text-indigo-600 dark:text-indigo-400" onClick={() => setGaya(gaya === 'angka' ? 'huruf' : 'angka')}>
              Tampilkan {gaya === 'angka' ? 'B/S' : '1/0'}
            </button>
          </div>
          {hasil.ruas && (
            <p className={`rounded-lg p-2 text-sm ${hasil.pembeda ? 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'}`}>
              {hasil.pembeda
                ? `Tidak ekuivalen. Contoh pembeda: ${Object.entries(hasil.pembeda).map(([v, b]) => `${v} = ${tampil(b)}`).join(', ') || '(tanpa variabel)'}.`
                : 'Ekuivalen: kedua ruas selalu bernilai sama.'}
            </p>
          )}
          <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-center font-mono text-base">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
                <tr>
                  {hasil.tabel.variabel.map((v) => <th key={v} className="px-2 py-1">{v}</th>)}
                  {hasil.ruas && (
                    <>
                      <th className="px-2 py-1 text-xs font-normal">kiri</th>
                      <th className="px-2 py-1 text-xs font-normal">kanan</th>
                    </>
                  )}
                  <th className="border-l border-slate-300 px-2 py-1 dark:border-slate-700">hasil</th>
                </tr>
              </thead>
              <tbody>
                {hasil.tabel.baris.map((b, i) => {
                  const nilai = Object.fromEntries(hasil.tabel.variabel.map((v, j) => [v, b.nilai[j]]));
                  const sisi = hasil.ruas ? hasil.ruas.map((r) => evaluasi(r, nilai)) : null;
                  return (
                    <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                      {b.nilai.map((v, j) => <td key={j} className="px-2 py-0.5 text-slate-600 dark:text-slate-400">{tampil(v)}</td>)}
                      {sisi?.map((v, j) => <td key={`s${j}`} className="px-2 py-0.5">{tampil(v)}</td>)}
                      <td className={`border-l border-slate-300 px-2 py-0.5 font-bold dark:border-slate-700 ${b.hasil ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {tampil(b.hasil)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

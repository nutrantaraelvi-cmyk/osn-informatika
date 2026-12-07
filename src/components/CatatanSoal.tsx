import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ambilCatatanUntukSoal, simpanCatatanSoal } from '../db';

export function CatatanSoal({ soalId }: { soalId: string }) {
  const id = useId();
  const [dibuka, setDibuka] = useState<boolean>();
  const [draf, setDraf] = useState<{ isi: string; status: 'menunggu' | 'tersimpan' | 'gagal' }>();
  const terakhir = useRef<{ isi: string; diproses: boolean } | null>(null);
  const pewaktu = useRef<number | undefined>(undefined);

  // Pertahankan draf sampai kueri membaca ulang setelah penyimpanan.
  const revisi = draf?.status === 'tersimpan' ? draf : undefined;
  const hasil = useLiveQuery(async () => ({ catatan: await ambilCatatanUntukSoal(soalId), revisi }), [soalId, revisi]);
  const terbuka = dibuka ?? Boolean(hasil?.catatan);
  const isi = draf && (!revisi || hasil?.revisi !== revisi) ? draf.isi : hasil?.catatan?.isi ?? '';

  const simpan = useCallback(async () => {
    window.clearTimeout(pewaktu.current);
    const perubahan = terakhir.current;
    if (!perubahan || perubahan.diproses) return;
    perubahan.diproses = true;
    try {
      await simpanCatatanSoal(soalId, perubahan.isi);
      if (terakhir.current === perubahan) setDraf({ isi: perubahan.isi, status: 'tersimpan' });
    } catch {
      perubahan.diproses = false;
      if (terakhir.current === perubahan) setDraf({ isi: perubahan.isi, status: 'gagal' });
    }
  }, [soalId]);

  useEffect(() => () => { void simpan(); }, [simpan]);

  function ubah(isiBaru: string) {
    setDibuka(true);
    terakhir.current = { isi: isiBaru, diproses: false };
    setDraf({ isi: isiBaru, status: 'menunggu' });
    window.clearTimeout(pewaktu.current);
    pewaktu.current = window.setTimeout(() => { void simpan(); }, 600);
  }

  return (
    <section>
      <button
        type="button"
        className="tombol-2 min-h-11"
        aria-expanded={terbuka}
        aria-controls={id}
        onClick={() => setDibuka(!terbuka)}
      >
        Catatan
      </button>
      <div id={id} hidden={!terbuka}>
        <textarea
          aria-label="Catatan pribadi soal"
          className="input min-h-24 resize-y text-base"
          rows={3}
          value={isi}
          disabled={!hasil}
          onChange={(e) => ubah(e.target.value)}
          onBlur={() => { void simpan(); }}
        />
        <p role="status" className="mt-1 text-xs text-slate-600 dark:text-slate-400">
          {draf?.status === 'gagal' && 'Gagal menyimpan. Keluar dari kolom catatan untuk mencoba lagi.'}
          {(draf?.status === 'tersimpan' || (!draf && hasil?.catatan)) && 'Tersimpan'}
        </p>
      </div>
    </section>
  );
}

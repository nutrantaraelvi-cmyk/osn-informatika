import { useEffect, useState } from 'react';
import { ambilAturanSkor, ambilBahasa, ambilEfek, eksporProgres, imporProgres, simpanAturanSkor, simpanBahasa, simpanEfek } from '../db';
import { EFEK_BAWAAN, SKOR_BAWAAN, type AturanSkor, type BahasaKode, type PengaturanEfek } from '../types';
import { bunyi, konfeti, setEfek } from '../efek';

export default function Pengaturan() {
  const [aturan, setAturan] = useState<AturanSkor>(SKOR_BAWAAN);
  const [pesan, setPesan] = useState('');
  const [efek, setEfekLokal] = useState<PengaturanEfek>(EFEK_BAWAAN);
  const [bahasa, setBahasa] = useState<BahasaKode>('cpp');

  useEffect(() => {
    ambilAturanSkor().then(setAturan);
    ambilEfek().then(setEfekLokal);
    ambilBahasa().then(setBahasa);
  }, []);

  async function ubahEfek(e: PengaturanEfek) {
    setEfekLokal(e);
    setEfek(e);
    await simpanEfek(e);
  }

  async function unduh() {
    const { json, namaFile } = await eksporProgres();
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile;
    a.click();
    URL.revokeObjectURL(url);
    setPesan(`Cadangan ${namaFile} diunduh.`);
  }

  async function ubahBahasa(b: BahasaKode) {
    setBahasa(b);
    await simpanBahasa(b);
  }

  async function unggah(f: File) {
    try {
      await imporProgres(await f.text());
      setPesan('Progres berhasil dipulihkan.');
    } catch (e) {
      setPesan(`Gagal: ${(e as Error).message}`);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <section className="kartu space-y-3">
        <h2 className="judul">Aturan skor</h2>
        <div className="grid grid-cols-3 gap-2">
          {(['benar', 'salah', 'kosong'] as const).map((k) => (
            <label key={k} className="text-sm">
              {k}
              <input className="input" type="number" value={aturan[k]} onChange={(e) => setAturan({ ...aturan, [k]: Number(e.target.value) })} />
            </label>
          ))}
        </div>
        <button className="tombol" onClick={() => simpanAturanSkor(aturan).then(() => setPesan('Aturan skor disimpan.'))}>Simpan</button>
        <p className="text-xs text-slate-500">
          Berlaku untuk sesi baru. Silabus resmi OSN-K tidak mencantumkan nilai benar/salah/kosong, jadi bawaan +4/−1/0 hanya latihan. Ubah jika panitia mengumumkan aturan skor.
        </p>
      </section>

      <section className="kartu space-y-3">
        <h2 className="judul">Bahasa kode utama</h2>
        <div className="flex gap-2">
          {(['cpp', 'pascal'] as const).map((b) => (
            <button key={b} className={bahasa === b ? 'tombol' : 'tombol-2'} onClick={() => ubahBahasa(b)}>
              {b === 'cpp' ? 'C++' : 'Pascal'}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          Tab yang dibuka pertama kali pada contoh kode di Materi. OSN-K sekarang memakai C++ pada bagian Pemahaman Algoritma; paket 2018 memakai Pascal.
        </p>
      </section>

      <section className="kartu space-y-3">
        <h2 className="judul">Efek seru</h2>
        <Sakelar label="🔊 Suara saat menjawab" nyala={efek.suara} onUbah={(v) => ubahEfek({ ...efek, suara: v })} />
        <Sakelar label="🎉 Konfeti & perayaan" nyala={efek.animasi} onUbah={(v) => ubahEfek({ ...efek, animasi: v })} />
        <button className="tombol-2" onClick={() => { bunyi('combo'); konfeti(100); }}>Coba efeknya</button>
        <p className="text-xs text-slate-500">Matikan suara saat belajar di tempat umum. Animasi otomatis berkurang jika perangkat diatur "kurangi gerakan".</p>
      </section>

      <section className="kartu space-y-3">
        <h2 className="judul">Cadangan progres</h2>
        <p className="text-sm text-slate-500">
          Progres tersimpan di browser ini saja. Unduh cadangan tiap minggu (Dasbor akan mengingatkan). File cadangan berisi bagian <code>ringkasan</code> (akurasi per topik, rekap per minggu, skor evaluasi) yang bisa dibaca langsung, dan bagian <code>data</code> untuk dipulihkan. Cadangan format lama tetap bisa dipulihkan.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="tombol" onClick={unduh}>Unduh cadangan</button>
          <label className="tombol-2 cursor-pointer">
            Pulihkan dari file
            <input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && unggah(e.target.files[0])} />
          </label>
        </div>
      </section>
      {pesan && <p className="text-sm">{pesan}</p>}
    </div>
  );
}

function Sakelar({ label, nyala, onUbah }: { label: string; nyala: boolean; onUbah: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={nyala} onClick={() => onUbah(!nyala)} className="flex w-full items-center justify-between text-sm">
      <span>{label}</span>
      <span className={`relative h-6 w-11 rounded-full transition ${nyala ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${nyala ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

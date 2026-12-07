import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ambilAturanSkor, ambilBahasa, ambilEfek, ambilPengaturanSinkron, eksporProgres, imporProgres,
  simpanAturanSkor, simpanBahasa, simpanEfek, simpanPengaturanSinkron, sinkronkan,
} from '../db';
import { EFEK_BAWAAN, SKOR_BAWAAN, type AturanSkor, type BahasaKode, type PengaturanEfek, type PengaturanSinkron } from '../types';
import { bunyi, konfeti, setEfek } from '../efek';
import { buatKodeSinkron, kodeSah, normalisasiUrl } from '../lib/sinkron';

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
      <h1 className="text-2xl font-bold">Pengaturan</h1>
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
        <Sakelar label="Suara saat menjawab" nyala={efek.suara} onUbah={(v) => ubahEfek({ ...efek, suara: v })} />
        <Sakelar label="Konfeti dan perayaan" nyala={efek.animasi} onUbah={(v) => ubahEfek({ ...efek, animasi: v })} />
        <button className="tombol-2" onClick={() => { bunyi('combo'); konfeti(100); }}>Coba efeknya</button>
        <p className="text-xs text-slate-500">Matikan suara saat belajar di tempat umum. Animasi otomatis berkurang jika perangkat diatur "kurangi gerakan".</p>
      </section>

      <section className="kartu space-y-3">
        <Sinkronisasi />
      </section>

      <section className="kartu space-y-3">
        <h2 className="judul">Cadangan progres</h2>
        <p className="text-sm text-slate-500">
          Progres tersimpan di browser ini. Unduh cadangan tiap minggu (Dasbor akan mengingatkan). File cadangan berisi bagian <code>ringkasan</code> (akurasi per topik, rekap per minggu, skor evaluasi) yang bisa dibaca langsung, dan bagian <code>data</code> untuk dipulihkan. Cadangan format lama tetap bisa dipulihkan.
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

const SINKRON_KOSONG: PengaturanSinkron = { url: '', kunciAnon: '', kode: '' };

function urlProyekSah(teks: string): URL | undefined {
  try {
    const url = new URL(normalisasiUrl(teks));
    if (url.protocol === 'https:' && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password) {
      return url;
    }
  } catch {
    // URL yang tidak bisa dibaca diperlakukan seperti URL proyek yang tidak sah.
  }
}

function Sinkronisasi() {
  const tersimpan = useLiveQuery(async () => (await ambilPengaturanSinkron()) ?? null, []);
  const [draf, setDraf] = useState<PengaturanSinkron>();
  const [sibuk, setSibuk] = useState<'simpan' | 'sinkron'>();
  const [pesan, setPesan] = useState('');
  const isian = draf ?? tersimpan ?? SINKRON_KOSONG;
  const terakhir = tersimpan?.terakhir;

  async function simpan() {
    const kode = isian.kode.trim();
    const kunciAnon = isian.kunciAnon.trim();
    const alamat = urlProyekSah(isian.url);
    if (!alamat) {
      setPesan('Masukkan URL HTTPS proyek Supabase, tanpa jalur tambahan.');
      return;
    }
    if (!kunciAnon) {
      setPesan('Masukkan anon key proyek Supabase.');
      return;
    }
    if (!kodeSah(kode)) {
      setPesan('Kode sinkron minimal 20 karakter dan hanya boleh berisi huruf kecil, angka, atau tanda hubung.');
      return;
    }

    const url = alamat.origin;
    setSibuk('simpan');
    try {
      const lama = await ambilPengaturanSinkron();
      const terakhir = lama?.url === url && lama.kunciAnon === kunciAnon && lama.kode === kode ? lama.terakhir : undefined;
      await simpanPengaturanSinkron({ url, kunciAnon, kode, terakhir });
      setDraf(undefined);
      setPesan('Pengaturan sinkron disimpan.');
    } catch (galat) {
      setPesan(`Gagal menyimpan pengaturan. ${(galat as Error).message}`);
    } finally {
      setSibuk(undefined);
    }
  }

  async function salinKode() {
    try {
      await navigator.clipboard.writeText(isian.kode.trim());
      setPesan('Kode sinkron disalin.');
    } catch {
      setPesan('Kode gagal disalin. Pilih dan salin langsung dari kolom kode.');
    }
  }

  async function mulaiSinkron() {
    setSibuk('sinkron');
    setPesan('Sedang menyinkronkan progres…');
    try {
      const { sesi, jawaban } = await sinkronkan();
      setPesan(`Sinkronisasi selesai. ${sesi} sesi dan ${jawaban} jawaban tersinkron.`);
    } catch (galat) {
      setPesan(`Sinkronisasi gagal. ${(galat as Error).message}`);
    } finally {
      setSibuk(undefined);
    }
  }

  return (
    <>
      <h2 className="judul">Sinkronisasi laptop ↔ HP</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Pakai kode sinkron yang sama di semua perangkat. Siapa pun yang tahu kode ini bisa membaca progresmu.
        Di perangkat kedua, masukkan URL, anon key, dan kode yang sama, lalu simpan dan sinkronkan.
      </p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void simpan(); }}>
        <fieldset disabled={sibuk !== undefined || tersimpan === undefined} className="min-w-0 space-y-3">
          <label className="block text-sm">
            URL proyek Supabase
            <input className="input" type="url" value={isian.url} onChange={(e) => setDraf({ ...isian, url: e.target.value })} />
          </label>
          <label className="block text-sm">
            Anon key
            <input className="input" type="password" autoComplete="off" value={isian.kunciAnon} onChange={(e) => setDraf({ ...isian, kunciAnon: e.target.value })} />
          </label>
          <label className="block text-sm">
            Kode sinkron
            <input className="input" autoComplete="off" autoCapitalize="none" spellCheck={false}
              value={isian.kode} onChange={(e) => setDraf({ ...isian, kode: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="tombol-2" onClick={() => setDraf({ ...isian, kode: buatKodeSinkron(crypto.getRandomValues(new Uint8Array(16))) })}>
              Buat kode baru
            </button>
            <button type="button" className="tombol-2" disabled={!isian.kode.trim()} onClick={salinKode}>Salin kode</button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="tombol">Simpan</button>
            <button type="button" className="tombol-2" disabled={!!draf || !tersimpan?.url || !tersimpan.kunciAnon || !tersimpan.kode} onClick={mulaiSinkron}>
              Sinkronkan sekarang
            </button>
          </div>
        </fieldset>
      </form>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {terakhir ? `Terakhir disinkronkan ${new Date(terakhir).toLocaleString('id-ID')}.` : 'Belum pernah disinkronkan.'}
      </p>
      <p role="status" className="break-words text-sm empty:hidden">{pesan}</p>
    </>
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

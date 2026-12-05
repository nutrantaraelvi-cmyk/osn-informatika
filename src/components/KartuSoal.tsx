import { DAFTAR_OPSI, type Opsi, type Soal } from '../types';
import { namaSubtopik, sumberById } from '../content';
import { Teks } from './Teks';
import { BlokKode } from './BlokKode';
import { CatatanSoal } from './CatatanSoal';

interface Props {
  soal: Soal;
  nomor: number;
  pilihan: Opsi | null;
  onPilih: (o: Opsi) => void;
  tampilkanJawaban: boolean; // true = umpan balik langsung / tinjauan
  petunjukTerbuka?: boolean;
  onPetunjuk?: () => void;
  tenang?: boolean; // true = tanpa animasi opsi (halaman Hasil yang menampilkan banyak kartu)
}

export function KartuSoal({ soal, nomor, pilihan, onPilih, tampilkanJawaban, petunjukTerbuka, onPetunjuk, tenang }: Props) {
  const sumber = sumberById.get(soal.sumberId);
  return (
    <article className="space-y-4 rounded-2xl shadow-sm border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <header className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-700 dark:text-slate-300">Soal {nomor}</span>
        <span>· {namaSubtopik.get(soal.subtopikId)}</span>
        <span>· {soal.tingkat}</span>
        {sumber && <span>· {sumber.judul} no. {soal.nomorAsli}</span>}
      </header>

      <Teks isi={soal.teks} className="text-base" />
      {soal.gambar && (
        <div className="flex flex-wrap justify-center gap-3">
          {soal.gambar.map((g, i) => (
            <img
              key={g}
              src={import.meta.env.BASE_URL + g}
              alt={soal.gambar!.length > 1 ? `Gambar ${String.fromCharCode(65 + i)} soal ${nomor}` : `Gambar soal ${nomor}`}
              loading="lazy"
              className="max-h-80 max-w-full rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700"
            />
          ))}
        </div>
      )}
      {soal.kode && <BlokKode kode={soal.kode} />}

      <ol className="space-y-2">
        {DAFTAR_OPSI.map((o) => {
          const dipilih = pilihan === o;
          const benar = o === soal.kunci;
          let gaya = 'border-slate-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md dark:border-slate-700';
          let huruf = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
          let anim = '';
          if (tampilkanJawaban && benar) {
            gaya = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950';
            huruf = 'bg-emerald-500 text-white';
            if (dipilih) anim = 'anim-pop';
          } else if (tampilkanJawaban && dipilih) {
            gaya = 'border-rose-500 bg-rose-50 dark:bg-rose-950';
            huruf = 'bg-rose-500 text-white';
            anim = 'anim-goyang';
          } else if (dipilih) {
            gaya = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950';
            huruf = 'bg-indigo-500 text-white';
            anim = 'anim-pop';
          }
          return (
            <li key={o}>
              <button
                type="button"
                disabled={tampilkanJawaban}
                onClick={() => onPilih(o)}
                className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition ${gaya} ${tenang ? '' : anim}`}
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold transition ${huruf}`}>
                  {tampilkanJawaban && benar ? '✓' : tampilkanJawaban && dipilih ? '✗' : o}
                </span>
                <Teks isi={soal.opsi[o]} className="pt-0.5" />
              </button>
            </li>
          );
        })}
      </ol>

      {!tampilkanJawaban && soal.petunjuk && onPetunjuk && (
        <div>
          {petunjukTerbuka ? (
            <div className="anim-muncul rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950">
              <Teks isi={`💡 ${soal.petunjuk}`} />
            </div>
          ) : (
            <button type="button" onClick={onPetunjuk} className="text-sm text-amber-700 underline dark:text-amber-400">
              💡 Lihat petunjuk (XP benar jadi setengah)
            </button>
          )}
        </div>
      )}

      {tampilkanJawaban && (
        <section className="anim-muncul space-y-2 rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
          <p className={`text-base font-bold ${pilihan == null ? '' : pilihan === soal.kunci ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {pilihan == null ? 'Tidak dijawab.' : pilihan === soal.kunci ? pujian(soal.id) : `Kurang tepat. Jawaban: ${soal.kunci}. Pelajari pembahasannya 👇`}
          </p>
          <Teks isi={soal.pembahasan} />
          {soal.catatan && (
            <div className="rounded-lg border border-amber-400 p-2 text-amber-800 dark:text-amber-300">
              <Teks isi={`**Catatan soal:** ${soal.catatan}`} />
            </div>
          )}
          {soal.statusKunci !== 'resmi' && (
            <p className="text-xs text-slate-500">
              Kunci: {soal.statusKunci === 'perlu-cek' ? 'perlu dicek ulang' : 'dihitung sendiri, belum dari kunci resmi'}
            </p>
          )}
        </section>
      )}
      {tampilkanJawaban && <CatatanSoal key={soal.id} soalId={soal.id} />}
    </article>
  );
}

const PUJIAN = ['Benar! 🎉', 'Mantap! 🔥', 'Tepat sekali! 🎯', 'Keren! 😎', 'Jenius! 🧠', 'Luar biasa! ⭐', 'Sip, lanjut! 🚀'];
/** Pujian acak tapi tetap sama untuk soal yang sama (tidak berganti saat render ulang). */
function pujian(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return PUJIAN[Math.abs(h) % PUJIAN.length];
}

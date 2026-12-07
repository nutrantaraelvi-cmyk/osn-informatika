import { DAFTAR_OPSI, type Opsi, type Soal } from '../types';
import { Link } from 'react-router-dom';
import { materi, namaSubtopik, sumberById } from '../content';
import { Teks } from './Teks';
import { BlokKode } from './BlokKode';
import { CatatanSoal } from './CatatanSoal';
import { DiagramVenn } from './DiagramVenn';
import { Ikon } from './Ikon';

interface Props {
  soal: Soal;
  nomor: number;
  pilihan: Opsi | null;
  onPilih: (o: Opsi) => void;
  tampilkanJawaban: boolean; // true = umpan balik langsung / tinjauan
  petunjukTerbuka?: boolean;
  onPetunjuk?: () => void;
  tenang?: boolean; // true = tanpa animasi opsi (halaman Hasil yang menampilkan banyak kartu)
  labelPetunjuk?: string;
  ingatMateri?: boolean; // tampilkan kartu materi subtopik di pembahasan (bawaan: ya)
}

export function KartuSoal({ soal, nomor, pilihan, onPilih, tampilkanJawaban, petunjukTerbuka, onPetunjuk, tenang, labelPetunjuk, ingatMateri = true }: Props) {
  const sumber = sumberById.get(soal.sumberId);
  return (
    <article className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
        <span className="text-sm font-bold text-slate-900 dark:text-white">Soal {nomor}</span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">{namaSubtopik.get(soal.subtopikId)}</span>
        <span className={`rounded-md px-2 py-0.5 font-medium capitalize ${WARNA_TINGKAT[soal.tingkat]}`}>{soal.tingkat}</span>
        {sumber && <span className="ml-auto">{sumber.judul}, no. {soal.nomorAsli}</span>}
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

      <ol className="space-y-1.5">
        {DAFTAR_OPSI.map((o) => {
          const dipilih = pilihan === o;
          const benar = o === soal.kunci;
          // Baris lembar jawab: bulatan kosong bertinta biru, terisi grafit saat dipilih.
          let gaya = 'border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800/50';
          let huruf = '';
          let anim = '';
          if (tampilkanJawaban && benar) {
            gaya = 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40';
            huruf = 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500';
            if (dipilih) anim = 'anim-pop';
          } else if (tampilkanJawaban && dipilih) {
            gaya = 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40';
            huruf = 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500';
            anim = 'anim-goyang';
          } else if (dipilih) {
            gaya = 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60';
            huruf = 'bulatan-isi';
            anim = 'anim-pop';
          } else if (tampilkanJawaban) {
            gaya = 'border-transparent';
          }
          return (
            <li key={o}>
              <button
                type="button"
                disabled={tampilkanJawaban}
                onClick={() => onPilih(o)}
                className={`flex w-full items-start gap-3.5 rounded-lg border px-3 py-2.5 text-left transition-colors disabled:cursor-default ${gaya}`}
              >
                <span className={`bulatan h-8 w-8 text-sm font-semibold transition-colors ${huruf} ${tenang ? '' : anim}`}>
                  {tampilkanJawaban && benar ? '✓' : tampilkanJawaban && dipilih ? '✗' : o}
                </span>
                <Teks isi={soal.opsi[o]} className="pt-1" />
              </button>
            </li>
          );
        })}
      </ol>

      {!tampilkanJawaban && soal.petunjuk && onPetunjuk && (
        <div>
          {petunjukTerbuka ? (
            <div className="anim-muncul flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/30">
              <Ikon nama="bohlam" className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <Teks isi={soal.petunjuk} />
            </div>
          ) : (
            <button type="button" onClick={onPetunjuk} className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700 hover:underline dark:text-amber-400">
              <Ikon nama="bohlam" className="h-4 w-4" />
              {labelPetunjuk ?? 'Lihat petunjuk (XP benar jadi setengah)'}
            </button>
          )}
        </div>
      )}

      {tampilkanJawaban && (
        <section className="anim-muncul space-y-3 border-t border-slate-200 pt-5 text-sm dark:border-slate-800">
          <p className={`text-base font-bold ${pilihan == null ? '' : pilihan === soal.kunci ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {pilihan == null ? 'Tidak dijawab.' : pilihan === soal.kunci ? pujian(soal.id) : `Kurang tepat. Jawabannya ${soal.kunci}.`}
          </p>
          {soal.venn && <DiagramVenn data={soal.venn} />}
          <Teks isi={soal.pembahasan} />
          {soal.catatan && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <Teks isi={`**Catatan soal:** ${soal.catatan}`} />
            </div>
          )}
          {ingatMateri && <IngatMateri subtopikId={soal.subtopikId} salah={pilihan != null && pilihan !== soal.kunci} />}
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

/** Kartu materi subtopik soal ini: terbuka otomatis jika jawaban salah, supaya konsepnya langsung diingat ulang. */
function IngatMateri({ subtopikId, salah }: { subtopikId: string; salah: boolean }) {
  const kartu = materi.filter((m) => m.subtopikId === subtopikId);
  if (kartu.length === 0) return null;
  return (
    <details open={salah} className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
      <summary className="cursor-pointer font-medium text-indigo-800 dark:text-indigo-300">
        {salah ? 'Ingat lagi materinya' : 'Materi terkait'}: {namaSubtopik.get(subtopikId)}
      </summary>
      <div className="mt-3 space-y-3">
        {kartu.map((m) => (
          <div key={m.id} className="space-y-1">
            <p className="font-semibold">{m.judul}</p>
            <Teks isi={m.isi} />
          </div>
        ))}
        <Link className="inline-block text-indigo-700 underline dark:text-indigo-300" to={`/belajar/${subtopikId}`} target="_blank" rel="noreferrer">
          Belajar ulang subtopik ini (tab baru)
        </Link>
      </div>
    </details>
  );
}

const WARNA_TINGKAT: Record<Soal['tingkat'], string> = {
  mudah: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  sedang: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  sulit: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};

const PUJIAN = ['Benar.', 'Tepat.', 'Benar, lanjut.', 'Tepat sekali.'];
/** Pujian acak tapi tetap sama untuk soal yang sama (tidak berganti saat render ulang). */
function pujian(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return PUJIAN[Math.abs(h) % PUJIAN.length];
}

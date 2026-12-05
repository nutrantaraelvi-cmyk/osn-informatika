import type { Jawaban, Soal, Topik } from '../types';

export interface Akurasi {
  id: string;
  nama: string;
  dijawab: number;
  benar: number;
  akurasi: number | null; // null = belum pernah dijawab
}

/**
 * Akurasi per subtopik. Kalau `jendela` diisi, hanya N jawaban terakhir per
 * subtopik yang dihitung, supaya kemajuan terbaru lebih terlihat.
 */
export function akurasiPerSubtopik(
  topik: Topik[],
  soalById: Map<string, Soal>,
  jawaban: Jawaban[],
  jendela?: number,
): Akurasi[] {
  const perSub = new Map<string, boolean[]>();
  const urut = [...jawaban].sort((a, b) => a.waktu - b.waktu);
  for (const j of urut) {
    const s = soalById.get(j.soalId);
    if (!s || j.pilihan == null) continue;
    const arr = perSub.get(s.subtopikId) ?? [];
    arr.push(j.benar);
    perSub.set(s.subtopikId, arr);
  }
  const hasil: Akurasi[] = [];
  for (const t of topik) {
    for (const st of t.subtopik) {
      let arr = perSub.get(st.id) ?? [];
      if (jendela) arr = arr.slice(-jendela);
      const benar = arr.filter(Boolean).length;
      hasil.push({
        id: st.id,
        nama: st.nama,
        dijawab: arr.length,
        benar,
        akurasi: arr.length ? benar / arr.length : null,
      });
    }
  }
  return hasil;
}

/** Gabungkan akurasi subtopik menjadi akurasi per topik. */
export function akurasiPerTopik(topik: Topik[], perSub: Akurasi[]): Akurasi[] {
  const peta = new Map(perSub.map((a) => [a.id, a]));
  return topik.map((t) => {
    let dijawab = 0;
    let benar = 0;
    for (const st of t.subtopik) {
      const a = peta.get(st.id);
      if (a) {
        dijawab += a.dijawab;
        benar += a.benar;
      }
    }
    return { id: t.id, nama: t.nama, dijawab, benar, akurasi: dijawab ? benar / dijawab : null };
  });
}

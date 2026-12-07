import { useLiveQuery } from 'dexie-react-hooks';
import { db, subtopikBerringkasan } from '../db';
import { materi, soalById, topik } from '../content';
import { hitungPenguasaan, rekomendasiBelajar } from '../lib/penguasaan';
import { useProgres } from './useProgres';

const materiPerSubtopik = new Map<string, string[]>();
for (const m of materi) materiPerSubtopik.set(m.subtopikId, [...(materiPerSubtopik.get(m.subtopikId) ?? []), m.id]);

/** Tahap penguasaan semua subtopik (urut sesuai urutan belajar) + rekomendasi berikutnya. */
export function usePenguasaan() {
  const { jawaban, sesi, siap } = useProgres();
  const baca = useLiveQuery(() => db.baca.toArray(), []);
  const ringkasan = useLiveQuery(() => subtopikBerringkasan(), []);
  const daftar = hitungPenguasaan(topik, {
    materiPerSubtopik,
    soalById,
    dibaca: new Set((baca ?? []).map((b) => b.materiId)),
    ringkasan: ringkasan ?? new Set(),
    sesi,
    jawaban,
  });
  return {
    siap: siap && baca !== undefined && ringkasan !== undefined,
    daftar,
    peta: new Map(daftar.map((p) => [p.id, p])),
    rekomendasi: rekomendasiBelajar(daftar),
  };
}

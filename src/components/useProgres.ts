import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { soalById, subtopikKeTopik, topik } from '../content';
import { daftarLencana, infoLevel, streakHari, totalXp } from '../lib/gamifikasi';

/** Ringkasan gamifikasi (XP, level, streak, lencana) yang ikut berubah saat ada jawaban baru. */
export function useProgres() {
  const jawabanDb = useLiveQuery(() => db.jawaban.toArray(), []);
  const jawaban = jawabanDb ?? [];
  const sesi = useLiveQuery(() => db.sesi.toArray(), []) ?? [];
  const sekarang = Date.now();
  const offset = new Date().getTimezoneOffset();
  const xp = totalXp(jawaban, soalById);
  return {
    siap: jawabanDb !== undefined,
    jawaban,
    sesi,
    xp,
    level: infoLevel(xp),
    streak: streakHari(jawaban, sekarang, offset),
    lencana: daftarLencana(jawaban, sesi, soalById, subtopikKeTopik, topik.length, sekarang, offset),
  };
}

import type { Materi, Soal, Sumber, Topik } from '../types';
import sumberJson from '../../content/sumber.json';
import topikJson from '../../content/topik.json';

// Setiap paket soal = satu file di content/soal/, setiap kumpulan materi = satu file
// di content/materi/. File baru otomatis ikut termuat tanpa mengubah kode.
const soalFiles = import.meta.glob<Soal[]>('../../content/soal/*.json', { eager: true, import: 'default' });
const materiFiles = import.meta.glob<Materi[]>('../../content/materi/*.json', { eager: true, import: 'default' });

export const sumber = sumberJson as Sumber[];
export const topik = (topikJson as Topik[]).sort((a, b) => a.urutan - b.urutan);
export const soal: Soal[] = Object.values(soalFiles).flat();
export const materi: Materi[] = Object.values(materiFiles).flat();

export const sumberById = new Map(sumber.map((s) => [s.id, s]));
export const soalById = new Map(soal.map((s) => [s.id, s]));
export const subtopikKeTopik = new Map(topik.flatMap((t) => t.subtopik.map((s) => [s.id, t.id] as const)));
export const namaSubtopik = new Map(topik.flatMap((t) => t.subtopik.map((s) => [s.id, s.nama] as const)));

/** Sumber (paket) yang sudah punya soal di bank soal. */
export const sumberBersoal = sumber.filter((s) => soal.some((q) => q.sumberId === s.id));

export const linkDrive = (driveFileId: string) => `https://drive.google.com/file/d/${driveFileId}/view`;

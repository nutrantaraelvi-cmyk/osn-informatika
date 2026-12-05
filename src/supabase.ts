import type { DataProgres, PengaturanSinkron } from './types';
import { normalisasiUrl } from './lib/sinkron';

async function panggilRpc<T>(
  p: PengaturanSinkron,
  fungsi: 'ambil_progres' | 'simpan_progres',
  argumen: { p_kode: string; p_data?: DataProgres },
): Promise<T> {
  let respons: Response;
  try {
    respons = await fetch(`${normalisasiUrl(p.url)}/rest/v1/rpc/${fungsi}`, {
      method: 'POST',
      headers: {
        apikey: p.kunciAnon,
        Authorization: `Bearer ${p.kunciAnon}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(argumen),
    });
  } catch {
    throw new Error('Tidak ada koneksi internet atau Supabase tidak dapat dijangkau.');
  }

  if (!respons.ok) {
    const isi = await respons.text().catch(() => '');
    let rincian = isi || respons.statusText;
    try {
      const galat = JSON.parse(isi) as { message?: string } | null;
      rincian = galat?.message || rincian;
    } catch {
      // Pertahankan respons teks jika Supabase tidak mengembalikan JSON.
    }
    throw new Error(`Supabase HTTP ${respons.status}${rincian ? ` — ${rincian}` : ''}`);
  }

  try {
    return (await respons.json()) as T;
  } catch {
    throw new Error('Supabase mengembalikan respons yang tidak valid.');
  }
}

export function ambilProgresJauh(p: PengaturanSinkron) {
  return panggilRpc<DataProgres | null>(p, 'ambil_progres', { p_kode: p.kode });
}

export function simpanProgresJauh(p: PengaturanSinkron, data: DataProgres) {
  return panggilRpc<string>(p, 'simpan_progres', { p_kode: p.kode, p_data: data });
}

/** Ikon garis 20×20 yang digambar sendiri (tanpa dependensi). Warna mengikuti currentColor. */
const JALUR = {
  dasbor: 'M3 10.5 10 4l7 6.5M5 9v7h4v-4h2v4h4V9',
  materi: 'M4 4.5h4.5A2.5 2.5 0 0 1 11 7v9a2 2 0 0 0-2-2H4zM16 4.5h-4.5A2.5 2.5 0 0 0 9 7v9a2 2 0 0 1 2-2h5z',
  latihan: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 13.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM10 10.5a.5.5 0 1 0 0-1',
  simulasi: 'M10 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM10 7.5V11l2 1.5M8 2.5h4',
  ulasan: 'M4 10a6 6 0 0 1 10.3-4.2L16 7.5M16 3.5v4h-4M16 10a6 6 0 0 1-10.3 4.2L4 12.5M4 16.5v-4h4',
  rencana: 'M4 5.5h12v11H4zM4 8.5h12M7.5 3.5v3M12.5 3.5v3M7 11.5h2M11 11.5h2M7 14h2',
  sumber: 'M5.5 3h6l3.5 3.5V17h-9.5zM11 3v4h4M8 10.5h4.5M8 13.5h4.5',
  cari: 'M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM13.5 13.5 17 17',
  pengaturan: 'M4 6h7M15 6h1M4 14h1M9 14h7M13 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM7 16a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  lainnya: 'M5 10h.01M10 10h.01M15 10h.01',
  api: 'M10 17c3 0 5-2 5-5 0-3.5-3-5-3-8-2 1-3.5 3-3.5 5C7.5 8 7 7 7 6c-1.5 1.5-2 3.5-2 6 0 3 2 5 5 5Z',
  tutup: 'M5 5l10 10M15 5 5 15',
  panahKanan: 'M4 10h12M11 5l5 5-5 5',
  panahKiri: 'M16 10H4M9 5l-5 5 5 5',
  bendera: 'M5 17.5V3.5M5 4h9l-2 3.5 2 3.5H5',
  bohlam: 'M7.5 14.5h5M8 17h4M10 3a5 5 0 0 0-3 9c.6.5 1 1 1 2h4c0-1 .4-1.5 1-2a5 5 0 0 0-3-9Z',
  ragu: 'M8 7.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2V11.5M10 14.5h.01',
  unduh: 'M10 3.5v9M6 9l4 4 4-4M4 16.5h12',
} as const;

export type NamaIkon = keyof typeof JALUR;

export function Ikon({ nama, className = 'h-5 w-5' }: { nama: NamaIkon; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={nama === 'lainnya' ? 3 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={JALUR[nama]} />
    </svg>
  );
}

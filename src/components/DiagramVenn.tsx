import { useId } from 'react';
import type { DataVenn } from '../types';
import { teksPolos } from '../lib/pencarian';
import { daftarDaerah } from '../lib/venn';
import { Teks } from './Teks';

const WARNA = [
  'text-blue-600 dark:text-blue-400',
  'text-amber-600 dark:text-amber-400',
  'text-teal-600 dark:text-teal-400',
];

const TATA_LETAK = {
  2: {
    tinggi: 178,
    lingkaran: [
      { huruf: 'A', x: 87, y: 83, labelX: 27, labelY: 22 },
      { huruf: 'B', x: 173, y: 83, labelX: 233, labelY: 22 },
    ],
    posisi: { A: [58, 85], B: [202, 85], AB: [130, 85], luar: [247, 163] },
  },
  3: {
    tinggi: 260,
    lingkaran: [
      { huruf: 'A', x: 89, y: 90, labelX: 27, labelY: 26 },
      { huruf: 'B', x: 171, y: 90, labelX: 233, labelY: 26 },
      { huruf: 'C', x: 130, y: 158, labelX: 130, labelY: 244 },
    ],
    posisi: {
      A: [55, 87], B: [205, 87], AB: [130, 61], C: [130, 190],
      AC: [93, 132], BC: [167, 132], ABC: [130, 110], luar: [247, 243],
    },
  },
};

export function DiagramVenn({ data }: { data: DataVenn }) {
  const id = useId();
  const n = data.himpunan.length;
  if (n !== 2 && n !== 3) return null;

  const { tinggi, lingkaran, posisi } = TATA_LETAK[n];
  const kunci = [...daftarDaerah(n), 'luar'];
  const sorot = kunci.filter((daerah) => data.sorot?.includes(daerah));
  const namaDaerah = (daerah: string) => {
    if (daerah === 'luar') return 'di luar semua himpunan';
    return [...daerah].join('∩') + (daerah.length < n ? ' saja' : '');
  };
  const ringkasan = [
    ...(data.semesta ? [`Semesta ${data.semesta}`] : []),
    ...lingkaran.map(({ huruf }, i) => `${huruf} = ${teksPolos(data.himpunan[i])}`),
    ...kunci.filter((daerah) => data.daerah[daerah] !== undefined)
      .map((daerah) => `${namaDaerah(daerah)} = ${data.daerah[daerah]}`),
    ...(sorot.length ? [`Daerah diarsir: ${sorot.map(namaDaerah).join(', ')}`] : []),
  ].join('. ');

  return (
    <figure className="w-full min-w-0 max-w-sm">
      {data.semesta && <p className="mb-1 text-sm font-semibold [overflow-wrap:anywhere]">{data.semesta}</p>}
      <svg viewBox={`0 0 260 ${tinggi}`} role="img" aria-label={`Diagram Venn: ${ringkasan}`} className="block h-auto w-full max-w-sm">
        <defs>
          <pattern id={`${id}-arsir`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0v7" stroke="currentColor" strokeWidth="3" opacity="0.5" className="text-slate-700 dark:text-slate-200" />
          </pattern>
          {lingkaran.map(({ huruf, x, y }) => (
            <clipPath key={huruf} id={`${id}-klip-${huruf}`}>
              <circle cx={x} cy={y} r="70" />
            </clipPath>
          ))}
          {sorot.map((daerah) => (
            <mask key={daerah} id={`${id}-masker-${daerah}`} maskUnits="userSpaceOnUse" x="0" y="0" width="260" height={tinggi}>
              <rect width="260" height={tinggi} fill="white" />
              {lingkaran.filter(({ huruf }) => !daerah.includes(huruf)).map(({ huruf, x, y }) => (
                <circle key={huruf} cx={x} cy={y} r="70" fill="black" />
              ))}
            </mask>
          ))}
        </defs>
        <rect x="1" y="1" width="258" height={tinggi - 2} rx="8" className="fill-white stroke-slate-400 dark:fill-slate-900 dark:stroke-slate-500" />
        {lingkaran.map(({ huruf, x, y }, i) => (
          <circle key={huruf} cx={x} cy={y} r="70" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.5" className={WARNA[i]} />
        ))}
        {sorot.map((daerah) => {
          // Potong ke irisan lingkaran anggota, lalu hapus lingkaran lain lewat masker.
          const arsiran = lingkaran.filter(({ huruf }) => daerah.includes(huruf)).reduceRight(
            (isi, { huruf }) => <g clipPath={`url(#${id}-klip-${huruf})`}>{isi}</g>,
            <rect x="2" y="2" width="256" height={tinggi - 4} rx="7" fill={`url(#${id}-arsir)`} />,
          );
          return <g key={daerah} mask={`url(#${id}-masker-${daerah})`}>{arsiran}</g>;
        })}
        <g textAnchor="middle" dominantBaseline="central" className="fill-slate-900 font-semibold dark:fill-slate-100">
          {lingkaran.map(({ huruf, labelX, labelY }) => (
            <text key={huruf} x={labelX} y={labelY} fontSize="16">{huruf}</text>
          ))}
          {Object.entries(posisi).map(([daerah, [x, y]]) => {
            const nilai = data.daerah[daerah];
            if (nilai === undefined) return null;
            const lebarMaks = daerah === 'luar' ? 70 : daerah.length === 1 ? 58 : 42;
            const lebarTeks = [...String(nilai)].length * 11;
            return (
              <text key={daerah} x={x} y={y} textAnchor={daerah === 'luar' ? 'end' : undefined}
                textLength={lebarTeks > lebarMaks ? lebarMaks : undefined} lengthAdjust="spacingAndGlyphs"
                fontSize="18" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke"
                className="stroke-white font-mono dark:stroke-slate-900">
                {nilai}
              </text>
            );
          })}
        </g>
      </svg>
      <figcaption className="mt-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {lingkaran.map(({ huruf }, i) => (
            <li key={huruf} className="flex min-w-0 items-baseline gap-2">
              <span className={`shrink-0 font-bold ${WARNA[i]}`}>{huruf}</span>
              <Teks isi={data.himpunan[i]} className="min-w-0 overflow-x-auto [overflow-wrap:anywhere]" />
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

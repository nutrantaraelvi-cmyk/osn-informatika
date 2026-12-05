// Efek perayaan: suara (Web Audio) dan konfeti (elemen DOM + animasi CSS).
// Tanpa dependensi dan tanpa file audio: nada dibuat langsung oleh browser.
import { EFEK_BAWAAN, type PengaturanEfek } from './types';
import { ambilEfek } from './db';

let efek: PengaturanEfek = EFEK_BAWAAN;
void ambilEfek().then((e) => (efek = e));
export const setEfek = (e: PengaturanEfek) => (efek = e);

const kurangiGerak = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let ctx: AudioContext | null = null;
function nada(frek: number, mulai: number, durasi: number, tipe: OscillatorType = 'sine', volume = 0.12) {
  ctx ??= new AudioContext();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t = ctx.currentTime + mulai;
  o.type = tipe;
  o.frequency.setValueAtTime(frek, t);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + durasi);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + durasi);
}

export type JenisSuara = 'benar' | 'salah' | 'combo' | 'menang' | 'klik';

export function bunyi(jenis: JenisSuara) {
  if (!efek.suara) return;
  try {
    if (jenis === 'benar') {
      nada(660, 0, 0.12);
      nada(990, 0.08, 0.2);
    } else if (jenis === 'salah') {
      nada(220, 0, 0.18, 'triangle');
      nada(170, 0.12, 0.25, 'triangle');
    } else if (jenis === 'combo') {
      [523, 659, 784, 1047].forEach((f, i) => nada(f, i * 0.07, 0.15, 'square', 0.05));
    } else if (jenis === 'menang') {
      [523, 659, 784, 659, 784, 1047].forEach((f, i) => nada(f, i * 0.12, 0.22, 'triangle'));
    } else {
      nada(880, 0, 0.04, 'sine', 0.05);
    }
  } catch {
    // Browser tanpa Web Audio: diam saja.
  }
}

const WARNA = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#a855f7', '#ef4444'];

/** Hujan konfeti. `jumlah` kecil (≈30) untuk jawaban benar, besar (≈150) untuk hasil bagus. */
export function konfeti(jumlah = 80, asal?: { x: number; y: number }) {
  if (!efek.animasi || kurangiGerak()) return;
  const wadah = document.createElement('div');
  wadah.className = 'wadah-konfeti';
  for (let i = 0; i < jumlah; i++) {
    const k = document.createElement('i');
    const x = asal ? asal.x : Math.random() * window.innerWidth;
    const y = asal ? asal.y : -20;
    const sudut = Math.random() * Math.PI * 2;
    const jarak = asal ? 80 + Math.random() * 160 : 0;
    k.style.left = `${x}px`;
    k.style.top = `${y}px`;
    k.style.background = WARNA[i % WARNA.length];
    k.style.setProperty('--dx', `${Math.cos(sudut) * jarak + (Math.random() - 0.5) * 120}px`);
    k.style.setProperty('--dy', `${asal ? Math.sin(sudut) * jarak - 60 : 0}px`);
    k.style.setProperty('--putar', `${(Math.random() - 0.5) * 1440}deg`);
    k.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
    k.style.animationDelay = `${asal ? 0 : Math.random() * 0.6}s`;
    if (asal) k.style.animationName = 'ledak';
    if (i % 3 === 0) k.style.borderRadius = '50%';
    wadah.appendChild(k);
  }
  document.body.appendChild(wadah);
  setTimeout(() => wadah.remove(), 3800);
}

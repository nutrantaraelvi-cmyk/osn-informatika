import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const folderKonten = normalizePath(fileURLToPath(new URL('./content/', import.meta.url)));

function modeOffline(): Plugin {
  return {
    name: 'osnk-mode-offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_opsi, bundel) {
        const folderPublik = fileURLToPath(new URL('./public/', import.meta.url));
        const asetPublik = readdirSync(folderPublik, { recursive: true, withFileTypes: true })
          .filter((entri) => entri.isFile())
          .map((entri) => relative(folderPublik, `${entri.parentPath}/${entri.name}`).replaceAll('\\', '/'))
          .sort();
        const pekerja = readFileSync(new URL('./scripts/sw.js', import.meta.url), 'utf8');
        const versi = createHash('sha256').update(pekerja);
        const asetBuild = Object.keys(bundel).sort();
        for (const nama of asetBuild) {
          const berkas = bundel[nama];
          versi.update(nama).update(berkas.type === 'asset' ? berkas.source : berkas.code);
        }
        for (const nama of asetPublik) {
          versi.update(nama).update(readFileSync(`${folderPublik}${nama}`));
        }
        const asetOffline = [...asetBuild, ...asetPublik]
          .filter((nama) => !/(^|\/)KaTeX_[^/]+\.(ttf|woff)$/.test(nama))
          .map((nama) => `/${nama}`);
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `const NAMA_CACHE = 'osnk-${versi.digest('hex').slice(0, 16)}';\nconst ASET_OFFLINE = ${JSON.stringify(asetOffline)};\n${pekerja}`,
        });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), modeOffline()],
  build: {
    chunkSizeWarningLimit: 600, // Bank soal dan materi menghasilkan chunk konten sekitar 552 kB.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.startsWith(folderKonten)) return 'konten';
          if (/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'vendor-react';
          if (id.includes('/node_modules/katex/')) return 'vendor-katex';
          if (/\/node_modules\/(dexie|dexie-react-hooks)\//.test(id)) return 'vendor-dexie';
        },
      },
    },
  },
});

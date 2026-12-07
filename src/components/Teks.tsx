import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Fragment, type ReactNode } from 'react';

/**
 * Renderer Markdown kecil untuk konten soal & materi:
 * paragraf, baris baru, daftar "- ", **tebal**, *miring*, `kode`, dan LaTeX $...$.
 * Sengaja sederhana; ganti dengan react-markdown + rehype-katex jika butuh lebih.
 */
export function Teks({ isi, className = '' }: { isi: string; className?: string }) {
  const blok = isi.split(/\n{2,}/);
  return (
    <div className={`space-y-2 leading-relaxed ${className}`}>
      {blok.map((b, i) => {
        const baris = b.split('\n');
        if (baris.every((l) => /^\s*- /.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 pl-6">
              {baris.map((l, k) => (
                <li key={k}>{inline(l.replace(/^\s*- /, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {baris.map((l, k) => (
              <Fragment key={k}>
                {k > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function inline(teks: string): ReactNode[] {
  // Pisahkan $latex$, **tebal**, *miring*, dan `kode`.
  // *miring*: bintang harus menempel ke kata (bukan "2 * 3 * 4").
  const bagian = teks.split(/(\$[^$]+\$|\*\*[^*]+\*\*|\*(?=\S)[^*]*?\S\*(?!\*)|`[^`]+`)/g);
  return bagian.map((p, i) => {
    if (p.startsWith('$') && p.endsWith('$') && p.length > 2) {
      const html = katex.renderToString(p.slice(1, -1), { throwOnError: false });
      return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
    }
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (/^\*\S[\s\S]*\S\*$/.test(p) && !p.startsWith('**')) return <em key={i}>{p.slice(1, -1)}</em>;
    if (p.startsWith('`') && p.endsWith('`'))
      return (
        <code key={i} className="rounded bg-slate-200 px-1 dark:bg-slate-800">
          {p.slice(1, -1)}
        </code>
      );
    return <Fragment key={i}>{p}</Fragment>;
  });
}

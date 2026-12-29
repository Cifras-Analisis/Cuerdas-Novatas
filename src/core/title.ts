// Título y autor escritos en la hoja, encima del primer pentagrama. En un PDF con texto se copian; en una foto los lee
// Tesseract dentro del equipo. Si no hay nada legible, la canción se queda con el nombre del archivo o la fecha.
import { median } from './judge';
import type { Pdf } from './pdf';

export interface Line { text: string; x0: number; x1: number; y0: number; y1: number; /** 0..100 */ conf: number; /** altura de la letra */ size?: number }
export interface Credits { title: string; composer: string }

/** Indicaciones y nombres de instrumento que también van arriba y no son el título. */
const NOT_TITLE = /^(allegr\w+|andant\w+|adagi\w+|moderat\w+|lent\w+|larg\w+|prest\w+|vivac\w+|tempo\b.*|viol[ií]n\w*( [iv\d]+)?|viola|(violon)?cell?[oi]s?|contrabajo|piano|guitar\w*|flaut\w+|flute|voz|voice|score|partitura|full score|p[aá]g\w*\.?( \d+)?|page( \d+)?|capo\b.*|tuning\b.*|afinaci[oó]n\b.*|arr\b.*|arreglo\b.*|arranged\b.*|copyright.*|www\..*|https?:.*|©.*|op\.? ?\d+.*|no\.? ?\d+)$/i;
const ROLE = /^(m[uú]sica( y letra)?|music( and lyrics)?|words and music|letra y m[uú]sica|compos(itor|er|ed by|ici[oó]n)|autor|by|por|de)\b\s*(:|by|de|por)?\s*/i;
const tidy = (t: string) => t.replace(/\s*\(?\b\d{4}\s*[-–—]\s*\d{4}\)?/g, '').replace(/[\u{E000}-\u{F8FF}\u{1D100}-\u{1D1FF}]/gu, '').replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}¿¡("«']+|[^\p{L}\p{N}?!)"»'.]+$/gu, '').trim();
const letters = (t: string) => (t.match(/\p{L}/gu) ?? []).length;

/** Elige entre las líneas de encima del primer pentagrama. El título es la de letra más grande, y más si está centrada. */
export function pickCredits(all: Line[], width: number): Credits {
  const rows = all.map((l) => ({ ...l, text: tidy(l.text), size: l.size ?? l.y1 - l.y0 })).filter((l) => letters(l.text) >= 2 && letters(l.text) >= l.text.replace(/\s/g, '').length * 0.6 && l.conf >= 55);
  const middle = (l: Line) => Math.abs((l.x0 + l.x1) / 2 / width - 0.5), able = rows.filter((l) => !NOT_TITLE.test(l.text) && l.text.length <= 90).sort((a, b) => a.y0 - b.y0);
  // hay ediciones con todo del mismo tamaño: ahí manda el orden, el título va primero
  const score = (l: (typeof rows)[number]) => l.size * (1 - Math.min(0.45, middle(l))) * (l.conf / 100) * [1, 0.8, 0.68, 0.6][Math.min(3, able.indexOf(l))];
  const best = able.reduce<(typeof rows)[number] | null>((a, l) => (!a || score(l) > score(a) ? l : a), null);
  if (!best) return { title: '', composer: '' };
  const others = rows.filter((l) => l !== best).map((l) => l.size).sort((a, b) => a - b), big = !others.length || others.length === 1 || best.size > others[others.length >> 1] * 1.25;
  // un título largo puede ocupar dos renglones de la misma letra
  const next = able.find((l) => big && l !== best && l.y0 > best.y0 && l.y0 - best.y1 < best.size * 1.2 && l.size > best.size * 0.85 && Math.abs(middle(l) - middle(best)) < 0.06 && middle(best) < 0.15);
  // el autor suele ir a la derecha, con letra más pequeña y en mayúscula cada nombre
  const who = rows.filter((l) => l !== best && l !== next && l.size < best.size * 1.1 && l.y0 > best.y0 - best.size * 0.5 && (l.x0 + l.x1) / 2 > width * 0.62 && !/\d{3}/.test(l.text.replace(/\(.*?\)/g, '')))
    .map((l) => ({ given: ROLE.test(l.text), text: l.text.replace(ROLE, '').trim() }))
    .filter((l) => (l.given || !NOT_TITLE.test(l.text)) && (/^(trad(icional|itional)?|an[oó]nim[oa]|anonymous|popular|folklore|folclor)\b/i.test(l.text) || /^\p{Lu}[\p{L}.'’-]*(\s+(de|la|del|van|von|der|di|da|y|&|\p{Lu}[\p{L}.'’-]*)){0,6}$/u.test(l.text)) && letters(l.text) >= 4);
  return { title: next ? `${best.text} ${next.text}` : best.text, composer: (who.find((l) => l.given) ?? who[0])?.text ?? '' };
}

/** Texto de la página de un PDF, en renglones. `top` es la altura del primer pentagrama, de 0 a 1. */
export async function pdfCredits(doc: Pdf, n: number, top: number): Promise<Credits> {
  const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), { items } = await page.getTextContent(), rows: Line[] = [];
  for (const it of items) {
    if (!('str' in it) || !it.str.trim()) continue;
    const [x, y] = v.convertToViewportPoint(it.transform[4], it.transform[5]) as [number, number], size = Math.hypot(it.transform[2], it.transform[3]), x1 = x + it.width;
    if (y > v.height * top) continue;
    const row = rows.find((r) => Math.abs(r.y1 - y) < size * 0.4 && Math.abs(r.size! - size) < size * 0.3 && x - r.x1 < size * 1.5 && x >= r.x0);
    if (row) { row.text += (x - row.x1 > size * 0.15 && !row.text.endsWith(' ') ? ' ' : '') + it.str; row.x1 = x1; } else rows.push({ text: it.str, x0: x, x1, y0: y - size, y1: y, size, conf: 100 });
  }
  return pickCredits(rows, v.width);
}

/** Lee la franja de arriba de una foto. `top` son píxeles hasta el primer pentagrama. */
export async function photoCredits(c: HTMLCanvasElement, top: number): Promise<Credits> {
  const h = Math.min(c.height, Math.round(top));
  if (h < 24) return { title: '', composer: '' };
  // con letras de unos 40 píxeles lee mejor y más rápido
  const k = Math.min(1.5, 1800 / c.width), cut = document.createElement('canvas');
  cut.width = Math.round(c.width * k); cut.height = Math.round(h * k);
  const x = cut.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, c.width, h, 0, 0, cut.width, cut.height);
  const { createWorker, PSM } = await import('tesseract.js'), base = new URL('texto/', document.baseURI).href;
  const w = await createWorker('spa', 1, { workerPath: `${base}worker.min.js`, corePath: `${base}tesseract-core-simd-lstm.wasm.js`, langPath: base.slice(0, -1), gzip: false, cacheMethod: 'none', workerBlobURL: false });
  try {
    await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await w.recognize(cut, {}, { blocks: true, text: false });
    const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).map((l): Line => ({ text: l.text, conf: l.confidence, x0: l.bbox.x0, x1: l.bbox.x1, y0: l.bbox.y0, y1: l.bbox.y1,
      // en una foto algo girada el recuadro de un renglón largo es más alto que su letra: se mide palabra por palabra
      size: median(l.words.map((q) => q.bbox.y1 - q.bbox.y0)) }));
    return pickCredits(lines, cut.width);
  } finally { await w.terminate(); }
}

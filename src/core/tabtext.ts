// Prepara el texto de una tablatura o de una letra con acordes para leerlo en pantallas angostas.
import { lineChords, spans, type ChordSpan } from './harmony';
import { isTabLine } from './tab';

export interface Row { text: string; chords?: ChordSpan[] }
export interface Block { kind: 'tab' | 'acordes' | 'letra' | 'titulo'; rows: Row[] }

/** Parte el texto en trozos que caben en `cols` letras, sin separar lo que va alineado. */
export function layout(text: string, cols: number): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/\t/g, '    ').split('\n').map((l) => l.trimEnd()), out: Block[] = [], w = Math.max(16, cols);
  const row = (t: string): Row => (lineChords(t) ? { text: t, chords: spans(t) } : { text: t });
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let k = i;
    while (k < lines.length && isTabLine(lines[k])) k++;
    if (k - i >= 4) {
      // la línea de encima suele traer el ritmo o los acordes, y va en las mismas columnas
      const last = out[out.length - 1], head = last && last.kind !== 'titulo' && last.rows.length === 1 && last.rows[0].text.trim() && last.rows[0].text === lines[i - 1] && (lineChords(lines[i - 1]) || /^[\sWHQESTwhqest.|&\d+]+$/.test(lines[i - 1])) ? out.pop()!.rows[0].text : null;
      for (const c of cutTab(lines.slice(i, k), head, w)) out.push({ kind: 'tab', rows: c.map((t, j) => (head !== null && !j ? row(t) : { text: t })) });
      i = k - 1; continue;
    }
    if (/^\s*\[[^\]]{2,40}\]\s*$/.test(l) && !lineChords(l)) { out.push({ kind: 'titulo', rows: [{ text: l.trim().slice(1, -1) }] }); continue; }
    if (lineChords(l)) {
      const next = lines[i + 1] ?? '', lyric = next.trim() && !lineChords(next) && !isTabLine(next) && !/^\s*\[/.test(next) ? next : '';
      for (const [a, b] of cutPair(l, lyric, w)) out.push({ kind: 'acordes', rows: lyric ? [row(a), { text: b }] : [row(a)] });
      if (lyric) i++;
      continue;
    }
    out.push({ kind: 'letra', rows: [{ text: l }] });
  }
  return out;
}

/** Corta un sistema de tablatura por sus barras y repite el nombre de las cuerdas en cada trozo. */
function cutTab(rows: string[], head: string | null, w: number): string[][] {
  const start = Math.min(...rows.map((r) => r.search(/[|:-]/))), names = rows.map((r) => r.slice(0, Math.max(start, r.search(/[|:-]/)))), pad = Math.max(...names.map((n) => n.trim().length)), len = Math.max(...rows.map((r) => r.length));
  const all = rows.map((r) => r.padEnd(len)), top = head?.padEnd(len) ?? null;
  if (len <= w) return [[...(head === null ? [] : [head]), ...rows]];
  const out: string[][] = [], room = w - pad - 1;
  for (let a = start; a < len;) {
    let b = Math.min(len, a + room);
    if (b < len) {
      const bar = (c: number) => all.filter((r) => r[c] === '|').length >= rows.length - 1, free = (c: number) => all.every((r) => !/[\d]/.test(r[c - 1] ?? '') || !/[\d]/.test(r[c] ?? ''));
      let c = b - 1;
      while (c > a + 3 && !bar(c)) c--;
      // un compás que no cabe entero se corta entre dos notas
      if (c > a + 3) b = c + 1; else while (b > a + 4 && !free(b)) b--;
    }
    out.push([...(top === null ? [] : [`${' '.repeat(pad)}${a > start && all[0][a] !== '|' ? ' ' : ''}${top.slice(a, b)}`.trimEnd()]), ...all.map((r, i) => `${names[i].trim().padEnd(pad)}${a > start && r[a] !== '|' ? '|' : ''}${r.slice(a, b)}`.trimEnd())]);
    a = b;
  }
  return out;
}
/** Corta a la vez los acordes y la letra que llevan debajo. */
function cutPair(a: string, b: string, w: number): [string, string][] {
  const out: [string, string][] = [];
  while (Math.max(a.length, b.length) > w) {
    let c = w;
    const ok = (k: number) => (b ? /\s/.test(b[k - 1] ?? ' ') : true) && (/\s/.test(a[k - 1] ?? ' ') || /\s/.test(a[k] ?? ' '));
    while (c > w / 2 && !ok(c)) c--;
    if (c <= w / 2) c = w;
    out.push([a.slice(0, c).trimEnd(), b.slice(0, c).trimEnd()]);
    a = a.slice(c); b = b.slice(c);
  }
  out.push([a, b]);
  return out;
}

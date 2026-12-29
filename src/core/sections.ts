// Partes de una canción para practicarla por secciones: A, B, C y D.
import type { Timeline } from './player';
import type { Score } from './score';

export const PARTS = ['A', 'B', 'C', 'D'];
/** Compases (índices) donde la partitura misma marca un cambio: doble barra, repetición, letra de ensayo, tonalidad o medida. */
function seams(s: Score): Set<number> {
  const out = new Set<number>(), part = s.doc.getElementsByTagName('part')[0];
  if (!part) return out;
  [...part.children].filter((m) => m.tagName === 'measure').forEach((m, i) => {
    for (const b of m.getElementsByTagName('barline')) {
      const style = b.getElementsByTagName('bar-style')[0]?.textContent ?? '', dir = b.getElementsByTagName('repeat')[0]?.getAttribute('direction');
      if (b.getAttribute('location') === 'left' ? dir === 'forward' : dir === 'backward' || style === 'light-light' || style === 'light-heavy') out.add(b.getAttribute('location') === 'left' ? i : i + 1);
    }
    if (m.getElementsByTagName('rehearsal').length || m.getElementsByTagName('segno').length) out.add(i);
    const a = s.measures[i - 1], b = s.measures[i];
    if (a && b && (a.fifths !== b.fifths || (!a.pickup && (a.beats !== b.beats || a.beatType !== b.beatType)))) out.add(i);
  });
  return out;
}
/** Propone dónde empieza cada parte: primero donde la partitura lo marca y, si no, en frases de cuatro o dos compases. */
export function suggest(s: Score, want?: number): number[] {
  const n = s.measures.length, off = s.measures[0]?.pickup ? 1 : 0, bars = n - off;
  const parts = Math.min(want ?? Math.max(2, Math.round(bars / 4)), 4, Math.max(1, Math.floor(bars / (want ? 1 : 2))));
  const marks = seams(s), size = bars / parts, unit = size >= 4 ? 4 : size >= 2 ? 2 : 1, cuts = [0];
  for (let k = 1; k < parts; k++) {
    const ideal = off + k * size, min = cuts[cuts.length - 1] + (k === 1 ? off : 0) + 1, max = n - (parts - k);
    const near = [...marks].filter((m) => m >= min && m <= max && Math.abs(m - ideal) <= size * 0.45).sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))[0];
    cuts.push(Math.max(min, Math.min(max, near ?? off + Math.round((ideal - off) / unit) * unit)));
  }
  return cuts;
}
/** Primer y último compás de cada parte. */
export const partsOf = (cuts: number[], n: number): [number, number][] => cuts.filter((c) => c < n).map((c, i, a) => [c, (a[i + 1] ?? n) - 1]);

/** Tramo que suena entre dos compases escritos, en negras. Si hay repeticiones dentro, se tocan como están escritas. */
export function rangeOf(line: Timeline, from: number, to: number): [number, number] {
  const b = line.bars;
  let i = b.findIndex((x) => x.info.index === from);
  if (i < 0) i = Math.max(0, b.findIndex((x) => x.info.index > from));
  let j = b.findIndex((x, k) => k >= i && x.info.index === to);
  if (j < 0) { j = i; while (b[j + 1] && b[j + 1].info.index > b[j].info.index && b[j + 1].info.index <= to) j++; }
  return [b[i].on, b[j].on + b[j].len];
}

// Adapta una partitura al instrumento: octava, clave y qué notas toca el usuario.
import type { Instrument } from './instruments';
import { midiOf } from './music';
import { readScore, tidy, type Score } from './score';

/** Octavas (en semitonos) que dejan más notas al alcance del instrumento. */
export function bestShift(s: Score, ins: Instrument): number {
  const explicit = s.doc.querySelector('clef-octave-change, transpose') !== null;
  const base = explicit ? 0 : ins.transpose;
  const out = (d: number) => s.notes.filter((n) => n.staff === 1 && (n.midi + d < ins.range[0] || n.midi + d > ins.range[1])).length;
  // al piano le caben todas: no se baja una pieza solo porque sea aguda
  const high = (d: number) => (ins.family !== 'teclado' && s.notes.reduce((a, n) => a + n.midi + d, 0) / Math.max(1, s.notes.length) > ins.range[0] + (ins.range[1] - ins.range[0]) * 0.62 ? 0.5 : 0);
  return [base, base - 12, base + 12, base - 24, base + 24].map((d) => ({ d, c: out(d) + high(d) })).reduce((a, b) => (b.c < a.c ? b : a)).d;
}

/** Reescribe las notas como las leería ese instrumento. `shift` se aplica al sonido. */
export function adapt(src: Score, ins: Instrument, shift: number): Score {
  const clef = src.doc.querySelector('clef > sign')?.textContent, change = src.doc.querySelector('clef-octave-change');
  const free = ins.family === 'teclado' || ins.family === 'voz';
  if (free && !shift) return src;
  const one = !src.notes.some((n) => n.staff > 1);
  const wantClef = one && !free ? ins.clef : clef;
  // la guitarra se lee con una clave de sol que lleva un 8 debajo; esa clave ya cuenta la octava
  const eight = one && ins.transpose === -12 && ins.clef === 'G';
  // lo escrito y lo que suena difieren en instrumentos como el contrabajo
  const t = !eight && (one || shift) ? ins.transpose : 0;
  const from = soundingOffset(src), delta = shift - t + from;
  if (!delta && from === t && wantClef === clef && (eight ? change?.textContent === '-1' : !change)) return src;
  const doc = src.doc.cloneNode(true) as Document;
  for (const o of [...doc.getElementsByTagName('octave')]) o.textContent = String(Number(o.textContent) + Math.round(delta / 12));
  doc.querySelectorAll('clef-octave-change, transpose').forEach((e) => e.remove());
  if (wantClef !== clef || eight) {
    const line = { G: 2, F: 4, C: 3 }[wantClef as 'G' | 'F' | 'C'] ?? 2;
    const el = (tag: string, text: string): Element => { const e = doc.createElement(tag); e.textContent = text; return e; };
    doc.querySelectorAll('clef').forEach((c) => {
      const s = c.querySelector('sign');
      if (s) s.textContent = wantClef ?? 'G';
      let l: Element | null = c.getElementsByTagName('line')[0];
      if (l) l.textContent = String(line); else { l = el('line', String(line)); s?.after(l); }
      if (eight) l.after(el('clef-octave-change', '-1'));
    });
  }
  tidy(doc, { beams: false });
  const out = readScore(doc);
  if (t) out.notes.forEach((n) => { n.midi += t; });
  return out;
}
/** Semitonos entre lo escrito y lo que suena cuando la partitura trae <transpose>. */
const soundingOffset = (s: Score) => { const n = s.notes[0]; return n ? n.midi - midiOf(n.written) : 0; };

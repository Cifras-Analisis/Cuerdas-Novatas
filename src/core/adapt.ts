// Adapta una partitura al instrumento: octava, clave y qué notas toca el usuario.
import type { Instrument } from './instruments';
import { readScore, tidy, type Score } from './score';

/** Octavas (en semitonos) que dejan más notas al alcance del instrumento. */
export function bestShift(s: Score, ins: Instrument): number {
  const explicit = s.doc.querySelector('clef-octave-change, transpose') !== null;
  const base = explicit ? 0 : ins.transpose;
  const out = (d: number) => s.notes.filter((n) => n.staff === 1 && (n.midi + d < ins.range[0] || n.midi + d > ins.range[1])).length;
  const high = (d: number) => (s.notes.reduce((a, n) => a + n.midi + d, 0) / Math.max(1, s.notes.length) > ins.range[0] + (ins.range[1] - ins.range[0]) * 0.62 ? 0.5 : 0);
  return [base, base - 12, base + 12, base - 24, base + 24].map((d) => ({ d, c: out(d) + high(d) })).reduce((a, b) => (b.c < a.c ? b : a)).d;
}

/** Reescribe las notas como las leería ese instrumento. `shift` se aplica al sonido. */
export function adapt(src: Score, ins: Instrument, shift: number): Score {
  const clef = src.doc.querySelector('clef > sign')?.textContent;
  const oct = src.doc.querySelector('clef-octave-change') !== null;
  if (ins.family === 'teclado' || ins.family === 'voz') { if (!shift) return src; }
  const one = !src.notes.some((n) => n.staff > 1);
  const wantClef = one && ins.family !== 'teclado' && ins.family !== 'voz' ? ins.clef : clef;
  const written = shift - (one || shift ? ins.transpose : 0) + (oct ? src.notes[0]?.midi !== undefined ? soundingOffset(src) : 0 : 0);
  if (!written && wantClef === clef && !oct) return src;
  const doc = src.doc.cloneNode(true) as Document;
  for (const o of [...doc.getElementsByTagName('octave')]) o.textContent = String(Number(o.textContent) + Math.round(written / 12));
  doc.querySelectorAll('clef-octave-change, transpose').forEach((e) => e.remove());
  if (wantClef !== clef) {
    const line = { G: 2, F: 4, C: 3 }[wantClef as 'G' | 'F' | 'C'] ?? 2;
    doc.querySelectorAll('clef').forEach((c) => {
      const s = c.querySelector('sign'), l = c.querySelector('line');
      if (s) s.textContent = wantClef ?? 'G';
      if (l) l.textContent = String(line); else s?.after(Object.assign(doc.createElement('line'), { textContent: String(line) }));
    });
  }
  tidy(doc, { beams: false });
  const out = readScore(doc);
  // lo escrito y lo que suena difieren en instrumentos como la guitarra
  const t = one || shift ? ins.transpose : 0;
  if (t) out.notes.forEach((n) => { n.midi += t; });
  return out;
}
const soundingOffset = (s: Score) => { const n = s.notes[0]; const w = (n.written.octave + 1) * 12 + [0, 2, 4, 5, 7, 9, 11][n.written.step] + n.written.alter; return n.midi - w; };

// Muestra una partitura como tablatura, o con la tablatura debajo, para instrumentos de cuerda.
import type { Finger, Place } from './fingering';
import type { Instrument } from './instruments';
import { LETTERS, midiOf, spell } from './music';
import type { Score } from './score';

export type Sheet = 'partitura' | 'tablatura' | 'ambas';
/** Las notas de la tablatura que acompaña a la partitura llevan el mismo identificador con esta marca. */
export const TWIN = 'tab-';

export interface Tuning { /** cuerdas al aire de grave a aguda, con la cejilla puesta */ strings: number[]; capo: number; /** distinta de la habitual */ odd: boolean }
/** Afinación que trae la partitura, si es para este instrumento. */
export function tuningIn(s: Score, ins: Instrument): Tuning | null {
  const d = s.doc.querySelector('staff-details'), t = d ? [...d.querySelectorAll('staff-tuning')] : [];
  if (!t.length || t.length !== ins.strings.length || s.parts.length > 1) return null;
  const by = t.map((e) => ({ line: Number(e.getAttribute('line')), midi: midiOf({ step: LETTERS.indexOf(e.querySelector('tuning-step')?.textContent ?? 'C'), alter: Number(e.querySelector('tuning-alter')?.textContent ?? 0), octave: Number(e.querySelector('tuning-octave')?.textContent ?? 4) }) })).sort((a, b) => a.line - b.line).map((x) => x.midi);
  // una tablatura de guitarra no se puede leer en un bajo aunque coincida el número de cuerdas
  if (by.some((m, i) => Math.abs(m - ins.strings[i]) > 7)) return null;
  const capo = Math.min(12, Math.max(0, Number(d?.querySelector('capo')?.textContent ?? 0) || 0));
  return { strings: by.map((m) => m + capo), capo, odd: by.some((m, i) => m !== ins.strings[i]) };
}
/** El mismo instrumento, afinado como pide la partitura. */
export const tuned = (ins: Instrument, t: Tuning | null): Instrument => (t && (t.capo || t.odd) ? { ...ins, strings: t.strings, range: [Math.min(...t.strings), Math.max(...t.strings) + ins.frets] } : ins);

/** Cuerda y traste escritos en la partitura para cada nota. */
export function placesIn(s: Score, ins: Instrument): Map<string, Place> {
  const out = new Map<string, Place>(), n = ins.strings.length, midi = new Map(s.notes.map((x) => [x.id, x.midi]));
  s.doc.querySelectorAll('note').forEach((e) => {
    const id = e.getAttribute('id') ?? '', st = Number(e.querySelector('technical > string')?.textContent), fr = Number(e.querySelector('technical > fret')?.textContent ?? NaN), m = midi.get(id);
    if (!(st >= 1 && st <= n) || !(fr >= 0) || m === undefined) return;
    const string = n - st;
    // si la partitura se cambió de octava, el traste ya no vale
    if (ins.strings[string] + fr === m) out.set(id, { string, fret: fr });
  });
  return out;
}

/** Partitura sin los datos de tablatura: con ellos, el dibujante la convertiría en tablatura por su cuenta. */
export function plainXml(s: Score): string {
  if (!s.doc.querySelector('staff-details, technical > string, technical > fret')) return new XMLSerializer().serializeToString(s.doc);
  const doc = s.doc.cloneNode(true) as Document;
  doc.querySelectorAll('staff-details, technical > string, technical > fret').forEach((e) => e.remove());
  return new XMLSerializer().serializeToString(doc);
}

/** Partitura lista para dibujar con tablatura. Solo se muestra la voz del instrumento. */
export function sheetXml(s: Score, ins: Instrument, fingers: Map<string, Finger>, sheet: Sheet): string {
  const doc = s.doc.cloneNode(true) as Document, n = ins.strings.length, both = sheet === 'ambas';
  const el = (tag: string, ...c: (Element | string | number)[]): Element => { const e = doc.createElement(tag); for (const x of c) if (typeof x === 'object') e.append(x); else e.append(String(x)); return e; };
  const at = (e: Element, k: string, v: string) => { e.setAttribute(k, v); return e; };
  const child = (e: Element, tag: string) => [...e.children].find((c) => c.tagName === tag);
  const main = new Map(s.notes.flatMap((x) => x.ids.map((i) => [i, x.id] as const)));
  doc.querySelectorAll('staff-details, staves').forEach((e) => e.remove());
  const details = () => el('staff-details', el('staff-lines', n), ...ins.strings.map((m, i) => { const p = spell(m); return at(el('staff-tuning', el('tuning-step', LETTERS[p.step]), ...(p.alter ? [el('tuning-alter', p.alter)] : []), el('tuning-octave', p.octave)), 'line', String(i + 1)); }));
  const tabClef = () => el('clef', el('sign', 'TAB'), el('line', Math.max(1, n - 1)));
  const place = (x: Element) => {
    const f = fingers.get(main.get(x.getAttribute('id') ?? '') ?? '');
    let t = child(x, 'notations');
    if (!f || f.string < 0) return false;
    if (!t) { t = el('notations'); const after = [...x.children].find((c) => ['lyric', 'play', 'listen'].includes(c.tagName)); if (after) after.before(t); else x.append(t); }
    // en la tablatura no van digitaciones ni adornos, solo cuerda y traste
    t.querySelectorAll('technical').forEach((q) => q.remove());
    t.append(el('technical', el('string', n - f.string), el('fret', f.fret)));
    return true;
  };
  doc.querySelectorAll('technical').forEach((q) => { if (both) q.remove(); });
  let first = true;
  doc.querySelectorAll('part').forEach((part) => part.querySelectorAll('measure').forEach((m) => {
    // fuera el segundo pentagrama
    for (const x of [...m.children]) {
      const st = child(x, 'staff')?.textContent;
      if (st && st !== '1' && x.tagName === 'note' && !child(x, 'chord') && !child(x, 'grace')) x.replaceWith(el('forward', el('duration', child(x, 'duration')?.textContent ?? 0)));
      else if (st && st !== '1') x.remove();
    }
    m.querySelectorAll('attributes').forEach((a) => {
      a.querySelectorAll('clef').forEach((c) => { if ((c.getAttribute('number') ?? '1') !== '1') c.remove(); else if (!both) c.remove(); else c.setAttribute('number', '1'); });
    });
    if (first) {
      first = false;
      let a = child(m, 'attributes');
      if (!a) { a = el('attributes'); m.prepend(a); }
      const tail = [...a.children].find((c) => ['transpose', 'directive', 'measure-style'].includes(c.tagName)), put = (e: Element) => { if (tail) tail.before(e); else a!.append(e); };
      if (both) {
        const c = child(a, 'clef'), staves = el('staves', 2);
        if (c) c.before(staves); else put(staves);
        put(at(tabClef(), 'number', '2')); put(at(details(), 'number', '2'));
      } else { put(tabClef()); put(details()); }
    }
    if (!both) { m.querySelectorAll('note').forEach((x) => { if (child(x, 'pitch') && !place(x)) hide(x); }); return; }
    // la tablatura repite el compás en el segundo pentagrama
    const inner = [...m.children].filter((x) => ['note', 'backup', 'forward'].includes(x.tagName));
    if (!inner.length) return;
    let t = 0, end = 0;
    const len = (x: Element) => (child(x, 'grace') || child(x, 'chord') ? 0 : Number(child(x, 'duration')?.textContent ?? 0));
    const copies: Element[] = [];
    for (const x of inner) {
      t += x.tagName === 'backup' ? -len(x) : len(x); end = Math.max(end, t);
      const c = x.cloneNode(true) as Element;
      if (c.tagName === 'note') {
        const id = c.getAttribute('id');
        const ok = !child(c, 'pitch') || place(c);
        if (id) c.setAttribute('id', TWIN + id);
        c.querySelectorAll('lyric, notehead, accidental').forEach((q) => q.remove());
        c.querySelectorAll('notations').forEach((q) => q.querySelectorAll('ornaments, articulations, fermata, arpeggiate').forEach((w) => w.remove()));
        if (!ok) hide(c);
        const v = child(c, 'voice'); if (v) v.textContent = String(Number(v.textContent) + 4 || 5);
      }
      setStaff(c, 2); copies.push(c);
      if (x.tagName === 'note') setStaff(x, 1);
    }
    const last = inner[inner.length - 1];
    last.after(el('backup', el('duration', t)), ...copies);
  }));
  /** Una nota que el instrumento no alcanza se deja como silencio. */
  function hide(x: Element) { const p = child(x, 'pitch'); if (child(x, 'chord')) { x.remove(); return; } p?.replaceWith(el('rest')); x.querySelectorAll('tie, notations').forEach((q) => q.remove()); }
  function setStaff(x: Element, v: number) {
    if (x.tagName === 'backup') return;
    let e = child(x, 'staff');
    if (!e) { e = el('staff'); const before = [...x.children].find((c) => ['beam', 'notations', 'lyric', 'play', 'listen'].includes(c.tagName)); if (before) before.before(e); else x.append(e); }
    e.textContent = String(v);
  }
  return new XMLSerializer().serializeToString(doc);
}

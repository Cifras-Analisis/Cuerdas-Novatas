// Lee, corrige y escribe MusicXML. El documento XML es la única fuente de verdad:
// las ediciones lo modifican y luego se vuelve a leer.
import { LETTERS, keyAlter, midiOf, mod, spell, type Mode, type Spelled } from './music';
import { tr } from '../i18n';

export interface NoteEv {
  id: string; /** todas las figuras ligadas que suenan como esta nota */ ids: string[];
  midi: number; /** altura escrita, sin transposición */ written: Spelled;
  on: number; dur: number; measure: number; part: number; staff: number; voice: string; grace: boolean;
  /** centro de la nota en la foto original y número de hoja, si vino de una foto */ photo?: [number, number, number];
}
export interface MeasureInfo {
  index: number; label: string; start: number; len: number; beats: number; beatType: number; fifths: number; mode: Mode;
  /** la suma de figuras no llena el compás */ odd: boolean; pickup: boolean;
}
export interface Score {
  doc: Document; title: string; composer: string; notes: NoteEv[]; measures: MeasureInfo[]; tempo: number;
  /** orden de compases con las repeticiones desplegadas */ order: number[]; parts: { id: string; name: string }[];
}

const kids = (e: Element, tag: string) => [...e.children].filter((c) => c.tagName === tag);
const kid = (e: Element | null | undefined, tag: string) => (e ? [...e.children].find((c) => c.tagName === tag) ?? null : null);
const txt = (e: Element | null | undefined, tag: string) => kid(e, tag)?.textContent?.trim() ?? '';
const num = (s: string, d: number) => (s !== '' && Number.isFinite(Number(s)) ? Number(s) : d);

export function parseXml(xml: string): Document {
  const clean = xml.replace(/^\uFEFF/, '').replace(/<!DOCTYPE[^>[]*(\[[^\]]*\])?[^>]*>/, '');
  const doc = new DOMParser().parseFromString(clean, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error(tr('El archivo MusicXML está dañado.'));
  if (doc.documentElement.tagName !== 'score-partwise') throw new Error(tr('Solo se admite MusicXML de tipo «partwise».'));
  return doc;
}
export const xmlOf = (s: { doc: Document }) => {
  const x = new XMLSerializer().serializeToString(s.doc);
  return x.startsWith('<?xml') ? x : `<?xml version="1.0" encoding="UTF-8"?>
${x}`;
};

const DUR_Q: Record<string, number> = { maxima: 32, long: 16, breve: 8, whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625 };

/** Modo de una partitura que solo trae la armadura: lo dice la nota más grave del final. */
export function guessMode(notes: NoteEv[], fifths: number): Mode {
  const end = notes.reduce((a, n) => Math.max(a, n.on), -1), rel = (n: NoteEv) => mod(midiOf(n.written) - fifths * 7, 12);
  const low = notes.filter((n) => n.on === end).sort((a, b) => a.midi - b.midi)[0];
  if (!low) return 'mayor';
  const r = rel(low);
  if (r === 2 && low.dur < 1) return 'mayor'; // termina de paso: es un fragmento
  // un final en la dominante solo es menor si la sensible aparece en la pieza
  return r === 9 || (r === 4 && notes.some((n) => rel(n) === 8)) ? 'menor' : r === 2 ? 'dórico' : 'mayor';
}
export function readScore(src: string | Document): Score {
  const doc = typeof src === 'string' ? parseXml(src) : src;
  const root = doc.documentElement;
  const used = new Set<string>();
  root.querySelectorAll('note[id]').forEach((n) => used.add(n.getAttribute('id')!));
  let next = 1;
  const partEls = kids(root, 'part');
  if (!partEls.length) throw new Error(tr('La partitura no tiene ninguna parte.'));
  const names = [...root.querySelectorAll('part-list > score-part')].map((p) => ({ id: p.getAttribute('id') ?? '', name: txt(p, 'part-name') }));
  const notes: NoteEv[] = [];
  const measures: MeasureInfo[] = [];
  let tempo = 0, stated = false;

  partEls.forEach((part, pi) => {
    let div = 1, beats = 4, beatType = 4, fifths = 0, mode: Mode | null = null, trans = 0, start = 0;
    const open = new Map<string, NoteEv>();
    kids(part, 'measure').forEach((m, mi) => {
      let t = 0, end = 0, lastOn = 0;
      for (const e of m.children) {
        if (e.tagName === 'attributes') {
          div = num(txt(e, 'divisions'), div) || 1;
          const k = kid(e, 'key');
          if (k) { fifths = num(txt(k, 'fifths'), fifths); const w = txt(k, 'mode'); mode = w === 'minor' || w === 'aeolian' ? 'menor' : w === 'dorian' ? 'dórico' : w === 'major' ? 'mayor' : null; stated ||= !!mode; }
          const ti = kid(e, 'time');
          if (ti && txt(ti, 'beats')) {
            beats = txt(ti, 'beats').split('+').reduce((a, b) => a + num(b, 0), 0) || 4;
            beatType = num(txt(ti, 'beat-type'), 4) || 4;
          }
          const tr = kid(e, 'transpose');
          if (tr) trans = num(txt(tr, 'chromatic'), 0) + 12 * num(txt(tr, 'octave-change'), 0);
        } else if (e.tagName === 'direction' || e.tagName === 'sound') {
          const s = e.tagName === 'sound' ? e : e.querySelector('sound');
          const bpm = num(s?.getAttribute('tempo') ?? '', 0);
          if (bpm && !tempo) tempo = bpm;
          const met = e.querySelector('metronome');
          if (met && !tempo) {
            const unit = (DUR_Q[txt(met, 'beat-unit')] ?? 1) * (kid(met, 'beat-unit-dot') ? 1.5 : 1);
            tempo = num(txt(met, 'per-minute').replace(/[^\d.]/g, ''), 0) * unit;
          }
        } else if (e.tagName === 'backup') t -= num(txt(e, 'duration'), 0) / div;
        else if (e.tagName === 'forward') { t += num(txt(e, 'duration'), 0) / div; end = Math.max(end, t); }
        else if (e.tagName === 'note') {
          let id = e.getAttribute('id');
          if (!id) { do id = `n${next++}`; while (used.has(id)); used.add(id); e.setAttribute('id', id); }
          const grace = !!kid(e, 'grace');
          const dur = grace ? 0 : num(txt(e, 'duration'), 0) / div;
          const chord = !!kid(e, 'chord');
          const on = chord ? lastOn : t;
          if (!chord) { lastOn = t; t += dur; }
          end = Math.max(end, t);
          const p = kid(e, 'pitch');
          if (!p) continue;
          const written: Spelled = { step: LETTERS.indexOf(txt(p, 'step')), alter: Math.round(num(txt(p, 'alter'), 0)), octave: num(txt(p, 'octave'), 4) };
          const midi = midiOf(written) + trans;
          const staff = num(txt(e, 'staff'), 1);
          const ties = kids(e, 'tie').map((x) => x.getAttribute('type'));
          const key = `${staff}/${midi}`;
          const prev = open.get(key);
          if (ties.includes('stop') && prev && Math.abs(prev.on + prev.dur - (start + on)) < 0.02) {
            prev.ids.push(id); prev.dur += dur;
            if (!ties.includes('start')) open.delete(key);
            continue;
          }
          const ev: NoteEv = { id, ids: [id], midi, written, on: start + on, dur, measure: mi, part: pi, staff, voice: txt(e, 'voice') || '1', grace };
          const c = [...e.childNodes].find((n) => n.nodeType === 8 && /-?\d+(\.\d+)?\s*,\s*-?\d+/.test(n.textContent ?? ''));
          if (c) { const q = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*(\d+))?/.exec(c.textContent!)!; ev.photo = [Number(q[1]), Number(q[2]), Number(q[3] ?? 0)]; }
          notes.push(ev);
          if (ties.includes('start')) open.set(key, ev);
        }
      }
      if (pi === 0) {
        const full = (beats * 4) / beatType;
        const pickup = mi === 0 && (m.getAttribute('implicit') === 'yes' || (end > 0 && end < full - 0.01));
        const len = end > 0 ? end : full;
        measures.push({ index: mi, label: m.getAttribute('number') ?? String(mi + 1), start, len, beats, beatType, fifths, mode: mode ?? 'mayor', pickup, odd: !pickup && Math.abs(len - full) > 0.01 });
        start += len;
      } else start = measures[mi + 1]?.start ?? start + (measures[mi]?.len ?? end);
    });
  });
  // una última barra incompleta que completa la anacrusa es correcta
  const last = measures[measures.length - 1];
  if (last?.odd && measures[0].pickup && Math.abs(last.len + measures[0].len - (last.beats * 4) / last.beatType) < 0.01) last.odd = false;
  notes.sort((a, b) => a.on - b.on || a.midi - b.midi);
  if (!stated && last) { const m = guessMode(notes, last.fifths); for (const x of measures) if (x.fifths === last.fifths) x.mode = m; }
  return {
    doc, notes, measures, tempo: tempo || 90, order: playOrder(partEls[0]),
    parts: partEls.map((p, i) => ({ id: p.getAttribute('id') ?? '', name: names.find((n) => n.id === p.getAttribute('id'))?.name || tr`Parte ${i + 1}` })),
    title: txt(kid(root, 'work'), 'work-title') || txt(root, 'movement-title') || tr('Sin título'),
    composer: [...root.querySelectorAll('identification > creator')].find((c) => c.getAttribute('type') === 'composer')?.textContent?.trim() ?? '',
  };
}

/** Despliega repeticiones y casillas de primera y segunda vez. */
function playOrder(part: Element): number[] {
  const ms = kids(part, 'measure').map((m) => {
    const bars = kids(m, 'barline');
    return {
      fwd: bars.some((b) => kid(b, 'repeat')?.getAttribute('direction') === 'forward'),
      back: bars.some((b) => kid(b, 'repeat')?.getAttribute('direction') === 'backward'),
      ends: bars.map((b) => kid(b, 'ending')).filter((e) => e?.getAttribute('type') === 'start').flatMap((e) => (e!.getAttribute('number') ?? '').split(',').map(Number)),
      stop: bars.some((b) => ['stop', 'discontinue'].includes(kid(b, 'ending')?.getAttribute('type') ?? '')),
    };
  });
  const order: number[] = [];
  let from = 0, pass = 1, i = 0;
  let ending: number[] = [];
  while (i < ms.length && order.length < 4000) {
    const m = ms[i];
    if (m.fwd && from !== i) { from = i; pass = 1; }
    if (m.ends.length) ending = m.ends;
    const skip = ending.length > 0 && !ending.includes(pass);
    if (!skip) order.push(i);
    const closes = m.stop;
    if (m.back && !skip && pass < 2) { pass++; i = from; ending = []; continue; }
    if (closes) ending = [];
    if (m.back && !skip) { from = i + 1; pass = 1; }
    i++;
  }
  return order;
}

// ───────── Escritura ─────────

const noteEls = (m: Element) => kids(m, 'note');
const findNote = (doc: Document, id: string) => [...doc.getElementsByTagName('note')].find((n) => n.getAttribute('id') === id) ?? null;

function make(doc: Document, tag: string, text?: string | number): Element {
  const e = doc.createElement(tag);
  if (text !== undefined) e.textContent = String(text);
  return e;
}
/** Orden que exige MusicXML dentro de <note>. */
const ORDER = ['grace', 'cue', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie', 'instrument', 'voice', 'type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'staff', 'beam', 'notations', 'lyric'];
function put(note: Element, e: Element) {
  const at = ORDER.indexOf(e.tagName);
  const before = [...note.children].find((c) => ORDER.indexOf(c.tagName) > at) ?? null;
  note.insertBefore(e, before);
}
const drop = (note: Element, ...tags: string[]) => tags.forEach((t) => kids(note, t).forEach((c) => c.remove()));

const ACC_NAME: Record<string, string> = { '-2': 'flat-flat', '-1': 'flat', '0': 'natural', '1': 'sharp', '2': 'double-sharp' };

/** Recalcula qué alteraciones se dibujan en cada compás y agrupa las corcheas. */
export function tidy(doc: Document, opts: { beams?: boolean } = {}) {
  for (const part of kids(doc.documentElement, 'part')) {
    let fifths = 0, beats = 4, beatType = 4, div = 1;
    for (const m of kids(part, 'measure')) {
      for (const a of kids(m, 'attributes')) {
        const k = kid(a, 'key'); if (k) fifths = num(txt(k, 'fifths'), fifths);
        const t = kid(a, 'time'); if (t) { beats = num(txt(t, 'beats'), beats); beatType = num(txt(t, 'beat-type'), beatType); }
        div = num(txt(a, 'divisions'), div);
      }
      const state = new Map<string, number>();
      for (const n of noteEls(m)) {
        const p = kid(n, 'pitch');
        drop(n, 'accidental');
        if (!p) continue;
        const step = LETTERS.indexOf(txt(p, 'step'));
        const alter = num(txt(p, 'alter'), 0);
        const key = `${txt(n, 'staff') || 1}/${step}/${txt(p, 'octave')}`;
        const now = state.get(key) ?? keyAlter(step, fifths);
        if (kids(n, 'tie').some((t) => t.getAttribute('type') === 'stop')) continue;
        if (alter !== now) { put(n, make(doc, 'accidental', ACC_NAME[String(alter)] ?? 'natural')); state.set(key, alter); }
      }
      if (opts.beams !== false) beam(doc, m, beats, beatType, div);
    }
  }
}

function beam(doc: Document, m: Element, beats: number, beatType: number, div: number) {
  const unit = beatType === 8 && beats % 3 === 0 ? 1.5 : beatType === 2 ? 2 : 1;
  const levels: Record<string, number> = { eighth: 1, '16th': 2, '32nd': 3 };
  const groups = new Map<string, { n: Element; lv: number }[]>();
  let t = 0;
  for (const e of m.children) {
    if (e.tagName === 'backup') t -= num(txt(e, 'duration'), 0) / div;
    else if (e.tagName === 'forward') t += num(txt(e, 'duration'), 0) / div;
    else if (e.tagName === 'note' && !kid(e, 'grace')) {
      drop(e, 'beam');
      if (kid(e, 'chord')) continue;
      const lv = kid(e, 'rest') ? 0 : levels[txt(e, 'type')] ?? 0;
      if (lv) {
        const k = `${txt(e, 'voice')}/${txt(e, 'staff')}/${Math.floor(t / unit + 1e-6)}`;
        groups.set(k, [...(groups.get(k) ?? []), { n: e, lv }]);
      }
      t += num(txt(e, 'duration'), 0) / div;
    }
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    for (let lv = 1; lv <= 3; lv++) {
      g.forEach((x, i) => {
        if (x.lv < lv) return;
        const l = i > 0 && g[i - 1].lv >= lv, r = i < g.length - 1 && g[i + 1].lv >= lv;
        const b = make(doc, 'beam', l && r ? 'continue' : l ? 'end' : r ? 'begin' : i > 0 ? 'backward hook' : 'forward hook');
        b.setAttribute('number', String(lv));
        put(x.n, b);
      });
    }
  }
}

function divAt(note: Element): number {
  let div = 1;
  const part = note.closest('part')!;
  for (const a of part.getElementsByTagName('attributes')) {
    if (a.compareDocumentPosition(note) & 4) div = num(txt(a, 'divisions'), div);
  }
  return div;
}
const fifthsAt = (s: Score, id: string) => s.measures[s.notes.find((n) => n.ids.includes(id))?.measure ?? 0]?.fifths ?? 0;

export function setPitch(s: Score, id: string, p: Spelled) {
  const n = findNote(s.doc, id);
  if (!n) return;
  drop(n, 'rest', 'pitch', 'tie');
  n.querySelectorAll('tied').forEach((t) => t.remove());
  const e = make(s.doc, 'pitch');
  e.append(make(s.doc, 'step', LETTERS[p.step]));
  if (p.alter) e.append(make(s.doc, 'alter', p.alter));
  e.append(make(s.doc, 'octave', p.octave));
  put(n, e);
  tidy(s.doc);
}

/** Sube o baja una nota: por pasos del pentagrama o por semitonos. */
export function movePitch(s: Score, id: string, by: number, how: 'paso' | 'semitono' | 'octava') {
  const n = findNote(s.doc, id);
  const p = kid(n, 'pitch');
  if (!p) return;
  const cur: Spelled = { step: LETTERS.indexOf(txt(p, 'step')), alter: num(txt(p, 'alter'), 0), octave: num(txt(p, 'octave'), 4) };
  const f = fifthsAt(s, id);
  if (how === 'octava') cur.octave += by;
  else if (how === 'paso') {
    const k = cur.octave * 7 + cur.step + by;
    cur.octave = Math.floor(k / 7); cur.step = ((k % 7) + 7) % 7; cur.alter = keyAlter(cur.step, f);
  } else Object.assign(cur, cur.alter + by >= -1 && cur.alter + by <= 1 ? { alter: cur.alter + by } : spell(midiOf(cur) + by, f));
  setPitch(s, id, cur);
}

export function toRest(s: Score, id: string) {
  const n = findNote(s.doc, id);
  if (!n) return;
  if (kid(n, 'chord')) { n.remove(); tidy(s.doc); return; }
  const sib = n.nextElementSibling;
  if (sib?.tagName === 'note' && kid(sib, 'chord')) { drop(sib, 'chord'); n.remove(); tidy(s.doc); return; }
  drop(n, 'pitch', 'tie', 'accidental', 'notations', 'beam');
  put(n, make(s.doc, 'rest'));
  tidy(s.doc);
}
export function removeNote(s: Score, id: string) { findNote(s.doc, id)?.remove(); tidy(s.doc); }

export function setDuration(s: Score, id: string, type: string, dots: number) {
  const n = findNote(s.doc, id);
  if (!n) return;
  const q = DUR_Q[type] * (2 - 2 ** -dots);
  const group = [n];
  for (let e = n.nextElementSibling; e?.tagName === 'note' && kid(e, 'chord'); e = e.nextElementSibling) group.push(e);
  const div = ensureDiv(s.doc, divAt(n));
  for (const g of group) {
    drop(g, 'duration', 'type', 'dot', 'time-modification');
    put(g, make(s.doc, 'duration', Math.round(q * div)));
    put(g, make(s.doc, 'type', type));
    for (let i = 0; i < dots; i++) put(g, make(s.doc, 'dot'));
  }
  tidy(s.doc);
}
/** Multiplica las divisiones si son muy gruesas para representar fusas. */
function ensureDiv(doc: Document, div: number): number {
  if (div >= 8) return div;
  const k = 24;
  for (const tag of ['divisions', 'duration']) for (const e of [...doc.getElementsByTagName(tag)]) e.textContent = String(Number(e.textContent) * k);
  return div * k;
}

export function insertAfter(s: Score, id: string): string {
  const n = findNote(s.doc, id);
  if (!n) return id;
  let at: Element = n;
  while (at.nextElementSibling?.tagName === 'note' && kid(at.nextElementSibling, 'chord')) at = at.nextElementSibling;
  const c = n.cloneNode(true) as Element;
  drop(c, 'chord', 'tie', 'notations', 'beam', 'accidental');
  [...c.childNodes].filter((x) => x.nodeType === 8).forEach((x) => x.remove());
  let k = 1;
  while (findNote(s.doc, `e${k}`)) k++;
  c.setAttribute('id', `e${k}`);
  at.after(c);
  tidy(s.doc);
  return `e${k}`;
}

export function setKey(s: Score, fifths: number, respell = true) {
  for (const part of kids(s.doc.documentElement, 'part')) {
    for (const k of [...part.getElementsByTagName('key')]) { const f = kid(k, 'fifths'); if (f) f.textContent = String(fifths); drop(k, 'mode'); }
    if (!part.getElementsByTagName('key').length) {
      const m = kids(part, 'measure')[0];
      let a = kid(m, 'attributes');
      if (!a) { a = make(s.doc, 'attributes'); m.prepend(a); }
      const k = make(s.doc, 'key'); k.append(make(s.doc, 'fifths', fifths));
      a.insertBefore(k, [...a.children].find((c) => !['divisions'].includes(c.tagName)) ?? null);
    }
    // Las notas sin alteración escrita siguen a la nueva armadura
    if (respell) for (const n of part.getElementsByTagName('note')) {
      const p = kid(n, 'pitch');
      if (!p || kid(n, 'accidental')) continue;
      const step = LETTERS.indexOf(txt(p, 'step'));
      const old = s.measures[s.notes.find((x) => x.ids.includes(n.getAttribute('id') ?? ''))?.measure ?? 0]?.fifths ?? 0;
      if (num(txt(p, 'alter'), 0) !== keyAlter(step, old)) continue;
      kid(p, 'alter')?.remove();
      const a = keyAlter(step, fifths);
      if (a) kid(p, 'step')!.after(make(s.doc, 'alter', a));
    }
  }
  tidy(s.doc);
}
export function setTime(s: Score, beats: number, beatType: number) {
  for (const part of kids(s.doc.documentElement, 'part')) {
    let t: Element | undefined = part.getElementsByTagName('time')[0];
    if (!t) {
      const m = kids(part, 'measure')[0];
      let a = kid(m, 'attributes');
      if (!a) { a = make(s.doc, 'attributes'); m.prepend(a); }
      t = make(s.doc, 'time');
      a.insertBefore(t, [...a.children].find((c) => !['divisions', 'key'].includes(c.tagName)) ?? null);
    }
    t.replaceChildren(make(s.doc, 'beats', beats), make(s.doc, 'beat-type', beatType));
  }
  tidy(s.doc);
}
export function setTitle(s: Score, title: string) {
  const r = s.doc.documentElement;
  let w = kid(r, 'work');
  if (!w) { w = make(s.doc, 'work'); r.prepend(w); }
  let t = kid(w, 'work-title');
  if (!t) { t = make(s.doc, 'work-title'); w.append(t); }
  t.textContent = title;
}
export function setComposer(s: Score, name: string) {
  const r = s.doc.documentElement;
  let id = kid(r, 'identification');
  if (!id) { id = make(s.doc, 'identification'); const w = kid(r, 'movement-title') ?? kid(r, 'movement-number') ?? kid(r, 'work'); if (w) w.after(id); else r.prepend(id); }
  let c = kids(id, 'creator').find((x) => x.getAttribute('type') === 'composer');
  if (!name) { c?.remove(); return; }
  if (!c) { c = make(s.doc, 'creator'); c.setAttribute('type', 'composer'); id.prepend(c); }
  c.textContent = name;
}
export function setTempo(s: Score, bpm: number) {
  const m = kids(kids(s.doc.documentElement, 'part')[0], 'measure')[0];
  s.doc.querySelectorAll('direction').forEach((d) => { if (d.querySelector('metronome')) d.remove(); });
  s.doc.querySelectorAll('sound[tempo]').forEach((d) => d.removeAttribute('tempo'));
  const d = make(s.doc, 'direction'); d.setAttribute('placement', 'above');
  const dt = make(s.doc, 'direction-type'); const met = make(s.doc, 'metronome');
  met.append(make(s.doc, 'beat-unit', 'quarter'), make(s.doc, 'per-minute', bpm)); dt.append(met);
  const so = make(s.doc, 'sound'); so.setAttribute('tempo', String(bpm));
  d.append(dt, so);
  const a = kids(m, 'attributes').pop();
  if (a) a.after(d); else m.prepend(d);
}

/** Transpone todo por semitonos: notas, armaduras (también las de los cambios) y acordes cifrados. */
export function transpose(s: Score, semis: number) {
  const base = s.measures[0]?.fifths ?? 0;
  let to = base + semis * 7;
  while (to > 6) to -= 12;
  while (to < -6) to += 12;
  const move = (e: Element, step: string, alter: string, f: number) => {
    const at = kid(e, step); if (!at) return;
    const q = spell(midiOf({ step: LETTERS.indexOf(at.textContent!.trim()), alter: num(txt(e, alter), 0), octave: 4 }) + semis, f);
    at.textContent = LETTERS[q.step]; kid(e, alter)?.remove();
    if (q.alter) at.after(make(s.doc, alter, q.alter));
  };
  for (const part of kids(s.doc.documentElement, 'part')) {
    let f = to;
    for (const e of [...part.getElementsByTagName('*')]) {
      if (e.tagName === 'fifths') { f = num(e.textContent!.trim(), 0) + to - base; if (f > 7) f -= 12; if (f < -7) f += 12; e.textContent = String(f); }
      else if (e.tagName === 'root') move(e, 'root-step', 'root-alter', f);
      else if (e.tagName === 'bass') move(e, 'bass-step', 'bass-alter', f);
      else if (e.tagName === 'pitch') {
        const m = midiOf({ step: LETTERS.indexOf(txt(e, 'step')), alter: num(txt(e, 'alter'), 0), octave: num(txt(e, 'octave'), 4) }) + semis, q = spell(m, f);
        e.replaceChildren(make(s.doc, 'step', LETTERS[q.step]), ...(q.alter ? [make(s.doc, 'alter', q.alter)] : []), make(s.doc, 'octave', q.octave));
      }
    }
  }
  tidy(s.doc);
}
const KINDS: Record<string, string> = { major: '', minor: 'm', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', diminished: 'dim', 'diminished-seventh': 'dim7', augmented: 'aug', 'augmented-seventh': 'aug', 'half-diminished': 'm7b5', 'suspended-fourth': 'sus4', 'suspended-second': 'sus2', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9', 'major-ninth': 'maj7', 'minor-ninth': 'm7', 'dominant-11th': '7', 'dominant-13th': '7', 'major-minor': 'm', power: '5' };
/** Acordes cifrados de la partitura, un renglón cada cuatro compases, sin repetir el que ya suena. */
export function chordText(s: Score): string {
  const part = kids(s.doc.documentElement, 'part')[0], out: string[] = [];
  let last = '';
  kids(part, 'measure').forEach((m, i) => {
    const row = kids(m, 'harmony').flatMap((h) => {
      const r = kid(h, 'root'), k = txt(h, 'kind'); if (!r || k === 'none') return [];
      const alt = (n: number) => (n > 0 ? '#' : n < 0 ? 'b' : ''), t = txt(r, 'root-step') + alt(num(txt(r, 'root-alter'), 0)) + (KINDS[k] ?? ''), again = t === last;
      last = t; return again ? [] : [t];
    });
    out[i >> 2] = [out[i >> 2], ...row].filter(Boolean).join('  ');
  });
  return out.filter(Boolean).join('\n');
}

/** Deja una sola parte (por ejemplo, la voz de violín de una partitura con piano). */
export function onlyPart(s: Score, index: number): Document {
  const doc = s.doc.cloneNode(true) as Document;
  const parts = kids(doc.documentElement, 'part');
  parts.forEach((p, i) => { if (i !== index) p.remove(); });
  const id = parts[index]?.getAttribute('id');
  doc.querySelectorAll('part-list > *').forEach((p) => { if (p.getAttribute('id') !== id) p.remove(); });
  return doc;
}

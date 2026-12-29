// Une las hojas de una misma partitura, leídas por separado, en un solo MusicXML.
import { parseXml, xmlOf } from './score';

export interface Sheet { xml: string; /** foto de la que salió; sin valor, las notas ya dicen la suya */ photo?: number }

const kids = (e: Element, tag: string) => [...e.children].filter((c) => c.tagName === tag);
const kid = (e: Element, tag: string) => kids(e, tag)[0] ?? null;
const int = (e: Element | null | undefined) => Math.round(Number(e?.textContent)) || 0;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const el = (doc: Document, tag: string, text?: string | number) => { const e = doc.createElement(tag); if (text !== undefined) e.textContent = String(text); return e; };
const staves = (p: Element) => Math.max(1, ...[...p.querySelectorAll('attributes > staves')].map(int));
const lengthOf = (m: Element) => { let t = 0, end = 0; for (const e of m.children) { const d = int(kid(e, 'duration')); if (e.tagName === 'backup') t -= d; else if (e.tagName === 'forward' || (e.tagName === 'note' && !kid(e, 'chord'))) t += d; end = Math.max(end, t); } return end; };

/** Escribe todas las duraciones de una parte con las mismas divisiones por negra. */
function rescale(part: Element, to: number) {
  let div = 1;
  for (const m of kids(part, 'measure')) for (const e of [...m.children]) {
    const d = e.tagName === 'attributes' ? kid(e, 'divisions') : null;
    if (d) { div = int(d) || 1; d.remove(); if (!e.children.length) e.remove(); }
    else e.querySelectorAll('duration, offset').forEach((x) => { x.textContent = String(Math.round((Number(x.textContent) * to) / div)); });
  }
}
/** Compás de silencio, para las partes que descansan mientras otras tocan. */
function silence(doc: Document, len: number, n: number): Element {
  const m = el(doc, 'measure');
  for (let s = 1; s <= n; s++) {
    if (s > 1) { const b = el(doc, 'backup'); b.append(el(doc, 'duration', len)); m.append(b); }
    const x = el(doc, 'note'), r = el(doc, 'rest');
    r.setAttribute('measure', 'yes');
    x.append(r, el(doc, 'duration', len), el(doc, 'voice', s === 1 ? 1 : 5));
    if (n > 1) x.append(el(doc, 'staff', s));
    m.append(x);
  }
  return m;
}
/** Clave, armadura y compás vigentes al final de una parte. */
function state(part: Element) {
  const s = { key: '', time: '', clefs: new Map<string, string>() };
  part.querySelectorAll('attributes').forEach((a) => {
    for (const c of a.children) {
      if (c.tagName === 'key') s.key = kid(c, 'fifths')?.textContent?.trim() ?? s.key;
      if (c.tagName === 'time') s.time = timeOf(c);
      if (c.tagName === 'clef') s.clefs.set(c.getAttribute('number') ?? '1', clefOf(c));
    }
  });
  return s;
}
const timeOf = (t: Element) => `${kid(t, 'beats')?.textContent?.trim()}/${kid(t, 'beat-type')?.textContent?.trim()}`;
const clefOf = (c: Element) => ['sign', 'line', 'clef-octave-change'].map((t) => kid(c, t)?.textContent?.trim() ?? '').join('/');

const slur = (n: Element, type: string) => [...n.querySelectorAll('notations > slur')].find((x) => x.getAttribute('type') === type);
const pitch = (n: Element) => ['step', 'alter', 'octave'].map((t) => n.querySelector(`pitch > ${t}`)?.textContent?.trim() || '0').join('/');
const place = (n: Element) => `${kid(n, 'staff')?.textContent ?? '1'}/${kid(n, 'voice')?.textContent ?? '1'}`;
/** Una nota ligada que cruza de una hoja a otra: el lector solo ve un arco que empieza y otro que acaba. */
function tieAcross(last: Element | undefined, first: Element | undefined) {
  if (!last || !first) return;
  const end = new Map<string, Element[]>(), done = new Set<string>();
  const chords = (m: Element, fn: (place: string, chord: Element[]) => void) => { let c: Element[] = []; for (const n of [...kids(m, 'note'), null]) { if (n && kid(n, 'chord')) { c.push(n); continue; } if (c.length) fn(place(c[0]), c); c = n ? [n] : []; } };
  chords(last, (p, c) => end.set(p, c));
  chords(first, (p, c) => {
    if (done.has(p)) return;
    done.add(p);
    const a = end.get(p) ?? [];
    if (!a.some((x) => slur(x, 'start') && c.some((y) => slur(y, 'stop') && pitch(x) === pitch(y)))) return;
    for (const [n, type] of [...a.map((x) => [x, 'start'] as const), ...c.map((x) => [x, 'stop'] as const)]) {
      if (!(type === 'start' ? c : a).some((o) => pitch(o) === pitch(n))) continue;
      slur(n, type)?.remove();
      const doc = n.ownerDocument, tie = el(doc, 'tie'), tied = el(doc, 'tied');
      tie.setAttribute('type', type); tied.setAttribute('type', type);
      kid(n, 'duration')?.after(tie);
      let box = kid(n, 'notations');
      if (!box) { box = el(doc, 'notations'); const ly = kid(n, 'lyric'); if (ly) ly.before(box); else n.append(box); }
      box.prepend(tied);
    }
  });
}

export function joinSheets(sheets: Sheet[]): string {
  const docs = sheets.map((s) => {
    const doc = parseXml(s.xml);
    if (s.photo) doc.querySelectorAll('note').forEach((n) => n.childNodes.forEach((c) => { if (c.nodeType !== 8) return; const q = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(c.textContent ?? ''); if (q) c.textContent = `${q[1]}, ${q[2]}, ${s.photo}`; }));
    return doc;
  });
  const base = docs[0], root = base.documentElement;
  if (docs.length === 1) return xmlOf({ doc: base });
  let div = 1;
  for (const d of docs) d.querySelectorAll('divisions').forEach((x) => { const v = int(x) || 1; div = (div * v) / gcd(div, v); });
  for (const d of docs) for (const p of kids(d.documentElement, 'part')) rescale(p, div);
  const parts = kids(root, 'part'), list = kid(root, 'part-list')!;

  /** Deja todas las partes con los mismos compases. */
  function level() {
    const n = Math.max(...parts.map((p) => kids(p, 'measure').length));
    const model = parts.map((p) => kids(p, 'measure')).find((m) => m.length === n)!;
    for (const p of parts) for (let i = kids(p, 'measure').length; i < n; i++) p.append(silence(base, lengthOf(model[i]) || div * 4, staves(p)));
  }
  for (const d of docs.slice(1)) {
    d.querySelectorAll('note[id]').forEach((n) => n.removeAttribute('id')); // se numeran otra vez al leer la partitura entera
    level();
    const free = new Set(parts), before = kids(parts[0], 'measure').map((m) => lengthOf(m) || div * 4);
    const incoming = kids(d.documentElement, 'part');
    // primero se emparejan las partes con el mismo número de pentagramas
    const pair = new Map<Element, Element>();
    for (const same of [true, false]) for (const p of incoming) {
      if (pair.has(p)) continue;
      const to = [...free].find((x) => !same || staves(x) === staves(p));
      if (to) { pair.set(p, to); free.delete(to); }
    }
    for (const p of incoming) {
      let to = pair.get(p);
      if (!to) {
        // una parte que aparece en esta hoja descansa en las anteriores
        const id = `P${parts.length + 1}x`, sp = el(base, 'score-part');
        sp.setAttribute('id', id); sp.append(el(base, 'part-name', '')); list.append(sp);
        to = el(base, 'part'); to.setAttribute('id', id);
        for (const len of before) to.append(silence(base, len, staves(p)));
        parts[parts.length - 1].after(to); parts.push(to);
      }
      const now = state(to), had = staves(to), want = staves(p), ms = kids(p, 'measure'), last = kids(to, 'measure').pop();
      ms[0]?.removeAttribute('implicit');
      // al empezar la hoja se vuelve a escribir la clave y la armadura: solo cuentan si cambian
      let started = false;
      for (const e of ms[0] ? [...ms[0].children] : []) {
        if (e.tagName === 'note') started = true;
        if (e.tagName !== 'attributes' || started) continue;
        for (const c of [...e.children]) {
          const same = c.tagName === 'key' ? kid(c, 'fifths')?.textContent?.trim() === now.key : c.tagName === 'time' ? timeOf(c) === now.time : c.tagName === 'clef' ? clefOf(c) === now.clefs.get(c.getAttribute('number') ?? '1') : c.tagName === 'staves';
          if (same) c.remove();
        }
        if (!e.children.length) e.remove();
      }
      if (want > had) {
        const a = kid(kids(to, 'measure')[0], 'attributes'), at = a && (kids(a, 'time').pop() ?? kid(a, 'key')), n = el(base, 'staves', want);
        if (a) { kid(a, 'staves')?.remove(); if (at) at.after(n); else a.prepend(n); }
      }
      const moved = ms.map((m) => base.importNode(m, true));
      to.append(...moved);
      tieAcross(last, moved[0]);
    }
  }
  level();
  for (const p of parts) {
    const ms = kids(p, 'measure'), from = ms[0].getAttribute('number') === '0' ? 0 : 1;
    ms.forEach((m, i) => m.setAttribute('number', String(from + i)));
    let a = kid(ms[0], 'attributes');
    if (!a) { a = el(base, 'attributes'); ms[0].prepend(a); }
    a.prepend(el(base, 'divisions', div));
  }
  return xmlOf({ doc: base });
}

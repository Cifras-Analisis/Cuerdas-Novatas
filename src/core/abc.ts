// Lee ABC, la notación de texto de la música tradicional (thesession.org, abcnotation.com), y la pasa a partitura.
import { DIV } from './dsl';
import { keyAlter, LETTERS, midiOf, type Spelled } from './music';
import { writeXml, type Hit, type HitBar } from './tab';
import { tr } from '../i18n';

const MODE: [RegExp, number, string][] = [[/^mix/, -1, 'mixolydian'], [/^dor/, -2, 'dorian'], [/^phr/, -4, 'phrygian'], [/^loc/, -5, 'locrian'], [/^lyd/, 1, 'lydian'], [/^(?:m(?!a)|min|aeo)/, -3, 'minor']];
const TONIC: Record<string, number> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
export function readKey(k: string): { fifths: number; mode: string } {
  const m = /^\s*([A-G])([#b]?)\s*([A-Za-z]*)/.exec(k);
  if (!m) return { fifths: /^\s*H[Pp]/.test(k) ? 2 : 0, mode: 'major' };
  const md = MODE.find(([r]) => r.test(m[3].toLowerCase()));
  let f = TONIC[m[1]] + (m[2] === '#' ? 7 : m[2] === 'b' ? -7 : 0) + (md?.[1] ?? 0);
  if (f > 7) f -= 12; if (f < -7) f += 12;
  return { fifths: f, mode: md?.[2] ?? 'major' };
}
const meter = (s: string): [number, number] | null => { const t = s.trim(); if (/^C\|/.test(t)) return [2, 2]; if (/^C/.test(t)) return [4, 4]; const m = /^(\d+)\s*\/\s*(\d+)/.exec(t); return m && Number(m[1]) && [1, 2, 4, 8, 16].includes(Number(m[2])) ? [Number(m[1]), Number(m[2])] : null; };
const frac = (s: string) => { const m = /^(\d*)(\/*)(\d*)$/.exec(s); if (!m) return 1; const n = Number(m[1] || 1); return m[2] ? n / (m[3] ? Number(m[3]) || 1 : 2 ** m[2].length) : n; };

export function abcToXml(src: string, o: { title?: string; composer?: string; meter?: string; key?: string; tempo?: number } = {}): { xml: string; title: string; composer: string } {
  if (src.length > 200000) throw new Error(tr('El texto es demasiado largo para ser una melodía ABC.'));
  let title = o.title ?? '', composer = o.composer ?? '', time = meter(o.meter ?? '') ?? [4, 4], unit = 0, tempo = o.tempo ?? 0, body = '', keyed = !!o.key;
  let key = readKey(o.key ?? 'C');
  const first = key;
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const l = raw.replace(/(^|[^\\])%.*$/, '$1'), h = /^([A-Za-z]):\s*(.*)$/.exec(l.trim());
    if (h && !/^[|:]/.test(l.trim())) {
      const [, f, v] = h;
      // solo la primera melodía del texto y solo su primera voz
      if (f === 'X' && body.trim()) break;
      if (f === 'V' && body.trim() && !/^1\b/.test(v)) break;
      if (body.trim() && 'KML'.includes(f)) body += `[${f}:${v}]`;
      else if (f === 'T') title ||= v.trim(); else if (f === 'C') composer ||= v.trim();
      else if (f === 'M') time = meter(v) ?? time; else if (f === 'L') unit = frac(v.replace(/\s/g, ''));
      else if (f === 'Q') { const q = /(?:(\d+)\/(\d+)\s*=\s*)?(\d{2,3})/.exec(v); if (q) tempo = Number(q[3]) * (q[1] ? (Number(q[1]) / Number(q[2])) * 4 : 1); }
      else if (f === 'K') { key = readKey(v); Object.assign(first, key); keyed = true; }
      continue;
    }
    if (keyed && l.trim()) body += `${l.replace(/\\\s*$/, '')} `;
  }
  if (!unit) unit = time[0] / time[1] < 0.75 ? 1 / 16 : 1 / 8;
  const bars: HitBar[] = [];
  let hits: Hit[] = [], at = 0, acc = new Map<string, number>(), open = false, ending = '', chord = '', broken = 0, tup = { left: 0, k: 1 }, tie = new Set<number>(), lastHit = null as { h: Hit; from: number } | null;
  const full = () => (time[0] * 4 * DIV) / time[1];
  const close = (rep: boolean) => {
    if (at > 0.01) { const len = Math.round(at); bars.push({ hits: hits.map((h) => ({ ...h, at: Math.round(h.at), dur: Math.max(1, Math.round(h.at + h.dur!) - Math.round(h.at)) })), beats: time[0], beatType: time[1], fifths: key.fifths, ...(len === full() ? {} : { len }), ...(open ? { open } : {}), ...(rep ? { close: 2 } : {}), ...(ending ? { ending } : {}) }); open = false; } else if (rep && bars.length) bars[bars.length - 1].close = 2;
    hits = []; at = 0; acc = new Map(); lastHit = null;
  };
  const add = (notes: Hit['notes'], len: number) => {
    let d = len * unit * 4 * DIV;
    if (tup.left > 0) { d *= tup.k; tup.left--; }
    // «a>b» alarga la primera y acorta la segunda
    if (broken) { d *= broken > 0 ? 2 ** -broken : 2 - 2 ** broken; broken = 0; }
    const h: Hit = { at, dur: d, notes, ...(chord ? { chord } : {}) };
    if (notes.length) { hits.push(h); chord = ''; }
    lastHit = { h, from: d }; at += d;
  };
  const pitch = (a: string, n: string, oct: string): Hit['notes'][number] => {
    const step = LETTERS.indexOf(n.toUpperCase()), octave = (n >= 'a' ? 5 : 4) + (oct.match(/'/g)?.length ?? 0) - (oct.match(/,/g)?.length ?? 0), k = `${step}/${octave}`;
    if (a) acc.set(k, a === '=' ? 0 : (a[0] === '^' ? 1 : -1) * a.length);
    const sp: Spelled = { step, alter: acc.get(k) ?? keyAlter(step, key.fifths), octave }, midi = midiOf(sp), hold = tie.has(midi);
    return { midi, sp, ...(hold ? { hold } : {}) };
  };
  const re = /"([^"]*)"|\{[^}]*\}|![A-Za-z0-9<>.()+]{1,20}!|\[([KMLV]):([^\]]*)\]|(:*\|+[\]:]*:*|::|\[\||:\])\s*(?:\[?(\d(?:[,-]\d)*))?|\[(\d(?:[,-]\d)*)|\((\d)(?::(\d*))?(?::(\d*))?|\[((?:[\^_=]*[A-Ga-g][,']*\d*\/*\d*)+)\](\d*\/*\d*)|([\^_=]*)([A-Ga-g])([,']*)(\d*\/*\d*)|([zxZ])(\d*\/*\d*)|([<>]+)|-|&[^|]*|./gs;
  for (const m of body.matchAll(re)) {
    if (m[1] !== undefined) { if (/^[A-G]/.test(m[1])) chord = m[1].split(/[\s(]/)[0]; }
    else if (m[2]) { if (m[2] === 'K') key = readKey(m[3]); else if (m[2] === 'M') time = meter(m[3]) ?? time; else if (m[2] === 'L') unit = frac(m[3].trim()); }
    else if (m[4]) {
      const b = m[4], rep = b.startsWith(':');
      close(rep);
      if (/:$/.test(b) && b.length > 1) open = true;
      if (rep || /\|\||\|\]|:$/.test(b)) ending = '';
      if (m[5]) ending = m[5].replace('-', ',');
    } else if (m[6]) ending = m[6].replace('-', ',');
    else if (m[7]) { const p = Number(m[7]), q = Number(m[8]) || ({ 2: 3, 3: 2, 4: 3, 6: 2, 8: 3 } as Record<number, number>)[p] || (time[1] === 8 && time[0] % 3 === 0 ? 3 : 2); tup = { left: Number(m[9]) || p, k: q / p }; }
    else if (m[10]) { const ns = [...m[10].matchAll(/([\^_=]*)([A-Ga-g])([,']*)(\d*\/*\d*)/g)]; add(ns.map((n) => pitch(n[1], n[2], n[3])).sort((a, b) => a.midi - b.midi), frac(ns[0][4]) * frac(m[11])); tie = new Set(); }
    else if (m[13]) { add([pitch(m[12], m[13], m[14])], frac(m[15])); tie = new Set(); }
    else if (m[16]) { if (m[16] === 'Z') { for (let i = 0; i < Math.min(64, frac(m[17])); i++) { at = full(); close(false); } } else add([], frac(m[17])); tie = new Set(); }
    else if (m[18] && lastHit) { const n = m[18].length, up = m[18][0] === '>', d = lastHit.from * (up ? 2 - 2 ** -n : 2 ** -n); at += d - lastHit.h.dur!; lastHit.h.dur = d; broken = up ? n : -n; }
    else if (m[0] === '-' && lastHit) tie = new Set(lastHit.h.notes.map((x) => x.midi));
  }
  close(false);
  if (!bars.some((b) => b.hits.length)) throw new Error(tr('No encontré notas en el texto ABC.'));
  // un compás corto junto a una repetición completa al siguiente; los demás se rellenan con silencio
  return { xml: writeXml(bars, { title: title || tr('Melodía'), composer, tempo: Math.round(tempo) || 100, fifths: bars[0].fifths, strings: [], mode: first.mode }), title: title || tr('Melodía'), composer };
}
/** ¿Parece ABC? Necesita la tonalidad y alguna barra. */
export const isAbc = (t: string) => /^K:\s*[A-GHn]/m.test(t) && /^[XTML]:/m.test(t) && t.includes('|');

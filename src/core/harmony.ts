// Acordes por su nombre: leerlos en un texto, deducir la tonalidad, cambiar de tono y ajustar una canción a una voz.
import { shapes, type Shape } from './chords';
import { instrument, type Instrument } from './instruments';
import { CHORDS, majorFifths, mod, nameOf, spell, type NameSystem } from './music';
import { tr } from '../i18n';

export interface Chord { root: number; /** lo que sigue a la nota: «m7», «sus4»… */ suffix: string; /** nota del bajo en «G/B» */ bass?: number }
export interface Key { root: number; minor: boolean }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };
const ROOT = '(DO|RE|MI|FA|SOL|LA|SI|Do|Re|Mi|Fa|Sol|La|Si|[A-G])([#b♯♭]?)';
const SUFFIX = '((?:maj|Maj|MAJ|min|dim|aug|sus|add|mi(?!n)|m|M|[°ºøΔ+\\-]|[#b♯♭]?(?:13|11|10|9|7|6|5|4|2)|[()])*)';
const CHORD = new RegExp(`^${ROOT}${SUFFIX}(?:/${ROOT})?$`);
const pc = (n: string, a: string) => mod(PC[n] ?? PC[n.toLowerCase()], 12) + (a === '#' || a === '♯' ? 1 : a === 'b' || a === '♭' ? -1 : 0);

/** «Am7», «Lam7», «SOL», «D/F#»… o null si no es un acorde. */
export function readChord(t: string): Chord | null {
  const m = CHORD.exec(t);
  if (!m) return null;
  const c: Chord = { root: mod(pc(m[1], m[2]), 12), suffix: m[3] };
  if (m[4]) c.bass = mod(pc(m[4], m[5]), 12);
  return c;
}
export const isMinor = (c: Chord) => /^(m(?!aj)|min|mi|-)/.test(c.suffix);
/** Tipo del diccionario de acordes que mejor lo representa. */
export function kindOf(c: Chord): string {
  const s = c.suffix.replace(/[()]/g, '').replace(/^(min|mi|-)/, 'm').replace(/^(Maj|MAJ|M(?=7)|Δ)/, 'maj').replace(/♭/g, 'b').replace(/♯/g, '#');
  const exact = CHORDS.find((x) => x.suffix === s);
  if (exact) return exact.id;
  if (/^(dim7|[°º]7)$/.test(s)) return 'dim7';
  if (/^(m7b5|ø7?)$/.test(s)) return 'm7b5';
  if (/^(dim|[°º])/.test(s)) return 'dim';
  if (/^(aug|\+|#5)/.test(s)) return 'aug';
  if (/^sus2/.test(s)) return 'sus2';
  if (/sus/.test(s)) return 'sus4';
  if (/^maj/.test(s)) return 'maj7';
  if (/^m/.test(s)) return /7|9|11/.test(s) ? 'm7' : 'm';
  if (/^add/.test(s) || s === '2') return 'add9';
  return /^(7|9|11|13)/.test(s) ? '7' : /^6/.test(s) ? '6' : 'M';
}
export const moveChord = (c: Chord, semis: number): Chord => ({ ...c, root: mod(c.root + semis, 12), ...(c.bass === undefined ? {} : { bass: mod(c.bass + semis, 12) }) });
export const fifthsOf = (k: Key) => { const f = majorFifths(k.minor ? k.root + 3 : k.root); return f; };
const note = (p: number, fifths: number, system: NameSystem) => nameOf(spell(60 + p, fifths), { system }).replace('♯', '#').replace('♭', 'b');
/** Nombre del acorde con las alteraciones de la tonalidad. */
export const writeChord = (c: Chord, key: Key, system: NameSystem = 'letras') => { const f = fifthsOf(key); return note(c.root, f, system) + c.suffix + (c.bass === undefined ? '' : `/${note(c.bass, f, system)}`); };
export const keyText = (k: Key, system: NameSystem) => `${note(k.root, fifthsOf(k), system)} ${k.minor ? 'menor' : 'mayor'}`;

const SCALE = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10] };
/** Acordes propios de una tonalidad, con su grado. En menor, el quinto se usa mayor. */
export function family(k: Key): { degree: string; chord: Chord }[] {
  const q = k.minor ? ['m', 'dim', '', 'm', '', '', ''] : ['', 'm', 'm', '', '', 'm', 'dim'];
  const d = k.minor ? ['i', 'ii°', 'III', 'iv', 'V', 'VI', 'VII'] : ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
  return SCALE[k.minor ? 'menor' : 'mayor'].map((s, i) => ({ degree: d[i], chord: { root: mod(k.root + s, 12), suffix: q[i] } }));
}
const ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const ROMAN_MINOR = ['I', '♭II', 'II', 'III', '♯III', 'IV', '♯IV', 'V', 'VI', '♯VI', 'VII', '♯VII'];
/** Grado de un acorde: mayúscula mayor, minúscula menor. */
export function degree(c: Chord, k: Key): string {
  const r = (k.minor ? ROMAN_MINOR : ROMAN)[mod(c.root - k.root, 12)], kind = kindOf(c);
  return kind.startsWith('m') && kind !== 'maj7' ? r.toLowerCase() : kind.startsWith('dim') ? `${r.toLowerCase()}°` : r;
}
/** Tonalidad más probable de una serie de acordes. */
export function guessKey(list: Chord[]): Key {
  let best: Key = { root: list[0]?.root ?? 0, minor: list[0] ? isMinor(list[0]) : false }, top = -Infinity;
  for (const minor of [false, true]) for (let root = 0; root < 12; root++) {
    const k = { root, minor }, fam = family(k), first = list[0], last = list[list.length - 1];
    let s = 0;
    list.forEach((c) => {
      const f = fam.find((x) => x.chord.root === c.root), min = kindOf(c).startsWith('m') && kindOf(c) !== 'maj7', dim = kindOf(c).startsWith('dim') || kindOf(c) === 'm7b5';
      if (f && (f.chord.suffix === 'dim' ? dim : f.chord.suffix === 'm' ? min : !min && !dim)) s += 1;
      else if (minor && min && c.root === mod(root + 7, 12)) s += 0.8; // quinto menor
      else if (!minor && !min && !dim && (c.root === mod(root + 10, 12) || c.root === mod(root + 2, 12))) s += 0.35; // VII bemol y dominante de la dominante
      else s -= 0.6;
      // una séptima de dominante señala su tónica
      if (c.suffix === '7' && mod(c.root + 5, 12) === root) s += 0.6;
    });
    s /= Math.max(1, list.length);
    const home = (c?: Chord) => !!c && c.root === root && isMinor(c) === minor;
    if (home(first)) s += 0.22;
    if (home(last)) s += 0.16;
    if (list.some(home)) s += 0.3;
    if (s > top + 1e-9) { top = s; best = k; }
  }
  return best;
}

// ───── Texto con letra y acordes ─────
const MARK = /^(\||\|\||\|:|:\||[-–—.,:/%*]+|\(?[x×]\d+\)?|\d+[x×]|N\.?C\.?|\(|\)|[^\s:]{2,}:)$/i;
const strip = (t: string) => /^(\(*)(.*?)([).,|]*)$/.exec(t)!;
export const lineChords = (line: string) => {
  const words = line.match(/\S+/g) ?? [];
  let n = 0;
  for (const w of words) { const m = strip(w); if (readChord(w) || (m[2] && readChord(m[2])) || w.split(/[-–|]/).filter(Boolean).every((x) => readChord(x))) n++; else if (!MARK.test(w)) return false; }
  return n > 0;
};
const TOKEN = /[^\s|–\-,()[\]]+(?:-(?=\d|$|\s))?/g;
/** Recorre los acordes de un texto. En una línea de letra solo cuentan los que van entre corchetes. */
function eachChord(text: string, fn: (c: Chord) => string): string {
  return text.split('\n').map((line) => {
    if (!lineChords(line)) return line.replace(/\[([^\]\s]+)\]/g, (all, t: string) => { const c = readChord(t); return c ? `[${fn(c)}]` : all; });
    // los acordes van encima de una sílaba: se conserva la columna de cada uno
    let out = '', at = 0;
    for (const m of line.matchAll(TOKEN)) {
      const c = readChord(m[0]);
      if (!c) continue;
      const gap = line.slice(at, m.index), want = m.index - out.length;
      out += /^\s*$/.test(gap) ? ' '.repeat(Math.max(out && gap ? 1 : 0, want)) : gap;
      out += fn(c); at = m.index + m[0].length;
    }
    return out + line.slice(at);
  }).join('\n');
}
export interface ChordSpan { at: number; text: string; chord: Chord }
/** Acordes de una línea, con su columna. */
export function spans(line: string): ChordSpan[] {
  return [...line.matchAll(TOKEN)].flatMap((m) => { const chord = readChord(m[0]); return chord ? [{ at: m.index, text: m[0], chord }] : []; });
}
export function chordsIn(text: string): Chord[] { const out: Chord[] = []; eachChord(text, (c) => { out.push(c); return ''; }); return out; }
export const moveText = (text: string, semis: number, key: Key, system: NameSystem) => { const k = { ...key, root: mod(key.root + semis, 12) }; return eachChord(text, (c) => writeChord(moveChord(c, semis), k, system)); };
/** Sin repetidos, en el orden en que aparecen. */
export const unique = (list: Chord[]) => list.filter((c, i) => list.findIndex((x) => x.root === c.root && x.suffix === c.suffix && x.bass === c.bass) === i);
export const shapeOf = (ins: Instrument, c: Chord): Shape => shapes(ins, c.root, kindOf(c))[0];

/** Dificultad de tocar un acorde: al aire es fácil; con cejilla, no. */
export function effort(ins: Instrument, c: Chord): number {
  const s = shapeOf(ins, c), on = s.frets.filter((f) => f > 0);
  return s.barre && s.barre.to - s.barre.from > 1 ? 3 : on.length && Math.min(...on) > 3 ? 2.5 : 0.6 + 0.15 * on.length;
}
export interface Capo { fret: number; chords: Chord[]; cost: number }
/** Posiciones del capo para que `list` suene igual con acordes más fáciles, de la más cómoda a la menos cómoda. */
export function capos(list: Chord[], ins = instrument('guitarra')): Capo[] {
  const u = unique(list);
  return Array.from({ length: 8 }, (_, fret) => { const chords = u.map((c) => moveChord(c, -fret)); return { fret, chords, cost: chords.reduce((a, c) => a + effort(ins, c), 0) / Math.max(1, u.length) + fret * 0.06 }; }).sort((a, b) => a.cost - b.cost);
}

// ───── Voz ─────
export interface Span { lo: number; hi: number }
export interface Fit { /** semitonos que se mueven los acordes, de -6 a 6 */ semis: number; /** octava en que canta esta persona respecto a la melodía escrita */ octave: number; /** semitonos libres (o que faltan, si es negativo) arriba y abajo */ above: number; below: number; cost: number }
/** Tonos posibles para que una voz cante una melodía, del más cómodo al menos cómodo. */
export function fitVoice(song: Span, voice: Span): Fit[] {
  const out: Fit[] = [];
  for (let semis = -6; semis <= 6; semis++) {
    let best: Fit | null = null;
    for (const octave of [0, -12, 12, -24, 24]) {
      const above = voice.hi - (song.hi + semis + octave), below = song.lo + semis + octave - voice.lo;
      // se deja un tono de reserva arriba: ahí es donde la voz se cansa
      const cost = Math.abs(semis) * 0.5 + Math.max(0, 2 - above) * 1.2 + Math.max(0, 1 - below) * 0.8 + (above < 0 ? 6 - above * 3 : 0) + (below < 0 ? 6 - below * 2 : 0) + (octave ? 0.2 : 0) + (semis === -6 ? 0.1 : 0);
      if (!best || cost < best.cost) best = { semis, octave, above, below, cost };
    }
    out.push(best!);
  }
  return out.sort((a, b) => a.cost - b.cost);
}
/** «dos tonos y medio», «un semitono»… */
export function distance(semis: number): string {
  const n = Math.abs(semis), t = n >> 1;
  if (n === 1) return tr('un semitono');
  return `${t === 1 ? tr('un tono') : tr`${['', tr('un'), tr('dos'), tr('tres'), tr('cuatro'), tr('cinco'), tr('seis')][t]} tonos`}${n % 2 ? tr(' y medio') : ''}`;
}

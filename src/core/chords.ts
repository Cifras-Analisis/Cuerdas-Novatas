// Posiciones de acordes: formas conocidas de guitarra y buscador para cualquier instrumento de trastes.
import { CHORDS, mod } from './music';
import type { Instrument } from './instruments';

/** Un valor por cuerda, de la más grave a la más aguda; -1 no se toca. */
export interface Shape { frets: number[]; fingers: number[]; barre?: { fret: number; from: number; to: number } }

const G = (frets: string, fingers: string): Shape => {
  const f = [...frets].map((c) => (c === 'x' ? -1 : parseInt(c, 16))), g = [...fingers].map(Number);
  const s: Shape = { frets: f, fingers: g };
  const b = barreOf(f, g);
  if (b) s.barre = b;
  return s;
};
function barreOf(frets: number[], fingers: number[]) {
  const on = fingers.map((g, i) => (g === 1 && frets[i] > 0 ? i : -1)).filter((i) => i >= 0);
  return on.length > 1 && on.every((i) => frets[i] === frets[on[0]]) ? { fret: frets[on[0]], from: on[0], to: on[on.length - 1] } : undefined;
}
/** Formas habituales en guitarra (raíz en semitonos desde Do + tipo). */
const GUITAR: Record<string, Shape[]> = {
  '0M': [G('x32010', '032010'), G('x35553', '012341'), G('8aa988', '134211')], '0m': [G('x35543', '013421')], '07': [G('x32310', '032410')], '0maj7': [G('x32000', '032000')],
  '2M': [G('xx0232', '000132'), G('x57775', '012341')], '2m': [G('xx0231', '000231'), G('x57765', '013421')], '27': [G('xx0212', '000213')], '2m7': [G('xx0211', '000211')], '2maj7': [G('xx0222', '000111')], '2sus4': [G('xx0233', '000134')], '2sus2': [G('xx0230', '000130')],
  '4M': [G('022100', '023100')], '4m': [G('022000', '023000')], '47': [G('020100', '020100')], '4m7': [G('020000', '020000')], '4sus4': [G('022200', '023400')],
  '5M': [G('133211', '134211'), G('xx3211', '003211')], '5m': [G('133111', '134111')], '5maj7': [G('xx3210', '003210')], '57': [G('131211', '131211')],
  '7M': [G('320003', '210003'), G('355433', '134211')], '7m': [G('355333', '134111')], '77': [G('320001', '320001')], '7maj7': [G('320002', '320001')],
  '9M': [G('x02220', '001230'), G('577655', '134211')], '9m': [G('x02210', '002310'), G('577555', '134111')], '97': [G('x02020', '001020')], '9m7': [G('x02010', '002010')], '9maj7': [G('x02120', '002130')], '9sus4': [G('x02230', '001240')], '9sus2': [G('x02200', '001200')],
  '10M': [G('x13331', '012341')], '11M': [G('x24442', '012341')], '11m': [G('x24432', '013421')], '117': [G('x21202', '021304')], '6m': [G('244222', '134111')], '6M': [G('244322', '134211')],
};

/** Asigna dedos: del traste más bajo al más alto, con cejilla si faltan dedos. */
function fingersFor(frets: number[]): number[] | null {
  const on = frets.map((f, i) => ({ f, i })).filter((x) => x.f > 0).sort((a, b) => a.f - b.f || a.i - b.i);
  const out = frets.map(() => 0);
  if (!on.length) return out;
  const lo = on[0].f, low = on.filter((x) => x.f === lo);
  // la cejilla tapa todo lo que queda entre sus extremos: no puede haber cuerdas al aire ahí
  const canBar = low.length > 1 && frets.every((f, i) => i < low[0].i || f !== 0);
  let next = 1, rest = on;
  if (on.length > 4 || (canBar && low.length > 2)) {
    if (!canBar) return null;
    low.forEach((x) => { out[x.i] = 1; }); rest = on.filter((x) => x.f !== lo); next = 2;
  }
  if (rest.length > 5 - next) return null;
  rest.forEach((x, k) => {
    const room = 4 - (rest.length - k - 1), f = Math.min(Math.max(next, Math.min(x.f - lo + 1, room)), 4);
    out[x.i] = f; next = f + 1;
  });
  return out;
}

const cache = new Map<string, Shape[]>();
/** Posiciones de un acorde, de la más cómoda a la menos cómoda. */
export function shapes(ins: Instrument, root: number, chord: string): Shape[] {
  const key = `${ins.id}:${root}${chord}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const def = CHORDS.find((c) => c.id === chord)!, known = ins.id === 'guitarra' ? GUITAR[`${root}${chord}`] ?? [] : [];
  const pcs = def.steps.map((s) => mod(root + s, 12)), n = ins.strings.length, max = Math.min(12, ins.frets);
  const reentrant = ins.strings.some((m, i) => i > 0 && m < ins.strings[i - 1]);
  const found: { s: Shape; cost: number }[] = [];
  const need = new Set(n < pcs.length ? pcs.filter((_, i) => i !== 2) : pcs);
  for (let base = 1; base <= max - 2; base++) {
    const opts = ins.strings.map((open) => [-1, ...[0, base, base + 1, base + 2, base + 3].filter((f) => f <= max && pcs.includes(mod(open + f, 12)))]);
    const cur: number[] = [];
    const walk = (i: number) => {
      if (i === n) {
        const first = cur.findIndex((f) => f >= 0);
        if (first < 0 || first > n - Math.min(n, 3) || cur.slice(first).includes(-1)) return;
        const have = new Set(cur.map((f, k) => (f < 0 ? -1 : mod(ins.strings[k] + f, 12))));
        if ([...need].some((p) => !have.has(p))) return;
        const bass = reentrant ? 0 : mod(ins.strings[first] + cur[first], 12) === mod(root, 12) ? 0 : 6;
        const on = cur.filter((f) => f > 0);
        if (on.length && Math.min(...on) !== base) return;
        const fingers = fingersFor(cur);
        if (!fingers) return;
        const span = on.length ? Math.max(...on) - base : 0;
        const s: Shape = { frets: [...cur], fingers }, b = barreOf(s.frets, fingers);
        if (b) s.barre = b;
        found.push({ s, cost: bass + first * 1.6 + base * 0.7 + span * 1.3 + new Set(fingers.filter(Boolean)).size * 0.6 + (b ? 2 : 0) });
        return;
      }
      for (const f of opts[i]) { cur.push(f); walk(i + 1); cur.pop(); }
    };
    walk(0);
  }
  found.sort((a, b) => a.cost - b.cost);
  const out = [...known], seen = new Set(out.map((s) => s.frets.join()));
  for (const { s } of found) { if (out.length >= 5) break; if (!seen.has(s.frets.join())) { seen.add(s.frets.join()); out.push(s); } }
  cache.set(key, out);
  return out;
}
export const shapeNotes = (ins: Instrument, s: Shape) => s.frets.map((f, i) => (f < 0 ? null : ins.strings[i] + f)).filter((m): m is number => m !== null);
/** «Am7» -> raíz y tipo. */
export function parseChord(t: string): { root: number; chord: string } {
  const m = /^([A-G])([#b]?)(.*)$/.exec(t)!;
  const root = mod([9, 11, 0, 2, 4, 5, 7][m[1].charCodeAt(0) - 65] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), 12);
  return { root, chord: CHORDS.find((c) => c.suffix === m[3])?.id ?? 'M' };
}

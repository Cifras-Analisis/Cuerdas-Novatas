// Preguntas de entrenamiento auditivo. Cada juego genera preguntas según el nivel.
import { CHORDS, INTERVALS, SCALES, mod } from './music';
import { songXml, type SongDef } from './dsl';
import { tr } from '../i18n';

export interface Ev { midi: number | number[]; at: number; dur: number; gain?: number }
export interface Answer { id: string; label: string; score?: SongDef }
export interface Question { seq: Ev[]; clicks?: { at: number; accent: 0 | 1 | 2 }[]; answers: Answer[]; ok: string; explain: string; /** para oír la opción elegida */ hear?: (id: string) => Ev[]; piano?: boolean }
export interface Game { id: string; title: string; text: string; icon: string; ask: string; levels: string[]; make: (level: number) => Question }

const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: T[]) => a[rnd(a.length)];
export const shuffle = <T>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = rnd(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };

const IV_LEVELS = [[3, 4, 7], [3, 4, 5, 7, 12], [1, 2, 3, 4, 5, 7, 12], [1, 2, 3, 4, 5, 7, 8, 9, 12], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
const CH_LEVELS = [['M', 'm'], ['M', 'm', 'dim'], ['M', 'm', 'dim', 'aug'], ['M', 'm', '7', 'maj7'], ['M', 'm', '7', 'm7', 'maj7', 'dim', 'aug', 'sus4']];
const SC_LEVELS = [['mayor', 'menor'], ['mayor', 'menor', 'armonica'], ['mayor', 'menor', 'pentamayor', 'pentamenor'], ['mayor', 'menor', 'dorica', 'mixolidia'], ['mayor', 'armonica', 'dorica', 'frigia', 'lidia', 'mixolidia', 'blues']];
const DEG = [tr('1 (tónica)'), '2', '3', '4', tr('5 (dominante)'), '6', tr('7 (sensible)')];
const DEG_LEVELS = [[0, 2, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5, 6]];
const CENTS = [45, 32, 24, 17, 12, 8, 5];
const PROGS: [string, number[]][] = [['I IV V I', [0, 3, 4, 0]], ['I V vi IV', [0, 4, 5, 3]], ['I vi IV V', [0, 5, 3, 4]], ['ii V I I', [1, 4, 0, 0]], ['vi IV I V', [5, 3, 0, 4]], ['I IV I V', [0, 3, 0, 4]], ['I iii IV V', [0, 2, 3, 4]]];
const MAJ = [0, 2, 4, 5, 7, 9, 11];
/** Tríada diatónica con el bajo una octava abajo y las voces juntas. */
const triad = (key: number, d: number) => {
  const n = [0, 2, 4].map((k) => MAJ[(d + k) % 7]);
  return [key - 12 + MAJ[d], ...n.map((x) => key + (x > 7 ? x - 12 : x) + (key < 58 ? 12 : 0)).sort((a, b) => a - b)];
};
const cadence = (key: number): Ev[] => [0, 3, 4, 0].map((d, i) => ({ midi: triad(key, d), at: i * 0.62, dur: 0.58 }));

const CELLS: string[][] = [['q', 'e e', 'h'], ['q', 'e e', 'h', 'rq'], ['q', 'e e', 'h', 'rq', 'q. e', 's s s s'], ['q', 'e e', 'rq', 'q. e', 'e s s', 's s e', 's s s s', 're e'], ['e e', 'e. s', 's s e', 'e s s', 's e s', 're e', 'q. e', 'et et et', 'q']];
const LEN: Record<string, number> = { h: 2, 'q.': 1.5, q: 1, 'e.': 0.75, e: 0.5, et: 1 / 3, s: 0.25 };
type Bar = string[];
const cellLen = (c: string) => c.split(' ').reduce((a, t) => a + LEN[t.replace('r', '')], 0);
function bar(level: number, beats: number): Bar {
  for (;;) { const out: Bar = []; let n = 0; while (n < beats - 1e-6) { const c = pick(CELLS[level].filter((x) => cellLen(x) <= beats - n + 1e-6)); out.push(c); n += cellLen(c); } if (!out[0].startsWith('r') && new Set(out).size > 1) return out; }
}
const barDsl = (b: Bar) => b.flatMap((c) => c.split(' ')).map((t) => (t.startsWith('r') ? `r${t.slice(1)}` : `B4${t}`)).join(' ') + ' |';
export const rhythmDef = (b: Bar[], beats: number): SongDef => ({ id: 'r', title: '', fifths: 0, beats, beatType: 4, tempo: 84, notes: b.map(barDsl).join(' ') });
const rhythmSeq = (bars: Bar[], q: number, at0: number): Ev[] => {
  let t = at0;
  return bars.flatMap((b) => b.flatMap((c) => c.split(' ')).flatMap((x) => { const r = x.startsWith('r'), l = LEN[x.replace('r', '')] * q, e = { midi: 71, at: t, dur: l * 0.85 }; t += l; return r ? [] : [e]; }));
};

export const GAMES: Game[] = [
  { id: 'afinacion', title: tr('Alta o baja'), icon: 'afinar', text: tr('Dos notas casi iguales. ¿La segunda está más alta o más baja? Es lo que más ayuda a afinar un violín.'), ask: tr('¿Cómo suena la segunda nota?'), levels: CENTS.map((c) => tr`${c} cents de diferencia`),
    make: (lv) => {
      const m = 57 + rnd(22), c = CENTS[lv], d = pick([-1, 0, 1]), list = lv < 2 ? d || pick([-1, 1]) : d;
      const seq = (x: number): Ev[] => [{ midi: m, at: 0, dur: 1.1 }, { midi: m + (x * c) / 100, at: 1.25, dur: 1.1 }];
      return { seq: seq(list), answers: [{ id: '-1', label: tr('↓ Más baja') }, ...(lv < 2 ? [] : [{ id: '0', label: tr('Igual') }]), { id: '1', label: tr('↑ Más alta') }], ok: String(list), explain: list ? tr`Estaba ${c} cents más ${list > 0 ? tr('alta') : tr('baja')}.` : tr('Eran iguales.'), hear: (id) => seq(Number(id)) };
    } },
  { id: 'intervalos', title: tr('Intervalos'), icon: 'escala', text: tr('Reconoce la distancia entre dos notas, sucesivas o a la vez.'), ask: tr('¿Qué intervalo es?'), levels: [tr('Terceras y quinta'), tr('Con cuarta y octava'), tr('Con segundas'), tr('Con sextas'), tr('Todos, hacia arriba, abajo y juntos')],
    make: (lv) => {
      const n = pick(IV_LEVELS[lv]), m = 55 + rnd(15), how = lv < 2 ? 0 : lv < 4 ? rnd(2) : rnd(3);
      const seq = (i: number): Ev[] => (how === 2 ? [{ midi: [m, m + i], at: 0, dur: 1.8 }] : how === 1 ? [{ midi: m + i, at: 0, dur: 0.8 }, { midi: m, at: 0.85, dur: 1.1 }] : [{ midi: m, at: 0, dur: 0.8 }, { midi: m + i, at: 0.85, dur: 1.1 }]);
      return { seq: seq(n), answers: IV_LEVELS[lv].map((i) => ({ id: String(i), label: INTERVALS[i] })), ok: String(n), explain: `${INTERVALS[n]}: ${n} ${n === 1 ? tr('semitono') : tr('semitonos')}.`, hear: (id) => seq(Number(id)) };
    } },
  { id: 'acordes', title: tr('Acordes'), icon: 'acorde', text: tr('Distingue mayor, menor, disminuido y los de séptima.'), ask: tr('¿Qué acorde es?'), levels: [tr('Mayor y menor'), tr('Con disminuido'), tr('Con aumentado'), tr('Con séptimas'), tr('Ocho tipos')], 
    make: (lv) => {
      const id = pick(CH_LEVELS[lv]), m = 52 + rnd(12), def = (x: string) => CHORDS.find((c) => c.id === x)!;
      const seq = (x: string): Ev[] => { const n = def(x).steps.map((s) => m + s); return [{ midi: n, at: 0, dur: 1.5 }, ...n.map((k, i) => ({ midi: k, at: 1.7 + i * 0.3, dur: 0.9 }))]; };
      return { piano: true, seq: seq(id), answers: CH_LEVELS[lv].map((x) => ({ id: x, label: def(x).name })), ok: id, explain: tr`${def(id).name}: ${def(id).steps.slice(1).map((s) => INTERVALS[s].toLowerCase()).join(', ')} desde la nota grave.`, hear: seq };
    } },
  { id: 'escalas', title: tr('Escalas'), icon: 'escala', text: tr('Identifica el color de cada escala.'), ask: tr('¿Qué escala es?'), levels: [tr('Mayor y menor'), tr('Con menor armónica'), tr('Con pentatónicas'), tr('Con modos dórico y mixolidio'), tr('Siete escalas')],
    make: (lv) => {
      const id = pick(SC_LEVELS[lv]), m = 55 + rnd(12), def = (x: string) => SCALES.find((c) => c.id === x)!;
      const seq = (x: string): Ev[] => [...def(x).steps, 12].map((s, i) => ({ midi: m + s, at: i * 0.36, dur: 0.42 }));
      return { seq: seq(id), answers: SC_LEVELS[lv].map((x) => ({ id: x, label: def(x).name })), ok: id, explain: tr`Era ${def(id).name.toLowerCase()}.`, hear: seq };
    } },
  { id: 'grados', title: tr('Grados de la escala'), icon: 'circulo', text: tr('Oyes la tonalidad y luego una nota. ¿Qué lugar ocupa? Sirve para sacar canciones de oído.'), ask: tr('¿Qué grado es la última nota?'), levels: [tr('Primero, tercero y quinto'), tr('Del primero al quinto'), tr('Los siete')],
    make: (lv) => {
      const d = pick(DEG_LEVELS[lv]), key = 55 + rnd(8);
      const seq = (x: number): Ev[] => [...cadence(key), { midi: key + 12 + MAJ[x], at: 2.9, dur: 1.3, gain: 0.8 }];
      return { piano: true, seq: seq(d), answers: DEG_LEVELS[lv].map((x) => ({ id: String(x), label: DEG[x] })), ok: String(d), explain: tr`Era el grado ${DEG[d]}.`, hear: (id) => [{ midi: key + 12 + MAJ[Number(id)], at: 0, dur: 1 }, { midi: key + 12, at: 1.05, dur: 1.1 }] };
    } },
  { id: 'progresiones', title: tr('Progresiones'), icon: 'acorde', text: tr('Sigue el bajo y reconoce los cuatro acordes de una canción.'), ask: tr('¿Qué progresión suena?'), levels: [tr('Tres progresiones'), tr('Cinco progresiones'), tr('Siete progresiones')],
    make: (lv) => {
      const list = PROGS.slice(0, 3 + lv * 2), i = rnd(list.length), key = 53 + rnd(8);
      const seq = (n: string): Ev[] => PROGS.find((p) => p[0] === n)![1].map((d, k) => ({ midi: triad(key, d), at: k * 0.95, dur: 0.92 }));
      return { piano: true, seq: seq(list[i][0]), answers: list.map((p) => ({ id: p[0], label: p[0].split(' ').join('  ') })), ok: list[i][0], explain: tr`Era ${list[i][0]}. Las mayúsculas son acordes mayores y las minúsculas, menores.`, hear: seq };
    } },
  { id: 'ritmo', title: tr('Dictado rítmico'), icon: 'metronomo', text: tr('Escucha un ritmo y elige cómo se escribe.'), ask: tr('¿Cuál es el ritmo?'), levels: [tr('Negras, corcheas y blancas'), tr('Con silencios'), tr('Con puntillo y semicorcheas'), tr('Dos compases'), tr('Con tresillos y síncopas')],
    make: (lv) => {
      const beats = 4, count = lv >= 3 ? 2 : 1, q = 60 / 84, ok = Array.from({ length: count }, () => bar(lv, beats));
      const all = [ok], seen = new Set([ok.map(barDsl).join()]);
      for (let k = 0; all.length < 4 && k < 200; k++) {
        const v = ok.map((b) => [...b]), i = rnd(count);
        if (k < 120) { const a = rnd(v[i].length), alt = CELLS[lv].filter((c) => c !== v[i][a] && Math.abs(cellLen(c) - cellLen(v[i][a])) < 1e-6 && !(a === 0 && c.startsWith('r'))); if (alt.length) v[i][a] = pick(alt); else v[i] = shuffle(v[i]); } else v[i] = bar(lv, beats);
        const s = v.map(barDsl).join();
        if (!seen.has(s) && !v[0][0].startsWith('r')) { seen.add(s); all.push(v); }
      }
      const opts = shuffle(all.map((b, i) => ({ id: String(i), label: '', score: rhythmDef(b, beats) })));
      const clicks = Array.from({ length: beats * (count + 1) }, (_, i) => ({ at: i * q, accent: (i % beats ? 0 : 2) as 0 | 2 }));
      return { seq: rhythmSeq(ok, q, beats * q), clicks, answers: opts, ok: '0', explain: tr('Los primeros cuatro golpes son la cuenta de entrada.'), hear: (id) => rhythmSeq(all[Number(id)], q, 0) };
    } },
];
/** Una frase para repetir de oído: notas, cuánto dura cada una en pulsos y las alteraciones de su tonalidad. */
export interface Phrase { midis: number[]; beats: number[]; fifths: number }
const KEYS: [number, number][] = [[0, 0], [7, 1], [2, 2], [9, 3], [4, 4], [5, -1], [10, -2], [3, -3]];
/** Color de la frase: grados y qué tanto cambia la armadura frente a la mayor del mismo nombre. */
const MODES: { steps: number[]; shift: number; home: number[] }[] = [
  { steps: MAJ, shift: 0, home: [0, 4, 7] }, { steps: MAJ, shift: 0, home: [0, 4, 7] }, { steps: [0, 2, 3, 5, 7, 8, 10], shift: -3, home: [0, 3, 7] },
  { steps: [0, 2, 4, 7, 9], shift: 0, home: [0, 4, 7] }, { steps: [0, 3, 5, 7, 10], shift: -3, home: [0, 3, 7] }, { steps: [0, 2, 3, 5, 7, 9, 10], shift: -2, home: [0, 3, 7] },
];
const RHYTHMS: Record<number, number[][]> = {
  2: [[1, 1], [1, 2], [2, 1], [1.5, 0.5]], 3: [[1, 1, 2], [2, 1, 1], [0.5, 0.5, 1], [1, 0.5, 0.5], [1.5, 0.5, 2]], 4: [[1, 1, 1, 2], [0.5, 0.5, 1, 1], [1, 0.5, 0.5, 2], [1.5, 0.5, 1, 1], [0.5, 1, 0.5, 2]],
  5: [[1, 0.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 1, 0.5, 0.5, 2], [1.5, 0.5, 0.5, 0.5, 1]], 6: [[0.5, 0.5, 1, 0.5, 0.5, 2], [1, 0.5, 0.5, 1, 1, 2], [1.5, 0.5, 1, 0.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 1, 1]],
  8: [[0.5, 0.5, 0.5, 0.5, 1, 0.5, 0.5, 2], [1, 0.5, 0.5, 1, 1, 0.5, 0.5, 2], [1.5, 0.5, 1, 1, 1.5, 0.5, 1, 1], [0.5, 0.5, 1, 0.5, 0.5, 1, 1, 2]],
};
/** Formas de una frase, en grados desde el comienzo. `far` es el salto máximo y `s`, si va hacia arriba o hacia abajo. */
const SHAPES: ((n: number, far: number, s: number) => number[])[] = [
  // paseo por grados vecinos, con algún salto
  (n, far) => { const a = [0]; while (a.length < n) a.push(a[a.length - 1] + (rnd(3) ? 1 : 1 + rnd(far)) * pick([-1, 1])); return a; },
  // escala que da la vuelta
  (n, _f, s) => { const turn = 1 + rnd(n - 1); return Array.from({ length: n }, (_, i) => s * (i <= turn ? i : 2 * turn - i)); },
  // arpegio y regreso por grados
  (n, far, s) => { const a = [0], leap = Math.min(2, far); while (a.length < n) a.push(a[a.length - 1] + s * (a.length < 3 ? leap : -1)); return a; },
  // salto que se rellena en sentido contrario
  (n, far, s) => { const a = [0, s * far]; while (a.length < n) a.push(a[a.length - 1] - s); return a.slice(0, n); },
  // bordadura: sale a la nota vecina y vuelve
  (n, far, s) => { const a = [0, s, 0]; while (a.length < n) a.push(a[a.length - 1] + (a.length === 3 ? -s * (1 + rnd(far)) : pick([-1, 1]))); return a.slice(0, n); },
  // un motivo que se repite más arriba o más abajo
  (n, far, s) => { const k = Math.max(2, Math.ceil(n / 2)), m = [0]; while (m.length < k) m.push(m[m.length - 1] + pick([-1, 1]) * (1 + rnd(Math.min(2, far)))); const d = pick([1, 2]) * s; return Array.from({ length: n }, (_, i) => m[i % k] + d * Math.floor(i / k)); },
];
const recent: string[] = [];
/** Frase corta entre `lo` y `hi`. Cambia de tonalidad, de modo, de forma, de comienzo y de ritmo, y no repite ninguna de las últimas 60.
 *  `leap` es el salto máximo en grados de la escala. */
export function phrase(len: number, lo: number, hi: number, leap: number, rhythm = false): Phrase {
  let out: Phrase = { midis: [], beats: [], fifths: 0 };
  for (let k = 0; k < 400; k++) {
    const [root, sharps] = pick(KEYS), mode = pick(MODES), scale: number[] = [], home = (m: number) => mode.home.includes(mod(m - root, 12));
    for (let m = lo; m <= hi; m++) if (mode.steps.includes(mod(m - root, 12))) scale.push(m);
    if (!scale.length) continue;
    const at = rnd(scale.length), form = pick(SHAPES)(len, leap, pick([-1, 1])), midis = form.map((d) => scale[at + d]);
    if (midis.length !== len || midis.some((m, i) => m === undefined || (i > 0 && (m === midis[i - 1] || Math.abs(form[i] - form[i - 1]) > leap)))) continue;
    // sin vaivenes de ida y vuelta entre dos notas, y con un comienzo o un final que descanse
    if (len > 3 && midis.some((m, i) => i > 2 && m === midis[i - 2] && midis[i - 1] === midis[i - 3])) continue;
    if (!home(midis[0]) && !home(midis[len - 1])) continue;
    out = { midis, beats: rhythm && RHYTHMS[len] ? pick(RHYTHMS[len]) : midis.map(() => 1), fifths: Math.max(-6, sharps + mode.shift) };
    if (!recent.includes(midis.join()) && (len < 4 || home(midis[len - 1]))) break;
  }
  recent.push(out.midis.join());
  if (recent.length > 60) recent.shift();
  return out;
}
/** Semitonos que pide cada nivel. Deben coincidir con el nombre del nivel. */
export const SING = [[0, 12], [4, 7], [3, 4, 5, 7], [2, 3, 4, 5, 7, 9], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]];
export const validDef = (d: SongDef) => !!songXml(d);

// Test de nivel: mide lo que alguien ya sabe tocar y leer, y dice en qué lección empezar.
// Las etapas van de lo fácil a lo difícil. Cada una da por sabidas las lecciones hasta `upto`.
import { firstNotes, homeScale, tok } from '../content/basics';
import { courseFor, lessonsOf } from '../content/lessons';
import type { SongDef } from './dsl';
import { shuffle } from './games';
import { strums, type Instrument } from './instruments';
import { median, type NoteResult } from './judge';
import { CHORDS, INTERVALS, keyAlter, LETTERS, mod, spell, STEP_PC, type Spelled } from './music';
import { comma, tr } from '../i18n';

const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]) => a[rnd(a.length)];

// ───── Instrumento ─────
export type Stage = { id: string; title: string; text: string; upto: string } & (
  | { t: 'notas'; notes: number[]; fifths: number }
  | { t: 'larga'; note: number; seconds: number }
  | { t: 'pulso'; make: () => SongDef }
  | { t: 'acordes'; chords: string[]; /** segundos para cada uno */ each: number }
);
export interface Outcome { ok: boolean; detail: string; /** el instrumento entero está corrido: hay que afinar y repetir */ tune?: number }

const CELLS = [['h', 'q q'], ['q q', 'e e q', 'q e e', 'h', 'q q'], ['e e e e', 'q. e', 'q e e', 's s e q', 'e e q', 'e s s q']];
/** Melodía de cuatro compases para leer a primera vista. Cambia cada vez, así que no se puede haber ensayado. */
export function sight(level: number, scale: number[], fifths: number, tempo: number): SongDef {
  const cells = Array.from({ length: 4 }, (_, b) => (b === 3 ? [pick(CELLS[level]), 'h'] : [pick(CELLS[level]), pick(CELLS[level])]));
  const count = cells.flat().flatMap((c) => c.split(' ')).length;
  let line: number[] = [];
  // empieza y termina en la tónica, llega a ella por grado y no repite notas: así cada una se distingue de la anterior
  for (let g = 0; g < 400; g++) {
    let i = 0;
    line = [0];
    while (line.length < count - 1) { const d = (rnd(level ? 4 : 6) ? 1 : 2) * pick([-1, 1]); if (scale[i + d] === undefined) continue; i += d; line.push(i); }
    line.push(0);
    if (line[count - 2] === 1) break;
  }
  let k = 0;
  const notes = cells.map((b) => b.flatMap((c) => c.split(' ')).map((d) => `${tok(scale[line[k++]], fifths)}${d}`).join(' ') + ' |').join(' ');
  return { id: 'prueba', title: '', fifths, beats: 4, beatType: 4, tempo, notes };
}
const major = (root: number, n = 8) => Array.from({ length: n }, (_, i) => root + 12 * Math.floor(i / 7) + STEP_PC[i % 7]);

export function stagesFor(ins: Instrument): Stage[] {
  const aire = (upto: string): Stage => ({ id: 'aire', title: tr('Cuerdas al aire'), text: tr('Toca cada cuerda al aire, de una en una. También sirve para saber si está afinado.'), t: 'notas', notes: ins.strings, fifths: 0, upto });
  const larga = (note: number, upto: string): Stage => ({ id: 'larga', title: tr('Nota larga'), text: tr('Sostén esta nota cuatro segundos con el arco, sin que tiemble ni se corte.'), t: 'larga', note, seconds: 4, upto });
  const lee = (level: number, scale: number[], fifths: number, tempo: number, upto: string): Stage => ({ id: `lee${level}`, title: [tr('Leer con pulso'), tr('Leer corcheas'), tr('Leer con soltura')][level], text: tr('Lee estos cuatro compases con el metrónomo. Míralos antes de empezar: suena un compás de cuenta.'), t: 'pulso', make: () => sight(level, scale, fifths, tempo), upto });
  if (ins.id === 'violin') return [
    aire('v5'), larga(62, 'v6'),
    { id: 'dedos', title: tr('Escala de {D4} mayor'), text: tr('Toca la escala despacio. Aquí cuenta más la afinación que la velocidad.'), t: 'notas', notes: major(62), fifths: 2, upto: 'v11' },
    lee(0, major(62), 2, 72, 'v15'),
    { id: 'sol', title: tr('{G4} mayor en dos octavas'), text: tr('Usa las cuatro cuerdas. El segundo dedo cambia de lugar en las agudas.'), t: 'notas', notes: major(55, 15), fifths: 1, upto: 'v20' },
    lee(2, major(67), 1, 84, 'v24'),
    { id: 'posicion', title: tr('Tercera posición'), text: tr('Sube por la cuerda {E5} hasta {E6} y vuelve. No alcanza sin mover la mano.'), t: 'notas', notes: [76, 78, 79, 81, 83, 84, 86, 88, 86, 84, 83, 81], fifths: 1, upto: 'v26' }];
  if (ins.id === 'guitarra') return [
    aire('g4'),
    { id: 'agudas', title: tr('Primeras notas pisadas'), text: tr('Notas naturales en las tres cuerdas agudas, sin mover la mano.'), t: 'notas', notes: [55, 57, 59, 60, 62, 64, 65, 67], fifths: 0, upto: 'g9' },
    { id: 'escala', title: tr('Escala de {C4} mayor'), text: tr('Desde el {C3} de la quinta cuerda, en primera posición.'), t: 'notas', notes: major(48), fifths: 0, upto: 'g10' },
    lee(0, major(60, 5), 0, 72, 'g11'),
    { id: 'abiertos', title: tr('Acordes abiertos'), text: tr('Rasga cada acorde y deja que suene. Tienes diez segundos para cada uno.'), t: 'acordes', chords: ['Em', 'Am', 'C', 'G', 'D'], each: 10, upto: 'g15' },
    { id: 'cambios', title: tr('Cambios rápidos'), text: tr('Ahora hay cuatro segundos por acorde.'), t: 'acordes', chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'Em', 'C'], each: 4, upto: 'g20' },
    lee(1, major(48, 12), 0, 76, 'g22'),
    { id: 'cejilla', title: tr('Cejilla'), text: tr('Deben sonar todas las cuerdas del acorde.'), t: 'acordes', chords: ['F', 'Bm', 'F', 'C'], each: 7, upto: 'g26' }];
  if (ins.id === 'piano') return [
    { id: 'do', title: tr('Encontrar {C4}'), text: tr('El {C4} central, el de arriba, el de abajo y otra vez el central.'), t: 'notas', notes: [60, 72, 48, 60], fifths: 0, upto: 'p1' },
    { id: 'cinco', title: tr('Cinco dedos'), text: tr('Sube y baja con los cinco dedos de la mano derecha.'), t: 'notas', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60], fifths: 0, upto: 'p2' },
    lee(0, major(60, 5), 0, 76, 'p3'),
    { id: 'escala', title: tr('Escala de {G4} mayor'), text: tr('Ocho notas con la mano derecha, con su tecla negra.'), t: 'notas', notes: major(67), fifths: 1, upto: 'p4' },
    { id: 'triadas', title: tr('Acordes de tres notas'), text: tr('Toca las tres notas a la vez, en la octava que prefieras.'), t: 'acordes', chords: ['C', 'F', 'G', 'Am'], each: 8, upto: 'p5' },
    lee(2, major(60, 10), 0, 88, 'p6')];
  if (ins.family === 'voz') return [
    { id: 'iguala', title: tr('Igualar notas'), text: tr('La app toca una nota y tú la cantas en la octava que te quede cómoda.'), t: 'notas', notes: [60, 64, 67, 64, 60], fifths: 0, upto: 'voz-iguala' },
    { id: 'cinco', title: tr('Cinco notas'), text: tr('Canta subiendo y bajando por grados.'), t: 'notas', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60], fifths: 0, upto: 'voz-cinco' },
    { id: 'saltos', title: tr('Saltos'), text: tr('Terceras, cuartas y quintas.'), t: 'notas', notes: [60, 67, 62, 69, 64, 60, 65, 60], fifths: 0, upto: 'voz-cancion' }];
  const sc = homeScale(ins), id = (k: string) => `${ins.id}-${k}`, arco = ins.family === 'arco';
  return [
    aire(id('aire')), ...(arco ? [larga(ins.strings[1], id('aire'))] : []),
    { id: 'dedos', title: tr('Primeros dedos'), text: tr('Las primeras notas de dos cuerdas, sin mover la mano.'), t: 'notas', notes: [...firstNotes(ins.strings[1], arco), ...firstNotes(ins.strings[2], arco)].filter((m, i, a) => m !== a[i - 1]), fifths: arco ? 2 : 0, upto: id('dedos') },
    { id: 'escala', title: tr`Escala de {${sc.name}} mayor`, text: tr('Despacio y pareja.'), t: 'notas', notes: sc.notes, fifths: sc.fifths, upto: id('escala') },
    lee(0, sc.notes.slice(0, 5), sc.fifths, 72, id('leer')),
    ...(strums(ins) ? [{ id: 'acordes', title: tr('Acordes'), text: tr('Rasga cada acorde y deja que suene.'), t: 'acordes', chords: ['C', 'Am', 'F', 'G7'], each: 9, upto: id('cambios') } as Stage, { id: 'cambios', title: tr('Cambios rápidos'), text: tr('Ahora hay cuatro segundos por acorde.'), t: 'acordes', chords: ['C', 'Am', 'F', 'G7', 'C', 'F', 'G7', 'C'], each: 4, upto: id('ritmo') } as Stage] : []),
    lee(2, sc.notes, sc.fifths, 80, id(strums(ins) ? 'ritmo' : 'leer'))];
}

const free = (ins: Instrument) => ins.family === 'arco' || ins.family === 'voz';
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Notas sueltas: `cents` de cada una (null si no llegó a sonar) y cuántas veces sonó otra nota. */
export function gradeNotes(ins: Instrument, cents: (number | null)[], wrong: number): Outcome {
  const got = cents.filter((c): c is number => c !== null), n = cents.length, off = Math.round(median(got.map(Math.abs))), tilt = Math.round(median(got));
  const limit = free(ins) ? 20 : 30, near = got.filter((c) => Math.abs(c) <= limit + 5).length;
  // todas corridas hacia el mismo lado: no es falta de habilidad, está desafinado
  if (ins.strings.length && got.length === n && got.every((c) => Math.abs(c - tilt) < 12) && Math.abs(tilt) > 15) return { ok: false, tune: tilt, detail: tr`Todo suena ${Math.abs(tilt)} cents ${tilt > 0 ? tr('por encima') : tr('por debajo')}: falta afinar.` };
  const ok = got.length === n && wrong <= Math.floor(n / 5) && near >= Math.ceil(n * 0.75) && off <= limit;
  return { ok, detail: tr`${got.length} de ${n} notas${got.length ? tr`, a ${off} cents del centro` : ''}${wrong ? `, ${plural(wrong, tr('equivocada'), tr('equivocadas'))}` : ''}.` };
}
export const gradeLong = (held: number, seconds: number, best: number): Outcome => ({ ok: held >= seconds, detail: held >= seconds ? tr`${seconds} segundos parejos.` : tr`Lo más largo sin salirte fue ${best.toFixed(1).replace('.', comma)} segundos.` });
export function gradePulse(ins: Instrument, rs: NoteResult[]): Outcome {
  const limit = free(ins) ? 30 : 60, hit = rs.filter((r) => ['bien', 'alto', 'bajo'].includes(r.verdict)), good = hit.filter((r) => Math.abs(r.cents) <= limit).length;
  const late = hit.flatMap((r) => (r.late === undefined ? [] : [r.late])), mid = median(late), spread = Math.round(median(late.map((x) => Math.abs(x - mid))) * 1000), steady = late.length < 4 || spread <= 90;
  return { ok: rs.length > 0 && good >= Math.ceil(rs.length * 0.75) && steady, detail: tr`${good} de ${rs.length} notas a tiempo y afinadas${late.length > 3 ? tr`; te desvías ${spread} milisegundos del pulso` : ''}.` };
}
export const gradeChords = (times: (number | null)[]): Outcome => { const got = times.filter((t): t is number => t !== null); return { ok: got.length >= Math.ceil(times.length * 0.8), detail: tr`${got.length} de ${times.length} acordes${got.length ? tr`, ${median(got).toFixed(1).replace('.', comma)} segundos cada uno` : ''}.` }; };

// ───── Teoría ─────
export interface TheoryQ { q: string; options: string[]; ok: number; score?: SongDef }
export interface Topic { id: string; title: string; /** lección para repasarlo */ lesson: string; make: (ins: Instrument) => TheoryQ }
const ask = (q: string, right: string, others: string[], score?: SongDef): TheoryQ => { const o = shuffle([right, ...shuffle([...new Set(others)].filter((x) => x !== right)).slice(0, 3)]); return { q, options: o, ok: o.indexOf(right), score }; };
const LOW = { G: [4, 2], F: [2, 4], C: [3, 3] } as const;
const def = (notes: string, p: Partial<SongDef> = {}): SongDef => ({ id: 't', title: '', fifths: 0, beats: 4, beatType: 4, tempo: 80, notes, ...p });
const T = (s: Spelled) => `{${LETTERS[s.step]}${s.alter > 0 ? '#' : s.alter < 0 ? 'b' : ''}${s.octave}}`;
const KEYNOTE = (fifths: number): Spelled => { const step = mod(fifths * 4, 7); return { step, alter: keyAlter(step, fifths), octave: 4 }; };
const FIG: [string, string, number][] = [['w', tr('redonda'), 4], ['h.', tr('blanca con puntillo'), 3], ['h', tr('blanca'), 2], ['q.', tr('negra con puntillo'), 1.5], ['q', tr('negra'), 1], ['e', tr('corchea'), 0.5]];
const num = (n: number) => String(n).replace('.', comma);
const degree = (fifths: number, d: number): Spelled => { const k = KEYNOTE(fifths), i = k.step + d; return { step: i % 7, alter: keyAlter(i % 7, fifths), octave: 4 + Math.floor(i / 7) }; };
const triad = (fifths: number, d: number) => [0, 2, 4].map((x) => degree(fifths, d + x));
const list = (l: Spelled[]) => l.map(T).join(', ');

export const TOPICS: Topic[] = [
  { id: 'notas', title: tr('Notas en el pentagrama'), lesson: 't1', make: (ins) => {
    const clef = ins.family === 'teclado' && rnd(2) ? 'F' : ins.clef, [o, st] = LOW[clef], i = o * 7 + st - 1 + rnd(11), s: Spelled = { step: i % 7, alter: 0, octave: Math.floor(i / 7) };
    return ask(tr('¿Qué nota es?'), T(s), [1, 2, 3, 4, 5, 6].map((d) => T({ ...s, step: (s.step + d) % 7 })), def(`${LETTERS[s.step]}${s.octave}w |`, { clef }));
  } },
  { id: 'figuras', title: tr('Figuras y compás'), lesson: 't2', make: () => {
    const f = pick(FIG);
    if (!rnd(3)) { const beats = pick([2, 3, 4]), k = pick(FIG.filter((x) => x[2] <= 1)); return ask(tr`¿Cuántas ${k[1]}s caben en un compás de ${beats}/4?`, num(beats / k[2]), [2, 3, 4, 6, 8, 12].map(num)); }
    if (rnd(2)) return ask(tr('En 4/4, ¿cuántos tiempos dura esta figura?'), num(f[2]), [0.5, 1, 1.5, 2, 3, 4].map(num), def(`B4${f[0]}${{ 4: '', 3: ' rq', 2: ' rh', 1.5: ' re rh', 1: ' r rh', 0.5: ' re rq rh' }[f[2]]} |`));
    const a = pick(FIG.slice(2)), b = pick(FIG.slice(2)); return ask(tr`¿Cuánto suman una ${a[1]} y una ${b[1]}?`, tr`${num(a[2] + b[2])} tiempos`, [1, 1.5, 2, 2.5, 3, 3.5, 4].map((x) => tr`${num(x)} tiempos`));
  } },
  { id: 'armadura', title: tr('Alteraciones y armaduras'), lesson: 't4', make: () => {
    const f = pick([-3, -2, -1, 1, 2, 3, 4]);
    if (rnd(2)) return ask(tr('¿Qué tonalidad mayor tiene esta armadura?'), T(KEYNOTE(f)), [f - 1, f + 1, -f, f + 2].map((x) => T(KEYNOTE(x))), def('rw |', { fifths: f }));
    const sharp = f > 0, on = Array.from({ length: Math.abs(f) }, (_, i) => mod(sharp ? 3 + 4 * i : 6 + 3 * i, 7)), s = pick(on), n: Spelled = { step: s, alter: 0, octave: 4 };
    return ask(tr`Con esta armadura, ¿cómo suena el ${'{' + LETTERS[s] + '4}'} que no lleva otra señal?`, sharp ? tr('Medio tono más alto') : tr('Medio tono más bajo'), [tr('Natural'), tr('Medio tono más alto'), tr('Medio tono más bajo'), tr('Un tono más alto')], def(`${T({ ...n, alter: sharp ? 1 : -1 }).slice(1, -1)}w |`, { fifths: f }));
  } },
  { id: 'escalas', title: tr('Escalas'), lesson: 't5', make: () => {
    const f = pick([-2, -1, 1, 2, 3]), k = KEYNOTE(f);
    if (rnd(2)) { const d = pick([2, 3, 5, 6]), s = degree(f, d); return ask(tr`¿Cuál es el grado ${d + 1} de la escala de ${T(k)} mayor?`, T(s), [T({ ...s, alter: s.alter ? 0 : 1 }), T({ ...s, alter: s.alter ? 0 : -1 }), T(degree(f, d + 1)), T(degree(f, d - 1))]); }
    const rel = degree(f, 5); return ask(tr`¿Cuál es la relativa menor de ${T(k)} mayor?`, T(rel), [degree(f, 1), degree(f, 2), degree(f, 4), degree(f, 3)].map(T));
  } },
  { id: 'intervalos', title: tr('Intervalos'), lesson: 't6', make: () => {
    const n = pick([3, 4, 5, 7, 8, 9]), a = 60 + pick([0, 2, 4, 5, 7]), steps = { 3: 2, 4: 2, 5: 3, 7: 4, 8: 5, 9: 5 }[n]!, lo = spell(a), i = lo.step + steps, hi: Spelled = { step: i % 7, octave: lo.octave + Math.floor(i / 7), alter: 0 };
    hi.alter = a + n - ((hi.octave + 1) * 12 + STEP_PC[hi.step]);
    return ask(tr('¿Qué intervalo hay entre las dos notas?'), INTERVALS[n], [3, 4, 5, 7, 8, 9].map((x) => INTERVALS[x]), def(`${T(lo).slice(1, -1)}h ${T(hi).slice(1, -1)}h |`));
  } },
  { id: 'acordes', title: tr('Acordes y sus funciones'), lesson: 't6', make: () => {
    const f = pick([-1, 0, 1, 2]), k = KEYNOTE(f), kind = rnd(3);
    if (kind === 0) { const d = pick([0, 3, 4]); return ask(tr`¿Qué notas forman ${T(degree(f, d))} mayor?`, list(triad(f, d)), [list(triad(f, d).map((s, i) => (i === 1 ? { ...s, alter: s.alter - 1 } : s))), list([degree(f, d), degree(f, d + 1), degree(f, d + 4)]), list([degree(f, d), degree(f, d + 2), degree(f, d + 5)])]); }
    if (kind === 1) return ask(tr`En ${T(k)} mayor, ¿cuál es el acorde de dominante, el que pide volver a la tónica?`, T(degree(f, 4)), [degree(f, 3), degree(f, 1), degree(f, 5), degree(f, 2)].map(T));
    const c = pick(CHORDS.filter((x) => ['M', 'm', 'dim', '7'].includes(x.id))), steps = c.id === '7' ? [0, 4, 7, 10] : c.steps, root = 60 + pick([0, 2, 5, 7]), r = spell(root);
    const tones = steps.map((x, i) => { const j = r.step + 2 * i, s: Spelled = { step: j % 7, octave: r.octave + Math.floor(j / 7), alter: 0 }; s.alter = root + x - ((s.octave + 1) * 12 + STEP_PC[s.step]); return T(s).slice(1, -1); });
    return ask(tr('¿Qué tipo de acorde es?'), c.name, ['M', 'm', 'dim', '7'].map((x) => CHORDS.find((y) => y.id === x)!.name), def(`[${tones.join(' ')}]w |`));
  } },
];
/** Un tema se aprueba con tres aciertos antes del segundo error. Adivinando se logra una de cada veinte veces. */
export const topicState = (hits: boolean[]): 'sigue' | 'pasa' | 'falla' => (hits.filter((x) => !x).length >= 2 ? 'falla' : hits.filter(Boolean).length >= 3 ? 'pasa' : 'sigue');

/** Primera lección que no quedó demostrada: la que sigue a la última etapa superada sin fallos antes. */
export function startLesson(ins: Instrument, passed: Record<string, boolean | null>): string {
  const l = lessonsOf(courseFor(ins.id)).map((x) => x.id);
  let at = 0;
  for (const s of stagesFor(ins)) { if (!passed[s.id]) break; at = Math.max(at, l.indexOf(s.upto) + 1); }
  return l[at] ?? '';
}

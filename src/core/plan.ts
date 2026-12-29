// Plan de práctica: cuántos minutos al día convienen según el test de nivel y cómo repartirlos.
import { courseFor, lessonsOf } from '../content/lessons';
import type { Instrument } from './instruments';
import type { TestResult } from './store';

export type Stage = 'inicio' | 'medio' | 'avanzado';
/** Minutos recomendados. Al comienzo rinde más poco y a diario: cansan los dedos, el cuello o la voz. */
export const ADVICE: Record<Stage, number> = { inicio: 15, medio: 30, avanzado: 45 };
export const PRESETS = [10, 15, 20, 30, 45, 60];

/** En qué tramo del curso dejó el test de nivel. Sin test no se supone nada. */
export function stageOf(ins: string, r: TestResult | undefined): Stage | null {
  if (!r) return null;
  const l = lessonsOf(courseFor(ins)), at = r.start === '' ? l.length : l.findIndex((x) => x.id === r.start), f = Math.max(0, at) / l.length;
  return f < 0.3 ? 'inicio' : f < 0.65 ? 'medio' : 'avanzado';
}
/** En cuántos ratos conviene partir el tiempo del día. */
export const spells = (min: number) => (min <= 20 ? 1 : min <= 40 ? 2 : 3);

export type Part = 'calentar' | 'tecnica' | 'leccion' | 'cancion' | 'lectura' | 'oido';
const SHARE: Record<Stage, [Part, number][]> = {
  inicio: [['calentar', 15], ['leccion', 50], ['cancion', 20], ['oido', 15]],
  medio: [['calentar', 10], ['tecnica', 20], ['leccion', 30], ['cancion', 30], ['oido', 10]],
  avanzado: [['calentar', 10], ['tecnica', 20], ['cancion', 45], ['lectura', 12], ['oido', 13]],
};
/** Reparte los minutos en partes enteras. Con poco tiempo se quedan las que más pesan. */
export function split(min: number, stage: Stage, ins: Pick<Instrument, 'family'>): [Part, number][] {
  const all = SHARE[stage].filter(([p]) => !(ins.family === 'voz' && p === 'lectura')), keep = min >= 12 ? all.length : min >= 8 ? 3 : 2;
  const used = [...all].sort((a, b) => b[1] - a[1]).slice(0, keep), parts = all.filter((x) => used.includes(x)), sum = parts.reduce((a, x) => a + x[1], 0);
  const out = parts.map(([p, w]) => [p, Math.max(1, Math.floor((w / sum) * min))] as [Part, number]);
  let left = min - out.reduce((a, x) => a + x[1], 0);
  // lo que sobra del redondeo va a las partes más largas
  for (const x of [...out].sort((a, b) => b[1] - a[1])) if (left > 0) { x[1]++; left--; }
  return out;
}

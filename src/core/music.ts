import { tr } from '../i18n';
// Teoría básica: nombres, ortografía según la tonalidad, frecuencias, escalas y acordes.

export interface Spelled { step: number; alter: number; octave: number }
export type NameSystem = 'letras' | 'solfeo';
export type Spelling = 'tonalidad' | 'sostenidos' | 'bemoles';
/** Cuándo se escribe ♯ o ♭ junto al nombre. */
export type AccMode = 'siempre' | 'fuera' | 'nunca';

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
export const SOLFEO = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
export const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
const FIFTHS_STEPS = [3, 0, 4, 1, 5, 2, 6]; // Fa Do Sol Re La Mi Si

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const midiOf = (s: Spelled) => (s.octave + 1) * 12 + STEP_PC[s.step] + s.alter;
export const freqOf = (midi: number, a4 = 440) => a4 * 2 ** ((midi - 69) / 12);
export const midiOfFreq = (f: number, a4 = 440) => 69 + 12 * Math.log2(f / a4);

/** Escribe una altura con el nombre que le corresponde en la tonalidad (fifths: -7..7). */
export function spell(midi: number, fifths = 0, how: Spelling = 'tonalidad'): Spelled {
  const lo = how === 'sostenidos' ? -1 : how === 'bemoles' ? -6 : fifths - 3;
  const pos = lo + mod(midi * 7 - lo, 12);
  const step = FIFTHS_STEPS[mod(pos + 1, 7)];
  const alter = Math.floor((pos + 1) / 7);
  return { step, alter, octave: Math.floor((midi - alter) / 12) - 1 };
}

/** Alteración que la armadura pone a cada paso. */
export function keyAlter(step: number, fifths: number): number {
  const i = FIFTHS_STEPS.indexOf(step);
  if (fifths > 0) return i < fifths ? 1 : 0;
  return 6 - i < -fifths ? -1 : 0;
}

const ACC: Record<string, string> = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' };

export function nameOf(s: Spelled, o: { system: NameSystem; acc?: AccMode; fifths?: number; octave?: boolean }): string {
  const base = (o.system === 'solfeo' ? SOLFEO : LETTERS)[s.step];
  const k = keyAlter(s.step, o.fifths ?? 0);
  let acc = ACC[String(s.alter)] ?? '';
  if (o.acc === 'nunca') acc = '';
  if (o.acc === 'fuera') acc = s.alter === k ? '' : s.alter === 0 ? '♮' : acc;
  return base + acc + (o.octave ? String(s.octave) : '');
}

/** «sostenido», «bemol» o «natural», para decirlo con palabras. */
export const accWord = (alter: number) =>
  alter === 1 ? tr('sostenido') : alter === -1 ? tr('bemol') : alter === 2 ? tr('doble sostenido') : alter === -2 ? tr('doble bemol') : tr('natural');

export function parsePitch(t: string): Spelled {
  const m = /^([A-G])(##|bb|#|b)?(-?\d)$/.exec(t);
  if (!m) throw new Error(tr`Nota no válida: ${t}`);
  const alter = { '##': 2, bb: -2, '#': 1, b: -1 }[m[2] ?? ''] ?? 0;
  return { step: LETTERS.indexOf(m[1]), alter, octave: Number(m[3]) };
}
export const midi = (t: string) => midiOf(parsePitch(t));

const MAJOR = ['Do♭', 'Sol♭', 'Re♭', 'La♭', 'Mi♭', 'Si♭', 'Fa', 'Do', 'Sol', 'Re', 'La', 'Mi', 'Si', 'Fa♯', 'Do♯'];
const MINOR = ['La♭', 'Mi♭', 'Si♭', 'Fa', 'Do', 'Sol', 'Re', 'La', 'Mi', 'Si', 'Fa♯', 'Do♯', 'Sol♯', 'Re♯', 'La♯'];
const TO_LETTER: Record<string, string> = { Do: 'C', Re: 'D', Mi: 'E', Fa: 'F', Sol: 'G', La: 'A', Si: 'B' };
const conv = (n: string, sys: NameSystem) => (sys === 'solfeo' ? n : n.replace(/^[A-Z][a-z]+/, (x) => TO_LETTER[x]));
export type Mode = 'mayor' | 'menor' | 'dórico';
export const keyName = (fifths: number, sys: NameSystem, mode: Mode | boolean = 'mayor') => {
  const m = mode === true ? 'menor' : mode || 'mayor';
  // el dórico comparte armadura con la mayor que está un tono por debajo
  return `${conv((m === 'mayor' ? MAJOR : m === 'menor' ? MINOR : [...MAJOR.slice(2), 'Sol♯', 'Re♯'])[fifths + 7], sys)} ${m === 'mayor' ? tr('mayor') : m === 'menor' ? tr('menor') : tr('dórico')}`;
};
/** Armadura (en quintas) de la tonalidad mayor cuya tónica es esta altura; prefiere pocas alteraciones. */
export function majorFifths(pc: number): number {
  const p = mod(pc * 7, 12);
  return p > 6 ? p - 12 : p;
}

export interface ScaleDef { id: string; name: string; steps: number[]; /** quintas respecto a la mayor de la misma tónica */ shift: number }
export const SCALES: ScaleDef[] = [
  { id: 'mayor', name: tr('Mayor'), steps: [0, 2, 4, 5, 7, 9, 11], shift: 0 },
  { id: 'menor', name: tr('Menor natural'), steps: [0, 2, 3, 5, 7, 8, 10], shift: -3 },
  { id: 'armonica', name: tr('Menor armónica'), steps: [0, 2, 3, 5, 7, 8, 11], shift: -3 },
  { id: 'melodica', name: tr('Menor melódica'), steps: [0, 2, 3, 5, 7, 9, 11], shift: -3 },
  { id: 'pentamayor', name: tr('Pentatónica mayor'), steps: [0, 2, 4, 7, 9], shift: 0 },
  { id: 'pentamenor', name: tr('Pentatónica menor'), steps: [0, 3, 5, 7, 10], shift: -3 },
  { id: 'blues', name: 'Blues', steps: [0, 3, 5, 6, 7, 10], shift: -3 },
  { id: 'dorica', name: tr('Dórica'), steps: [0, 2, 3, 5, 7, 9, 10], shift: -2 },
  { id: 'frigia', name: tr('Frigia'), steps: [0, 1, 3, 5, 7, 8, 10], shift: -4 },
  { id: 'lidia', name: tr('Lidia'), steps: [0, 2, 4, 6, 7, 9, 11], shift: 1 },
  { id: 'mixolidia', name: tr('Mixolidia'), steps: [0, 2, 4, 5, 7, 9, 10], shift: -1 },
  { id: 'cromatica', name: tr('Cromática'), steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], shift: 0 },
  { id: 'arpmayor', name: tr('Arpegio mayor'), steps: [0, 4, 7], shift: 0 },
  { id: 'arpmenor', name: tr('Arpegio menor'), steps: [0, 3, 7], shift: -3 },
  { id: 'arpdom', name: tr('Arpegio de séptima'), steps: [0, 4, 7, 10], shift: -1 },
];

export interface ChordDef { id: string; name: string; suffix: string; steps: number[] }
export const CHORDS: ChordDef[] = [
  { id: 'M', name: tr('Mayor'), suffix: '', steps: [0, 4, 7] },
  { id: 'm', name: tr('Menor'), suffix: 'm', steps: [0, 3, 7] },
  { id: '7', name: tr('Séptima'), suffix: '7', steps: [0, 4, 7, 10] },
  { id: 'm7', name: tr('Menor séptima'), suffix: 'm7', steps: [0, 3, 7, 10] },
  { id: 'maj7', name: tr('Séptima mayor'), suffix: 'maj7', steps: [0, 4, 7, 11] },
  { id: 'dim', name: tr('Disminuido'), suffix: 'dim', steps: [0, 3, 6] },
  { id: 'aug', name: tr('Aumentado'), suffix: 'aug', steps: [0, 4, 8] },
  { id: 'sus4', name: tr('Suspendido 4'), suffix: 'sus4', steps: [0, 5, 7] },
  { id: 'sus2', name: tr('Suspendido 2'), suffix: 'sus2', steps: [0, 2, 7] },
  { id: '6', name: tr('Sexta'), suffix: '6', steps: [0, 4, 7, 9] },
  { id: 'add9', name: tr('Con novena'), suffix: 'add9', steps: [0, 4, 7, 2] },
  { id: 'm7b5', name: tr('Semidisminuido'), suffix: 'm7b5', steps: [0, 3, 6, 10] },
  { id: 'dim7', name: tr('Disminuido séptima'), suffix: 'dim7', steps: [0, 3, 6, 9] },
];

export const INTERVALS = [
  tr('Unísono'), tr('Segunda menor'), tr('Segunda mayor'), tr('Tercera menor'), tr('Tercera mayor'), tr('Cuarta justa'), tr('Tritono'),
  tr('Quinta justa'), tr('Sexta menor'), tr('Sexta mayor'), tr('Séptima menor'), tr('Séptima mayor'), tr('Octava'),
];

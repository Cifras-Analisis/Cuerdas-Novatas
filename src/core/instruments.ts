import { tr } from '../i18n';
export type Family = 'arco' | 'traste' | 'teclado' | 'voz';
export interface Instrument {
  id: string; name: string; family: Family;
  /** Cuerdas al aire (MIDI, sonido real), de la más grave por posición a la más aguda. */
  strings: number[];
  frets: number;
  clef: 'G' | 'F' | 'C';
  /** Semitonos entre lo escrito y lo que suena (la guitarra suena una octava abajo). */
  transpose: number;
  sound: string;
  range: [number, number];
  /** Notas que da el detector, en Hz. Baja más que el instrumento: una cuerda floja o una voz grave también se tienen que oír. */
  detect: [number, number];
}

export const INSTRUMENTS: Instrument[] = [
  { id: 'violin', name: tr('Violín'), family: 'arco', strings: [55, 62, 69, 76], frets: 24, clef: 'G', transpose: 0, sound: 'violin', range: [55, 100], detect: [60, 3200] },
  { id: 'viola', name: tr('Viola'), family: 'arco', strings: [48, 55, 62, 69], frets: 19, clef: 'C', transpose: 0, sound: 'viola', range: [48, 88], detect: [60, 2200] },
  { id: 'violonchelo', name: tr('Violonchelo'), family: 'arco', strings: [36, 43, 50, 57], frets: 19, clef: 'F', transpose: 0, sound: 'cello', range: [36, 76], detect: [45, 1200] },
  { id: 'contrabajo', name: tr('Contrabajo'), family: 'arco', strings: [28, 33, 38, 43], frets: 14, clef: 'F', transpose: -12, sound: 'contrabass', range: [28, 57], detect: [30, 600] },
  { id: 'guitarra', name: tr('Guitarra'), family: 'traste', strings: [40, 45, 50, 55, 59, 64], frets: 15, clef: 'G', transpose: -12, sound: 'acoustic_guitar_nylon', range: [40, 79], detect: [60, 1200] },
  { id: 'bajo', name: tr('Bajo eléctrico'), family: 'traste', strings: [28, 33, 38, 43], frets: 15, clef: 'F', transpose: -12, sound: 'electric_bass_finger', range: [28, 58], detect: [30, 500] },
  { id: 'ukelele', name: tr('Ukelele'), family: 'traste', strings: [67, 60, 64, 69], frets: 15, clef: 'G', transpose: 0, sound: 'acoustic_guitar_nylon', range: [60, 84], detect: [60, 1200] },
  { id: 'tiple', name: tr('Tiple colombiano'), family: 'traste', strings: [50, 55, 59, 64], frets: 15, clef: 'G', transpose: -12, sound: 'acoustic_guitar_steel', range: [50, 79], detect: [60, 1200] },
  { id: 'cuatro', name: tr('Cuatro llanero'), family: 'traste', strings: [57, 62, 66, 59], frets: 14, clef: 'G', transpose: 0, sound: 'acoustic_guitar_nylon', range: [57, 80], detect: [60, 1100] },
  { id: 'mandolina', name: tr('Mandolina'), family: 'traste', strings: [55, 62, 69, 76], frets: 15, clef: 'G', transpose: 0, sound: 'acoustic_guitar_steel', range: [55, 91], detect: [60, 1700] },
  { id: 'piano', name: tr('Piano'), family: 'teclado', strings: [], frets: 0, clef: 'G', transpose: 0, sound: 'acoustic_grand_piano', range: [21, 108], detect: [26, 4300] },
  { id: 'voz', name: tr('Voz'), family: 'voz', strings: [], frets: 0, clef: 'G', transpose: 0, sound: 'acoustic_grand_piano', range: [40, 84], detect: [60, 1300] },
];
export const instrument = (id: string) => INSTRUMENTS.find((i) => i.id === id) ?? INSTRUMENTS[0];
/** Rasguea acordes: guitarra y parientes, no el bajo. */
export const strums = (i: Instrument) => i.family === 'traste' && i.id !== 'bajo';
export const iconOf = (i: Instrument) => ({ arco: 'violin', traste: 'guitarra', teclado: 'piano', voz: 'mic' })[i.family];

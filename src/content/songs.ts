// Repertorio incluido. Todas las melodías son tradicionales o de dominio público.
import type { SongDef } from '../core/dsl';

export type Level = 1 | 2 | 3;
export interface Song extends SongDef { level: Level; tags: string[] }

const rep = (n: number, s: string) => Array(n).fill(s).join(' ');
/** Romance: bajo + melodía en la primera cuerda con dos voces interiores, en tresillos. */
const rom = (bass: string, a: string, b: string, ...m: string[]) =>
  `${m.map((x, i) => `${i ? x : `[${bass} ${x}]`}et ${a} ${b}`).join(' ')} |`;
const arp = (b: string, x: string, y: string, z: string) => `${b}e ${x} ${y} ${z} ${y} ${x} |`;

export const SONGS: Song[] = [
  { id: 'estrellita', title: 'Estrellita', composer: 'Melodía francesa, s. XVIII', fifths: 2, beats: 4, beatType: 4, tempo: 84, level: 1, tags: ['violin', 'principiante'],
    notes: 'D4q D4 A4 A4 | B4 B4 A4h | G4q G4 F#4 F#4 | E4 E4 D4h | A4q A4 G4 G4 | F#4 F#4 E4h | A4q A4 G4 G4 | F#4 F#4 E4h | D4q D4 A4 A4 | B4 B4 A4h | G4q G4 F#4 F#4 | E4 E4 D4h |' },
  { id: 'corderito', title: 'María tenía un corderito', composer: 'Tradicional', fifths: 2, beats: 4, beatType: 4, tempo: 92, level: 1, tags: ['violin', 'principiante'],
    notes: 'F#4q E4 D4 E4 | F#4 F#4 F#4h | E4q E4 E4h | F#4q A4 A4h | F#4q E4 D4 E4 | F#4 F#4 F#4 F#4 | E4 E4 F#4 E4 | D4w |' },
  { id: 'luna', title: 'Au clair de la lune', composer: 'Tradicional francesa', fifths: 2, beats: 4, beatType: 4, tempo: 88, level: 1, tags: ['violin'],
    notes: 'D4q D4 D4 E4 | F#4h E4 | D4q F#4 E4 E4 | D4w | D4q D4 D4 E4 | F#4h E4 | D4q F#4 E4 E4 | D4w | E4q E4 E4 E4 | B3h B3 | E4q D4 C#4 B3 | A3w | D4q D4 D4 E4 | F#4h E4 | D4q F#4 E4 E4 | D4w |' },
  { id: 'martinillo', title: 'Martinillo (Frère Jacques)', composer: 'Tradicional francesa', fifths: 2, beats: 4, beatType: 4, tempo: 96, level: 1, tags: ['violin'],
    notes: 'D4q E4 F#4 D4 | D4 E4 F#4 D4 | F#4 G4 A4h | F#4q G4 A4h | A4e B4 A4 G4 F#4q D4 | A4e B4 A4 G4 F#4q D4 | D4 A3 D4h | D4q A3 D4h |' },
  { id: 'hanschen', title: 'Hänschen klein', composer: 'Tradicional alemana', fifths: 3, beats: 4, beatType: 4, tempo: 92, level: 1, tags: ['violin'],
    notes: 'E5q C#5 C#5h | D5q B4 B4h | A4q B4 C#5 D5 | E5 E5 E5h | E5q C#5 C#5h | D5q B4 B4h | A4q C#5 E5 E5 | A4w | B4q B4 B4 B4 | B4 C#5 D5h | C#5q C#5 C#5 C#5 | C#5 D5 E5h | E5q C#5 C#5h | D5q B4 B4h | A4q C#5 E5 E5 | A4w |' },
  { id: 'alegria', title: 'Himno a la alegría', composer: 'L. van Beethoven', fifths: 2, beats: 4, beatType: 4, tempo: 100, level: 1, tags: ['violin'],
    notes: 'F#4q F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4q. E4e E4h | F#4q F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4q. D4e D4h | E4q E4 F#4 D4 | E4 F#4e G4 F#4q D4 | E4 F#4e G4 F#4q E4 | D4 E4 A3h | F#4q F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4q. D4e D4h |' },
  { id: 'susanna', title: 'Oh! Susanna', composer: 'Stephen Foster', fifths: 2, beats: 4, beatType: 4, tempo: 116, level: 2, tags: ['violin'],
    notes: 'D4e E4 | F#4q A4 A4q. B4e | A4q F#4 D4q. E4e | F#4q F#4 E4 D4 | E4h. D4e E4 | F#4q A4 A4q. B4e | A4q F#4 D4q. E4e | F#4q F#4 E4 E4 | D4w | G4h G4 | B4q B4h B4q | A4 A4 F#4 D4 | E4h. D4e E4 | F#4q A4 A4q. B4e | A4q F#4 D4q. E4e | F#4q F#4 E4 E4 | D4h. |' },
  { id: 'cascabeles', title: 'Jingle Bells', composer: 'J. Pierpont', fifths: 2, beats: 4, beatType: 4, tempo: 120, level: 1, tags: ['violin'],
    notes: 'F#4q F#4 F#4h | F#4q F#4 F#4h | F#4q A4 D4q. E4e | F#4w | G4q G4 G4q. G4e | G4q F#4 F#4 F#4e F#4 | F#4q E4 E4 F#4 | E4h A4 | F#4q F#4 F#4h | F#4q F#4 F#4h | F#4q A4 D4q. E4e | F#4w | G4q G4 G4q. G4e | G4q F#4 F#4 F#4e F#4 | A4q A4 G4 E4 | D4w |' },
  { id: 'marinero', title: 'Drunken Sailor', composer: 'Tradicional irlandesa', fifths: 0, mode: 'dórico', beats: 4, beatType: 4, tempo: 126, level: 2, tags: ['violin', 'guitarra'],
    notes: 'A4q A4e A4 A4q A4e A4 | A4q D4 F4 A4 | G4 G4e G4 G4q G4e G4 | G4q C4 E4 G4 | A4 A4e A4 A4q A4e A4 | A4q B4 C5 D5 | C5 A4 G4 E4 | D4h D4 | A4h. A4q | A4 D4 F4 A4 | G4h. G4q | G4 C4 E4 G4 | A4h. A4q | A4 B4 C5 D5 | C5 A4 G4 E4 | D4h D4 |' },
  { id: 'gracia', title: 'Amazing Grace', composer: 'Tradicional', fifths: 1, beats: 3, beatType: 4, tempo: 80, level: 2, tags: ['violin'],
    notes: 'D4q | G4h B4e G4 | B4h A4q | G4h E4q | D4h D4q | G4h B4e G4 | B4h A4q | D5h.~ | D5h B4q | D5h B4e G4 | B4h A4q | G4h E4q | D4h D4q | G4h B4e G4 | B4h A4q | G4h.~ | G4h |' },
  { id: 'largo', title: 'Largo del Nuevo Mundo', composer: 'A. Dvořák', fifths: 2, beats: 4, beatType: 4, tempo: 60, level: 2, tags: ['violin', 'violonchelo'],
    notes: '(F#4q. A4e A4h) | (F#4q. E4e D4h) | (E4q. F#4e A4q. F#4e) | E4w | (F#4q. A4e A4h) | (F#4q. E4e D4h) | (E4q. F#4e E4q. D4e) | D4w |' },
  { id: 'cuna', title: 'Canción de cuna', composer: 'J. Brahms', fifths: 1, beats: 3, beatType: 4, tempo: 76, level: 2, tags: ['violin'],
    notes: 'B4e B4 | D5q. B4e B4q | D5h B4e D5 | G5q F#5 E5 | E5 D5 A4e B4 | C5q A4 A4e B4 | C5h A4e C5 | F#5 E5 D5q F#5 | G5h G4e G4 | G5h E5e C5 | D5h B4e G4 | C5q D5 E5 | D5h G4e G4 | G5h E5e C5 | D5h B4e G4 | C5q B4 A4 | G4h |' },
  { id: 'verdes', title: 'Greensleeves', composer: 'Tradicional inglesa', fifths: 0, mode: 'menor', beats: 6, beatType: 8, tempo: 72, level: 2, tags: ['violin', 'guitarra'],
    notes: 'A4e | C5q D5e E5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5q A4e A4e. G#4s A4e | B4q G#4e E4q A4e | C5q D5e E5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5e. B4s A4e G#4e. F#4s G#4e | A4q. A4 | G5 G5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5q A4e A4e. G#4s A4e | B4q G#4e E4q. | G5 G5e. F#5s E5e | D5q B4e G4e. A4s B4e | C5e. B4s A4e G#4e. F#4s G#4e | A4q. A4q |' },
  { id: 'canon', title: 'Canon (melodía)', composer: 'J. Pachelbel', fifths: 2, beats: 4, beatType: 4, tempo: 66, level: 2, tags: ['violin'],
    notes: 'F#5h E5 | D5 C#5 | B4 A4 | B4 C#5 | D5 C#5 | B4 A4 | G4 F#4 | G4 E4 | D4q F#4 A4 G4 | F#4 D4 F#4 E4 | D4 B3 D4 A4 | G4 B4 A4 G4 | F#4 D4 E4 C#5 | D5w |' },
  { id: 'minueto', title: 'Minueto en sol', composer: 'C. Petzold', fifths: 1, beats: 3, beatType: 4, tempo: 108, level: 3, tags: ['violin', 'piano'],
    notes: 'D5q G4e A4 B4 C5 | D5q G4 G4 | E5 C5e D5 E5 F#5 | G5q G4 G4 | C5 D5e C5 B4 A4 | B4q C5e B4 A4 G4 | F#4q G4e A4 B4 G4 | A4h. | D5q G4e A4 B4 C5 | D5q G4 G4 | E5 C5e D5 E5 F#5 | G5q G4 G4 | C5 D5e C5 B4 A4 | B4q C5e B4 A4 G4 | A4q B4e A4 G4 F#4 | G4h. | B5q G5e A5 B5 G5 | A5q D5e E5 F#5 D5 | G5q E5e F#5 G5 D5 | C#5q B4e C#5 A4q | A4e B4 C#5 D5 E5 F#5 | G5q F#5 E5 | F#5 A4 C#5 | D5h. | D5q G4e F#4 G4q | E5 G4e F#4 G4q | D5 C5 B4 | A4e G4 F#4 G4 A4q | D4e E4 F#4 G4 A4 B4 | C5q B4 A4 | B4e D5 G4q F#4 | G4h. |' },
  { id: 'jesus', title: 'Jesús, alegría de los hombres', composer: 'J. S. Bach', fifths: 1, beats: 9, beatType: 8, tempo: 100, level: 3, tags: ['violin', 'piano'],
    notes: 're G4 A4 B4 D5 C5 C5 E5 D5 | D5 G5 F#5 G5 D5 B4 G4 A4 B4 | C5 D5 E5 D5 C5 B4 A4 B4 G4 | F#4 G4 A4 D4 F#4 A4 C5 B4 A4 | B4 G4 A4 B4 D5 C5 C5 E5 D5 | D5 G5 F#5 G5 D5 B4 G4 A4 B4 | E4 D5 C5 B4 A4 G4 D4 G4 F#4 | G4h.~ G4q. |' },
  { id: 'arpegio-do', title: 'Estudio de arpegio en do', composer: 'Cuerdas Novatas', fifths: 0, beats: 4, beatType: 4, tempo: 76, level: 1, octaveDown: true, tags: ['guitarra'],
    notes: `${rep(2, 'C4e G4 C5 E5 C5 G4 C5 G4 |')} ${rep(2, 'A3e A4 C5 E5 C5 A4 C5 A4 |')} ${rep(2, 'D4e A4 D5 F5 D5 A4 D5 A4 |')} ${rep(2, 'G3e G4 B4 F5 B4 G4 B4 G4 |')} [C4 E4 G4 C5 E5]w |` },
  { id: 'andaluza', title: 'Cadencia andaluza', composer: 'Tradicional', fifths: 0, mode: 'menor', beats: 4, beatType: 4, tempo: 84, level: 2, octaveDown: true, tags: ['guitarra'],
    notes: `${rep(2, 'A3e E4 A4 C5 E5 C5 A4 E4 | G3e D4 G4 B4 G5 B4 G4 D4 | F4e A4 C5 F5 C5 A4 F4 A4 | E3e B3 E4 G#4 B4 G#4 E4 B3 |')} [A3 E4 A4 C5 E5]w |` },
  { id: 'sol-naciente', title: 'La casa del sol naciente (arpegio)', composer: 'Tradicional', fifths: 0, mode: 'menor', beats: 6, beatType: 8, tempo: 100, level: 2, octaveDown: true, tags: ['guitarra'],
    notes: [arp('A3', 'A4', 'C5', 'E5'), arp('C4', 'G4', 'C5', 'E5'), arp('D4', 'A4', 'D5', 'F#5'), arp('F4', 'A4', 'C5', 'F5'), arp('A3', 'A4', 'C5', 'E5'), arp('E3', 'G#4', 'B4', 'E5'), arp('A3', 'A4', 'C5', 'E5'), arp('E3', 'G#4', 'B4', 'E5'),
      arp('A3', 'A4', 'C5', 'E5'), arp('C4', 'G4', 'C5', 'E5'), arp('D4', 'A4', 'D5', 'F#5'), arp('F4', 'A4', 'C5', 'F5'), arp('A3', 'A4', 'C5', 'E5'), arp('E3', 'G#4', 'B4', 'E5'), '[A3 E4 A4 C5 E5]h. |'].join(' ') },
  { id: 'romance', title: 'Romance', composer: 'Anónimo español', fifths: 1, mode: 'menor', beats: 3, beatType: 4, tempo: 84, level: 3, octaveDown: true, tags: ['guitarra'],
    notes: [rom('E3', 'B4', 'G4', 'B5', 'B5', 'B5'), rom('E3', 'B4', 'G4', 'B5', 'A5', 'G5'), rom('E3', 'B4', 'G4', 'G5', 'F#5', 'E5'), rom('E3', 'B4', 'G4', 'E5', 'G5', 'B5'),
      rom('E3', 'B4', 'G4', 'E6', 'E6', 'E6'), rom('E3', 'B4', 'G4', 'E6', 'D6', 'C6'), rom('A3', 'E5', 'C5', 'C6', 'B5', 'A5'), rom('A3', 'E5', 'C5', 'A5', 'B5', 'C6'),
      rom('B3', 'F#5', 'D#5', 'B5', 'C6', 'B5'), rom('B3', 'F#5', 'D#5', 'D#6', 'C6', 'B5'), rom('E3', 'B4', 'G4', 'B5', 'A5', 'G5'), rom('E3', 'B4', 'G4', 'G5', 'F#5', 'E5'),
      rom('B3', 'B4', 'A4', 'F#5', 'F#5', 'F#5'), rom('B3', 'B4', 'A4', 'F#5', 'G5', 'F#5'), rom('E3', 'B4', 'G4', 'E5', 'E5', 'E5'), '[E3 G4 B4 E5]h. |'].join(' ') },
  { id: 'alegria-piano', title: 'Himno a la alegría a dos manos', composer: 'L. van Beethoven', fifths: 0, beats: 4, beatType: 4, tempo: 92, level: 1, tags: ['piano'],
    notes: 'E4q E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4q. D4e D4h | E4q E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4q. C4e C4h |',
    left: 'C3w | [B2 G3]w | C3w | [C3 E3]h [B2 G3]h | C3w | [B2 G3]w | C3w | [B2 G3]h [C3 E3]h |' },
  { id: 'minueto-piano', title: 'Minueto en sol a dos manos', composer: 'C. Petzold', fifths: 1, beats: 3, beatType: 4, tempo: 96, level: 3, tags: ['piano'],
    notes: 'D5q G4e A4 B4 C5 | D5q G4 G4 | E5 C5e D5 E5 F#5 | G5q G4 G4 | C5 D5e C5 B4 A4 | B4q C5e B4 A4 G4 | F#4q G4e A4 B4 G4 | A4h. |',
    left: '[G3 B3 D4]h A3q | B3h. | C4h. | B3h. | A3h. | G3h. | D4q B3 G3 | D4 D3e C4 B3 A3 |' },
];

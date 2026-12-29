// Repertorio incluido. Todas las melodías son tradicionales o de dominio público.
import type { SongDef } from '../core/dsl';
import type { Mode } from '../core/music';
import scores from './scores.json';
import { tr, trAll } from '../i18n';

export type Level = 1 | 2 | 3;
export type Genre = 'infantil' | 'clasica' | 'piano' | 'cine' | 'folk' | 'latina' | 'jazz' | 'italia' | 'navidad' | 'originales' | 'estudio';
export interface Song extends SongDef { level: Level; tags: string[]; genre?: Genre }

const rep = (n: number, s: string) => Array(n).fill(s).join(' ');
/** Romance: bajo + melodía en la primera cuerda con dos voces interiores, en tresillos. */
const rom = (bass: string, a: string, b: string, ...m: string[]) =>
  `${m.map((x, i) => `${i ? x : `[${bass} ${x}]`}et ${a} ${b}`).join(' ')} |`;
const arp = (b: string, x: string, y: string, z: string) => `${b}e ${x} ${y} ${z} ${y} ${x} |`;

const TETRIS = 'E5q B4e C5 D5q C5e B4 | A4q A4e C5 E5q D5e C5 | B4q. C5e D5q E5 | C5q A4 A4h | re D5q F5e A5q G5e F5 | E5q. C5e E5q D5e C5 | B4q B4e C5 D5q E5 | C5q A4 A4h |';
const GRUTA = 'B3e C#4 D4 E4 F#4 D4 F#4q | E#4e C#4 E#4q E4e C4 E4q | B3e C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4h |';

const NAMES = new Set(['title', 'composer']);
export const SONGS: Song[] = trAll([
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

  // ───── Temas famosos en el cine y los videojuegos, de dominio público ─────
  { id: 'korobeiniki', title: 'Korobéiniki (tema de Tetris)', composer: 'Tradicional rusa', fifths: 0, mode: 'menor', beats: 4, beatType: 4, tempo: 138, level: 2, tags: ['violin', 'guitarra'], genre: 'cine',
    harmony: 'E|Am|E|Am|Dm|C|E|Am|Am|E|Am|E|Am|E|Am|E|E|Am|E|Am|Dm|C|E|Am',
    notes: TETRIS + ' E5h C5 | D5 B4 | C5 A4 | G#4 B4 | E5 C5 | D5 B4 | C5q E5 A5h | G#5w | ' + TETRIS },
  { id: 'gruta', title: 'En la gruta del rey de la montaña', composer: 'Edvard Grieg', fifths: 2, mode: 'menor', beats: 4, beatType: 4, tempo: 116, level: 2, tags: ['violin'], genre: 'cine',
    notes: `${GRUTA} F#4e G#4 A#4 B4 C#5 A#4 C#5q | D5e A#4 D5q C#5e A#4 C#5q | F#4e G#4 A#4 B4 C#5 A#4 C#5q | D5e A#4 D5q C#5h | ${GRUTA} B3e C#4 D4 E4 F#4 D4 F#4q | E#4e C#4 E#4q E4e C4 E4q | B3e C#4 D4 E4 F#4 D4 F#4 B4 | B4q F#4 B4h |` },
  { id: 'manana', title: 'La mañana (Peer Gynt)', composer: 'Edvard Grieg', fifths: 2, beats: 6, beatType: 8, tempo: 84, level: 1, tags: ['violin'], genre: 'cine', harmony: 'D|D|D|D|D|D|D|D',
    notes: 'A5e F#5 E5 D5 E5 F#5 | A5 F#5 E5 D5 E5s F#5 E5 F#5 | A5e F#5 A5 B5 F#5 B5 | A5 F#5 E5 D5q. | A4e F#4 E4 D4 E4 F#4 | A4 F#4 E4 D4 E4s F#4 E4 F#4 | A4e F#4 A4 B4 F#4 B4 | A4 F#4 E4 D4q. |' },
  { id: 'cisnes', title: 'El lago de los cisnes (tema)', composer: 'P. I. Chaikovski', fifths: 2, mode: 'menor', beats: 4, beatType: 4, tempo: 88, level: 2, tags: ['violin'], genre: 'cine', harmony: 'Bm|Bm|G Em|Bm|Bm|Bm|G Em|Bm',
    notes: 'F#5h B4e C#5 D5 E5 | F#5q. D5e F#5q. D5e | F#5q. B4e D5e B4 G4 D5 | B4h re E5 D5 C#5 | F#5h B4e C#5 D5 E5 | F#5q. D5e F#5q. D5e | F#5q. B4e D5e B4 G4 D5 | B4w |' },
  { id: 'tell', title: 'Guillermo Tell (galope)', composer: 'Gioachino Rossini', fifths: 1, beats: 2, beatType: 4, tempo: 132, level: 3, tags: ['violin'], genre: 'cine',
    notes: 'D4s D4 | D4e D4s D4 D4e D4s D4 | G4e A4 B4 D4s D4 | D4e D4s D4 G4e B4s B4 | A4e F#4 D4 D4s D4 | D4e D4s D4 D4e D4s D4 | G4e A4 B4 G4s B4 | D5q~ D5s C5 B4 A4 | G4e B4 G4 |' },
  { id: 'cancan', title: 'Can-can (Orfeo en los infiernos)', composer: 'Jacques Offenbach', fifths: 2, beats: 2, beatType: 4, tempo: 138, level: 2, tags: ['violin'], genre: 'cine', harmony: 'D|A7|D|D|A7|A7|D|A7|D|A7|D|D|A7|A7|D A7|D',
    notes: 'D4h | E4e G4 F#4 E4 | A4q A4 | A4e B4 F#4 G4 | E4q E4 | E4e G4 F#4 E4 | D4e D5 C#5 B4 | A4e G4 F#4 E4 | D4h | E4e G4 F#4 E4 | A4q A4 | A4e B4 F#4 G4 | E4q E4 | E4e G4 F#4 E4 | D4e A4 E4 F#4 | D4h |' },
  { id: 'valquirias', title: 'Cabalgata de las valquirias (tema)', composer: 'Richard Wagner', fifths: 2, mode: 'menor', beats: 9, beatType: 8, tempo: 126, level: 3, tags: ['violin'], genre: 'cine', harmony: 'Bm|Bm|D|D|Bm|Bm|D|Bm',
    notes: 'B4e. F#4s B4e D5q. B4q. | D5e. B4s D5e F#5q. D5q. | F#5e. D5s F#5e A5q. A4q. | D5e. A4s D5e F#5h. | B4e. F#4s B4e D5q. B4q. | D5e. B4s D5e F#5q. D5q. | F#5e. D5s F#5e A5q. A4q. | D5e. B4s D5e B4h. |' },

  // ───── Originales de Cuerdas Novatas ─────
  { id: 'camino-norte', title: 'Camino del norte', composer: 'Cuerdas Novatas, aire épico', fifths: 2, beats: 4, beatType: 4, tempo: 76, level: 1, tags: ['violin'], genre: 'originales', harmony: 'D|Bm|G|A|D|A G|G A|D|Bm|G|D|A|Bm|G A|D|D',
    notes: 'A4q. F#4e D5h | C#5q B4 F#4h | G4q. A4e B4q D5 | A4h. rq | A4q. F#4e D5h | E5q D5 B4h | G4q B4 A4 C#5 | D5w | F#5q. E5e D5q B4 | D5h B4 | A4q D5 F#5 D5 | E5h. A4q | F#5q. E5e D5q B4 | G4q B4 E5 C#5 | D5w~ | D5w |' },
  { id: 'vals-jardin', title: 'Vals del jardín', composer: 'Cuerdas Novatas, aire de película animada', fifths: -1, beats: 3, beatType: 4, tempo: 132, level: 2, tags: ['piano'], genre: 'originales', harmony: 'F|Am|Bb|C7|Dm|Am|C7|F|Dm|Dm|Bb|F|Gm|F|C7|F',
    notes: 'C5h A4q | E5h C5q | D5q C5 Bb4 | G4h. | A4h F4q | C5h A4q | Bb4q D5 E5 | F5h. | F5h E5q | D5h A4q | Bb4q C5 D5 | C5h. | D5q C5 Bb4 | A4h C5q | Bb4q G4 E4 | F4h. |',
    left: 'F3q [A3 C4] [A3 C4] | A3 [C4 E4] [C4 E4] | Bb2 [F3 D4] [F3 D4] | C3 [E3 Bb3] [E3 Bb3] | D3 [F3 A3] [F3 A3] | A2 [E3 C4] [E3 C4] | C3 [E3 Bb3] [E3 Bb3] | F3 [A3 C4] [A3 C4] | D3 [F3 A3] [F3 A3] | D3 [F3 A3] [F3 A3] | Bb2 [D3 F3] [D3 F3] | F3 [A3 C4] [A3 C4] | G2 [D3 Bb3] [D3 Bb3] | F2 [C3 A3] [C3 A3] | C3 [E3 Bb3] [E3 Bb3] | F2h. |' },
  { id: 'cuenta', title: 'Cuenta regresiva', composer: 'Cuerdas Novatas, aire de suspenso', fifths: 0, mode: 'menor', beats: 4, beatType: 4, tempo: 104, level: 2, tags: ['violin'], genre: 'originales', harmony: 'Am|F|C|G|Am|F|C|G|Am|F|Am|G|Am|F|G|Am',
    notes: 'A4e E4 C5 E4 A4 E4 C5 E4 | A4 F4 C5 F4 A4 F4 C5 F4 | G4 E4 C5 E4 G4 E4 C5 E4 | G4 D4 B4 D4 G4 D4 B4 D4 | A4 E4 C5 E4 A4 E4 C5 E4 | A4 F4 C5 F4 A4 F4 C5 F4 | G4 E4 C5 E4 G4 E4 C5 E4 | G4 D4 B4 D4 G4 D4 B4 D4 | E5h C5 | F5 C5 | E5q. D5e C5q E5 | D5h. B4q | E5q. D5e C5h | F5q. E5e C5h | B4q. C5e D5h | A4w |' },
  { id: 'nivel-uno', title: 'Nivel uno', composer: 'Cuerdas Novatas, aire de consola antigua', fifths: 0, beats: 4, beatType: 4, tempo: 144, level: 2, tags: ['violin', 'guitarra'], genre: 'originales', harmony: 'C|G|C|G|C|F|G|C',
    notes: 'C5e r G4 r E5 r C5 r | D5 D5 B4 G4 D5q r | E5e F5 G5 E5 C5q G4 | A4e B4 C5 D5 G4q r | C5e r G4 r E5 r C5 r | F5 E5 D5 C5 A4q C5 | B4e C5 D5 B4 G4q D5 | C5q G4e G4 C5h |' },
  { id: 'fanfarria', title: 'Fanfarria de los novatos', composer: 'Cuerdas Novatas, aire de aventura espacial', fifths: 1, beats: 4, beatType: 4, tempo: 108, level: 2, tags: ['violin'], genre: 'originales', harmony: 'G|G|G C|G|C|G|D|G',
    notes: 'D4q G4e. G4s G4q B4 | D5h. B4e C5 | D5q B4 E5 C5 | D5w | G5q. F#5e E5q C5 | D5q B4 G4 B4 | A4q C5 B4 F#4 | G4w |' },
  { id: 'avenida', title: 'Avenida sin nombre', composer: 'Cuerdas Novatas, aire de rock en español', fifths: 1, mode: 'menor', beats: 4, beatType: 4, tempo: 118, level: 2, tags: ['guitarra', 'violin'], genre: 'originales', harmony: 'Em|C|G|D|Em|C|G|D|Em|C|G|D|Em|C|D|Em',
    notes: 'E5q. D5e B4q G4 | C5q. B4e G4h | B4q. A4e G4q B4 | A4h. re B4 | E5q. D5e B4q G4 | C5q D5 E5h | D5q. B4e G4q A4 | F#4h. rq | G5q. F#5e E5q B4 | E5q. D5e C5h | D5q. C5e B4q G4 | A4h F#4 | G5q. F#5e E5q B4 | C5q D5 E5 G5 | F#5q. E5e D5q B4 | E5w |' },
], NAMES);
/** Partituras en archivo, preparadas con tools/repertorio.mjs. */
export const SCORES = trAll(scores, NAMES) as { id: string; title: string; composer: string; genre: Genre; level: Level; fifths: number; mode: Mode }[];
const OF: Record<string, Genre> = { estrellita: 'infantil', corderito: 'infantil', luna: 'infantil', martinillo: 'infantil', hanschen: 'infantil', susanna: 'folk', cascabeles: 'navidad', marinero: 'folk', gracia: 'folk', verdes: 'folk', 'arpegio-do': 'estudio', andaluza: 'estudio', 'sol-naciente': 'folk', 'alegria-piano': 'piano', 'minueto-piano': 'piano' };
export const genreOf = (s: Song): Genre => s.genre ?? OF[s.id] ?? 'clasica';
export const GENRES: [Genre, string][] = [['infantil', tr('Para empezar')], ['clasica', tr('Clásica')], ['piano', tr('Piano clásico')], ['cine', tr('Cine y videojuegos')], ['folk', tr('Folclor')], ['latina', tr('Latina')], ['jazz', tr('Jazz y blues')], ['italia', tr('Italiana')], ['navidad', tr('Navidad')], ['originales', tr('Originales')], ['estudio', tr('Estudios')]];

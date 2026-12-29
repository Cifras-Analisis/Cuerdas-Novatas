import { spell } from '../core/music';
/** Escribe una altura en la notación compacta de las lecciones: «F#4». */
export const tok = (m: number, fifths = 0) => { const s = spell(m, fifths); return `${'CDEFGAB'[s.step]}${s.alter > 0 ? '#' : s.alter < 0 ? 'b' : ''}${s.octave}`; };

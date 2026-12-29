import { describe, expect, it } from 'vitest';
import { capos, chordsIn, degree, distance, fitVoice, guessKey, keyText, moveText, readChord, shapeOf, unique, writeChord, type Chord } from '../src/core/harmony';
import { instrument } from '../src/core/instruments';

const list = (t: string) => t.split(' ').map((x) => readChord(x)!);
const key = (t: string) => keyText(guessKey(list(t)), 'letras');
describe('acordes por nombre', () => {
  it('lee letras y solfeo', () => {
    expect(['C', 'Am7', 'F#m', 'Bb', 'Dsus4', 'G/B', 'Cmaj7', 'Bm7b5', 'E7(#9)', 'Cadd9', 'A°'].map((x) => readChord(x)?.root)).toEqual([0, 9, 6, 10, 2, 7, 0, 11, 4, 0, 9]);
    expect(['Do', 'Lam7', 'Fa#m', 'Sib', 'SOL', 'Rem', 'RE-7', 'Mim', 'Sol/Si'].map((x) => readChord(x)?.root)).toEqual([0, 9, 6, 10, 7, 2, 2, 4, 7]);
    for (const x of ['Hola', 'Dame', 'Amor', 'casa', 'Era', 'la', 'mi', 'Solo', 'Sin', 'Eres', 'Cada', 'De', 'Al', 'Fama']) expect(readChord(x), x).toBeNull();
  });
  it('deduce la tonalidad', () => {
    expect(key('G D Em C')).toBe('G mayor'); expect(key('Am F C G')).toBe('A menor'); expect(key('C G Am F')).toBe('C mayor');
    expect(key('Bm G D A')).toBe('B menor'); expect(key('A F#m D E')).toBe('A mayor'); expect(key('Am Dm E7 Am')).toBe('A menor'); expect(key('G B C Cm')).toBe('G mayor');
    expect(key('Bm F# A E G D Em F#')).toBe('B menor'); expect(key('D G A D')).toBe('D mayor'); expect(key('F Bb C7 F')).toBe('F mayor');
  });
  it('cambia de tono un texto y conserva la letra y las columnas', () => {
    const t = 'Intro: G  D | Em  C (x2)\n\nG         D\nLa luna sale ya\n    Em      C\nSol y sombra [G]en mi [D/F#]calle';
    const k = guessKey(chordsIn(t)), r = moveText(t, 3, k, 'letras').split('\n');
    expect(r[0]).toBe('Intro: Bb F | Gm  Eb (x2)');
    expect(r[2]).toBe('Bb        F'); expect(r[3]).toBe('La luna sale ya'); expect(r[4]).toBe('    Gm      Eb'); expect(r[5]).toBe('Sol y sombra [Bb]en mi [F/A]calle');
    expect(moveText('Lam  Fa  Do  Sol', 2, guessKey(chordsIn('Lam  Fa  Do  Sol')), 'solfeo')).toBe('Sim  Sol Re  La');
    expect(moveText('G - D - Em - C', 2, { root: 7, minor: false }, 'letras')).toBe('A - E - F#m - D');
    expect(moveText('|G|D|Em|C|', -2, { root: 7, minor: false }, 'letras')).toBe('|F|C|Dm|Bb|');
  });
  it('ida y vuelta por los doce tonos', () => {
    for (const t of ['G D Em C', 'Am Dm E7', 'Bm G D A', 'A F#m D E', 'Dm Gm A7 Bb']) { const k = guessKey(list(t)); for (let s = -6; s <= 6; s++) expect(moveText(moveText(t, s, k, 'letras'), -s, { ...k, root: (k.root + s + 12) % 12 }, 'letras').split(/ +/).join(' ')).toBe(t); }
  });
  it('grados', () => {
    const k = guessKey(list('G D Em C'));
    expect(list('G D Em C F Am B7').map((c) => degree(c, k))).toEqual(['I', 'V', 'vi', 'IV', '♭VII', 'ii', 'III']);
  });
  it('el capo suena igual y evita cejillas', () => {
    const c = capos(list('Bb F Gm Eb'))[0];
    expect(c.fret).toBe(3); expect(c.chords.map((x) => writeChord(x, { root: 7, minor: false }))).toEqual(['G', 'D', 'Em', 'C']);
    expect(capos(list('G D Em C'))[0].fret).toBe(0);
  });
  it('todos los nombres tienen una posición en la guitarra', () => {
    const g = instrument('guitarra');
    for (const r of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) for (const s of ['', 'm', '7', 'm7', 'maj7', 'M7', 'sus4', 'sus2', 'add9', 'dim', 'dim7', 'm7b5', '9', '6', 'm6', '+', '-7', '11']) expect(shapeOf(g, readChord(r + s) as Chord), r + s).toBeDefined();
    expect(unique(list('G D G Em D'))).toHaveLength(3);
  });
});
describe('voz', () => {
  it('sube o baja lo justo para que quepa la melodía', () => {
    // una melodía de do4 a mi5 para quien llega cómodo a do5
    const f = fitVoice({ lo: 60, hi: 76 }, { lo: 53, hi: 72 })[0];
    expect(f.semis).toBe(-6); expect(f.above).toBeGreaterThanOrEqual(0); expect(f.below).toBeGreaterThanOrEqual(0);
    // si ya queda cómoda, no se toca
    expect(fitVoice({ lo: 55, hi: 67 }, { lo: 50, hi: 72 })[0].semis).toBe(0);
    // un hombre canta una octava abajo la canción de una mujer sin cambiar el tono
    const m = fitVoice({ lo: 62, hi: 72 }, { lo: 45, hi: 64 })[0];
    expect([m.semis, m.octave]).toEqual([0, -12]);
  });
  it('dice la distancia con palabras', () => { expect([1, 2, 3, 4, 5, -6].map(distance)).toEqual(['un semitono', 'un tono', 'un tono y medio', 'dos tonos', 'dos tonos y medio', 'tres tonos']); });
});

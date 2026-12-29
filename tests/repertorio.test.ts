// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROGRESSIONS } from '../src/content/progressions';
import { GENRES, genreOf, SCORES, SONGS } from '../src/content/songs';
import { songXml } from '../src/core/dsl';
import { bestShift } from '../src/core/adapt';
import { importFile, openMxl } from '../src/core/files';
import { instrument } from '../src/core/instruments';
import { chordsIn, guessKey, readChord } from '../src/core/harmony';
import { chordText, readScore, transpose } from '../src/core/score';

describe('partituras incluidas', () => {
  it('cada ficha tiene su archivo y ningún archivo sobra', () => {
    expect(readdirSync('public/partituras').sort()).toEqual(SCORES.map((x) => `${x.id}.mxl`).sort());
    expect(new Set([...SCORES, ...SONGS].map((x) => x.id)).size).toBe(SCORES.length + SONGS.length);
    const names = GENRES.map((g) => g[0]);
    for (const x of [...SCORES.map((y) => y.genre), ...SONGS.map(genreOf)]) expect(names).toContain(x);
  });
  // las melodías se leen todas; de piano basta una corta, las largas se revisan en la app
  for (const x of SCORES.filter((y) => y.genre !== 'piano' || y.id === 'minueto-114')) it(x.title, async () => {
    const file = new File([readFileSync(`public/partituras/${x.id}.mxl`)], `${x.id}.mxl`), s = readScore((await importFile(file)).xml);
    expect([s.title, s.composer, s.measures[0].fifths, s.measures[0].mode]).toEqual([x.title, x.composer, x.fifths, x.mode]);
    expect(s.notes.length).toBeGreaterThan(25);
    expect(s.measures.filter((m) => m.odd).length).toBeLessThanOrEqual(2);
    if (x.genre !== 'piano') { const c = chordsIn(chordText(s)); expect(c.length).toBeGreaterThan(3); }
  });
});

describe('acordes', () => {
  it('las series se leen enteras', () => { for (const p of PROGRESSIONS) for (const [n, c] of p.parts) { for (const k of c.split(' ')) expect(readChord(k), `${p.title} ${n} ${k}`).not.toBeNull(); expect(chordsIn(c)).toHaveLength(c.split(' ').length); expect([6, 8]).toContain(p.pattern.length); } });
  it('hay un compás de acordes por cada compás de música', () => { for (const s of SONGS) if (s.harmony) { const x = readScore(songXml(s)), pick = x.measures[0].pickup ? 1 : 0; expect(s.harmony.split('|').length, s.title).toBe(x.measures.length - pick); } });
  it('transponer mueve también los acordes y las armaduras', () => {
    const s = readScore(songXml({ id: 'x', title: 'x', fifths: 1, beats: 4, beatType: 4, tempo: 90, notes: 'G4q B4 D5 G5 | F#4w |', harmony: 'G Em|D7' }));
    expect(chordText(s)).toBe('G  Em  D7');
    transpose(s, 3);
    const t = readScore(s.doc);
    expect(chordText(t)).toBe('Bb  Gm  F7');
    expect(t.measures[0].fifths).toBe(-2);
    expect(t.notes[0].midi).toBe(70);
    expect(guessKey(chordsIn(chordText(t)))).toEqual({ root: 10, minor: false });
  });
});

describe('adaptar', () => {
  it('en el piano una pieza aguda se queda en su octava', () => {
    const s = openMxl(new Uint8Array(readFileSync('public/partituras/campanella.mxl')));
    expect(bestShift(s, instrument('piano'))).toBe(0);
    expect(s.parts).toHaveLength(1);
  });
});

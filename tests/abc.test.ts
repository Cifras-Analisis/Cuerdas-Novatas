// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { abcToXml, isAbc, readKey } from '../src/core/abc';
import { readScore } from '../src/core/score';

const REEL = `X:1
T:Prueba <b>
C:Tradicional
M:4/4
L:1/8
Q:1/4=120
K:Gmaj
D2|:"G"G2BG dGBG|(3ABA G2 F>E D2|1 "C"[Gce]4 z2 D2:|2 G4- G2|]
`;
const read = (t: string, o = {}) => readScore(abcToXml(t, o).xml);

describe('melodías ABC', () => {
  it('conoce tonalidades y modos', () => {
    expect(readKey('Gmaj').fifths).toBe(1); expect(readKey('Amix').fifths).toBe(2); expect(readKey('Edor').fifths).toBe(2); expect(readKey('Bm').fifths).toBe(2);
    expect(readKey('Bb').fifths).toBe(-2); expect(readKey('F#m').fifths).toBe(3); expect(readKey('Aminor')).toEqual({ fifths: 0, mode: 'minor' });
  });
  it('lee alturas, figuras, anacrusa y título', () => {
    const s = read(REEL), n = s.notes;
    expect(s.title).toBe('Prueba <b>'); expect(s.composer).toBe('Tradicional'); expect(s.tempo).toBe(120); expect(s.measures[0].fifths).toBe(1);
    expect(n[0]).toMatchObject({ midi: 62, on: 0, dur: 1 }); expect(n[1]).toMatchObject({ midi: 67, on: 1 });
    expect(n.slice(1, 8).map((x) => x.midi)).toEqual([67, 71, 67, 74, 67, 71, 67]);
  });
  it('lee tresillos, puntillos con > y alteraciones de la armadura', () => {
    const s = read(REEL), b = s.notes.filter((n) => n.measure === 2);
    expect(b.map((x) => x.midi)).toEqual([69, 71, 69, 67, 66, 64, 62]);
    expect(b.map((x) => Number(x.dur.toFixed(3)))).toEqual([0.333, 0.333, 0.333, 1, 0.75, 0.25, 1]);
  });
  it('conserva repeticiones, casillas, acordes y ligaduras', () => {
    const { xml } = abcToXml(REEL);
    expect(xml.match(/<repeat direction="forward"\/>/g)?.length).toBe(1); expect(xml.match(/<repeat direction="backward"\/>/g)?.length).toBe(1);
    expect(xml).toContain('<ending number="1" type="start"/>'); expect(xml).toContain('<ending number="2" type="start"/>'); expect(xml).toContain('<harmony');
    const s = readScore(xml), c = s.notes.filter((n) => n.measure === 3);
    expect(c.slice(0, 3).map((n) => n.midi)).toEqual([67, 72, 76]); expect(s.notes[s.notes.length - 1]).toMatchObject({ midi: 67, dur: 3 });
  });
  it('octavas, sostenidos que duran el compás y cambio de tono', () => {
    const s = read("X:1\nM:4/4\nL:1/4\nK:C\n^F F =F c'|F, C, _B, z|[K:D]F G A B|");
    expect(s.notes.map((n) => n.midi)).toEqual([66, 66, 65, 84, 53, 48, 58, 66, 67, 69, 71]);
  });
  it('acepta el texto suelto de The Session', () => {
    const s = read('|:d2dA BAFA|ABdA BAFA:|\n', { meter: '4/4', key: 'Dmajor', title: 'Cooley’s' });
    expect(s.notes.length).toBe(15); expect(s.measures.length).toBe(2); expect(s.title).toBe('Cooley’s');
  });
  it('no se atasca con basura', () => {
    for (const t of ['X:1\nK:C\n|||||', 'X:1\nK:C\nhu (3', '']) expect(() => abcToXml(t)).toThrow(/No encontré/);
    const t0 = Date.now(); try { abcToXml(`X:1\nK:C\n${'[A'.repeat(40000)}`); } catch { /* da igual */ } expect(Date.now() - t0).toBeLessThan(3000);
    expect(isAbc(REEL)).toBe(true); expect(isAbc('Am F C G')).toBe(false);
  });
});

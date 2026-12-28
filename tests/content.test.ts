// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseTokens, songXml, DIV } from '../src/core/dsl';
import { onlyPart, readScore, setDuration, setPitch, tidy, toRest, transpose, xmlOf, insertAfter, setKey } from '../src/core/score';
import { SONGS } from '../src/content/songs';
import { fingerScore } from '../src/core/fingering';
import { instrument } from '../src/core/instruments';
import { midi } from '../src/core/music';

describe('repertorio', () => {
  for (const s of SONGS) it(`${s.title}: compases completos y tocables`, () => {
    const full = (s.beats * 4 * DIV) / s.beatType;
    const lens = parseTokens(s.notes).map((b) => b.reduce((a, t) => a + t.dur, 0));
    const pick = lens[0] < full ? lens[0] : 0;
    lens.forEach((l, i) => {
      if (i === 0 && pick) return;
      expect(l, `compás ${i + 1}`).toBe(pick && i === lens.length - 1 ? full - pick : full);
    });
    if (s.left) parseTokens(s.left).forEach((b, i) => expect(b.reduce((a, t) => a + t.dur, 0), `izquierda ${i + 1}`).toBe(full));
    const sc = readScore(songXml(s));
    tidy(sc.doc);
    expect(sc.measures.some((m) => m.odd)).toBe(false);
    expect(sc.title).toBe(s.title);
    const ins = instrument(s.tags.find((t) => ['violin', 'guitarra', 'piano'].includes(t))!);
    const f = fingerScore(ins, sc.notes.map((n) => ({ ...n, sp: n.written })));
    if (ins.family !== 'teclado') for (const n of sc.notes) {
      const x = f.get(n.id);
      expect(x, `${s.title} ${n.id} MIDI ${n.midi}`).toBeDefined();
      expect(ins.strings[x!.string] + x!.fret).toBe(n.midi);
    }
  });
});

const base = { id: 'x', title: 'Prueba', fifths: 0, beats: 4, beatType: 4, tempo: 80 };
describe('edición', () => {
  it('une ligaduras y respeta alteraciones', () => {
    const s = readScore(songXml({ ...base, notes: 'C4h~ C4q F#4 | F#4q F4 r G4 |' }));
    tidy(s.doc);
    expect(s.notes.map((n) => [n.midi, n.on, n.dur])).toEqual([[60, 0, 3], [66, 3, 1], [66, 4, 1], [65, 5, 1], [67, 7, 1]]);
    expect([...s.doc.getElementsByTagName('accidental')].map((a) => a.textContent)).toEqual(['sharp', 'sharp', 'natural']);
  });
  it('cambia altura, duración, silencio e inserta', () => {
    let s = readScore(songXml({ ...base, notes: 'C4q D4 E4 F4 |' }));
    setPitch(s, 'n1', { step: 4, alter: 1, octave: 4 }); setDuration(s, 'n2', 'half', 0); toRest(s, 'n3');
    s = readScore(xmlOf(s));
    expect(s.notes.map((n) => [n.midi, n.dur])).toEqual([[68, 1], [62, 2], [65, 1]]);
    expect(s.measures[0].odd).toBe(true);
    insertAfter(s, 'n4');
    expect(readScore(xmlOf(s)).notes).toHaveLength(4);
  });
  it('transpone y cambia armadura', () => {
    const s = readScore(songXml({ ...base, notes: 'C4q E4 G4 B4 |' }));
    transpose(s, 2);
    let t = readScore(xmlOf(s));
    expect(t.measures[0].fifths).toBe(2);
    expect(t.notes.map((n) => n.midi)).toEqual([62, 66, 69, 73]);
    expect(t.doc.getElementsByTagName('accidental')).toHaveLength(0);
    setKey(t, 1); t = readScore(xmlOf(t));
    expect(t.notes.map((n) => n.midi)).toEqual([62, 66, 69, 72]);
  });
  it('despliega repeticiones con casillas', () => {
    const m = (n: number, l = '', r = '') => `<measure number="${n}">${l}<note><rest/><duration>4</duration><voice>1</voice></note>${r}</measure>`;
    const x = `<score-partwise><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1">${m(1)}${m(2, '<barline location="left"><ending number="1" type="start"/></barline>', '<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>')}${m(3, '<barline location="left"><ending number="2" type="start"/></barline>', '<barline location="right"><ending number="2" type="stop"/></barline>')}${m(4)}</part></score-partwise>`;
    expect(readScore(x).order).toEqual([0, 1, 0, 2, 3]);
  });
  it('la guitarra suena una octava abajo y se puede aislar una parte', () => {
    const s = readScore(songXml({ ...base, octaveDown: true, notes: 'C4w |' }));
    expect(s.notes[0].midi).toBe(midi('C3'));
    expect(readScore(onlyPart(s, 0)).notes).toHaveLength(1);
  });
});

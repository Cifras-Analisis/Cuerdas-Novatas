// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DIV, parseTokens, songXml } from '../src/core/dsl';
import { INSTRUMENTS } from '../src/core/instruments';
import { midiOf, mod, SCALES } from '../src/core/music';
import { readScore } from '../src/core/score';
import { scaleDef } from '../src/views/Tools';

describe('escalas', () => {
  for (const ins of INSTRUMENTS) it(ins.name, () => {
    for (let r = 0; r < 12; r++) for (const s of SCALES) for (const o of [1, 2, 3]) {
      const d = scaleDef(ins, r, s.id, o), bars = parseTokens(d.notes), notes = bars.flat().map((t) => midiOf(t.pitches[0]) + ins.transpose);
      bars.forEach((b) => expect(b.reduce((a, t) => a + t.dur, 0), `${d.title} ${d.notes}`).toBe(4 * DIV));
      const up = notes.slice(0, (notes.length + 1) / 2), octs = (up.length - 1) / s.steps.length;
      expect(up.map((m) => m - up[0])).toEqual([...Array.from({ length: octs }, (_, k) => s.steps.map((x) => x + 12 * k)).flat(), octs * 12]);
      expect(mod(notes[0], 12)).toBe(r);
      expect(Math.min(...notes) >= ins.range[0] && Math.max(...notes) <= ins.range[1], `${ins.id} ${d.title} ${up[0]} a ${up[up.length - 1]}`).toBe(true);
      expect(Math.abs(d.fifths)).toBeLessThanOrEqual(7);
    }
    for (const s of SCALES) expect(readScore(songXml(scaleDef(ins, 2, s.id, 1))).measures.some((m) => m.odd)).toBe(false);
  });
});

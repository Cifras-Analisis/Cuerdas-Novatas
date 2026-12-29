// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCORES, SONGS } from '../src/content/songs';
import { songXml } from '../src/core/dsl';
import { openMxl } from '../src/core/files';
import { timeline } from '../src/core/player';
import { readScore } from '../src/core/score';
import { partsOf, rangeOf, suggest } from '../src/core/sections';

const song = (id: string) => readScore(songXml(SONGS.find((s) => s.id === id)!));
describe('partes A, B, C y D', () => {
  it('propone partes que cubren toda la canción, sin huecos', () => {
    const all = [...SONGS.map((s) => song(s.id)), ...SCORES.filter((_, i) => i % 3 === 0).map((s) => openMxl(new Uint8Array(readFileSync(`public/partituras/${s.id}.mxl`))))];
    for (const s of all) for (const want of [undefined, 1, 2, 3, 4]) {
      const n = s.measures.length, c = suggest(s, want), p = partsOf(c, n);
      expect(c[0]).toBe(0);
      expect(c.length).toBeLessThanOrEqual(4);
      if (want) expect(c.length).toBe(Math.min(want, n - (s.measures[0].pickup ? 1 : 0)));
      p.forEach(([a, b], i) => { expect(b).toBeGreaterThanOrEqual(a); expect(a).toBe(i ? p[i - 1][1] + 1 : 0); });
      expect(p[p.length - 1][1]).toBe(n - 1);
      const line = timeline(s);
      for (const [a, b] of p) { const [x, y] = rangeOf(line, a, b); expect(y).toBeGreaterThan(x); expect(y).toBeLessThanOrEqual(line.length + 1e-6); }
    }
  }, 60000);
  it('un tramo empieza y termina en sus compases', () => {
    const s = song('estrellita'), line = timeline(s), [a, b] = rangeOf(line, 2, 3);
    expect(a).toBe(line.bars[2].on);
    expect(b).toBe(line.bars[3].on + line.bars[3].len);
  });
});

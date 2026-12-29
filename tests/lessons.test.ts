// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ALL, COURSES } from '../src/content/lessons';
import { FIGURES } from '../src/components/Figures';
import { SONGS } from '../src/content/songs';
import { parseChord, shapeNotes, shapes } from '../src/core/chords';
import { DIV, parseTokens, songXml } from '../src/core/dsl';
import { fingerScore } from '../src/core/fingering';
import { GAMES, phrase, SING } from '../src/core/games';
import { instrument } from '../src/core/instruments';
import { agree, barsOf } from '../src/components/Accompany';
import { chordsIn, readChord } from '../src/core/harmony';
import { CHORDS, SCALES, mod, parsePitch, midiOf } from '../src/core/music';
import { readScore } from '../src/core/score';

describe('lecciones', () => {
  it('no repite identificadores', () => expect(new Set(ALL.map((x) => x.lesson.id)).size).toBe(ALL.length));
  for (const { course, lesson } of ALL) it(`${course.id} ${lesson.id}: ${lesson.title}`, () => {
    const ins = instrument(course.id === 'teoria' ? 'violin' : course.id);
    for (const s of lesson.steps) {
      JSON.stringify(s).match(/\{([A-G][#b]?\d)\}/g)?.forEach((n) => parsePitch(n.slice(1, -1)));
      if ('fig' in s && s.fig) expect(FIGURES[s.fig], s.fig).toBeDefined();
      if (s.t === 'pregunta') expect(s.options[s.ok]).toBeDefined();
      if (s.t === 'cancion') expect(SONGS.some((x) => x.id === s.song), s.song).toBe(true);
      if (s.t === 'tocar') {
        const p = s.notes.split(' ').map(parsePitch), f = fingerScore(ins, p.map((sp, i) => ({ id: String(i), midi: midiOf(sp), sp, on: i })));
        if (ins.family !== 'voz') p.forEach((sp, i) => { expect(f.get(String(i)), s.notes).toBeDefined(); if (ins.strings.length) expect(ins.strings[f.get(String(i))!.string] + f.get(String(i))!.fret).toBe(midiOf(sp)); });
      }
      if ('chords' in s) for (const c of (s.chords ?? [])) { const p = parseChord(c); expect(shapes(ins, p.root, p.chord)[0], c).toBeDefined(); }
      if (s.t === 'rasgueo') { expect([6, 8]).toContain(s.pattern.length); expect(s.pattern).toMatch(/^[DUdBbx-]+$/); }
      if (s.t === 'armoniza') {
        const song = SONGS.find((x) => x.id === s.song)!, bars = barsOf(song);
        expect(s.solution.length).toBeLessThanOrEqual(bars.length);
        s.solution.forEach((c, i) => { expect(s.options).toContain(c); const all = s.options.map((o) => agree(bars[i], readChord(o)!)); expect(agree(bars[i], readChord(c)!), `${lesson.id} compás ${i + 1}: ${all}`).toBeGreaterThan(Math.max(...all) - 0.3); });
      }
      if (s.t === 'improvisa') { for (const c of s.base.split(' ')) expect(readChord(c), c).not.toBeNull(); expect(SCALES.some((x) => x.id === s.scale)).toBe(true); expect(s.frets[1] - s.frets[0]).toBeGreaterThanOrEqual(3); }
      if (s.t === 'transporta' || s.t === 'tono') expect(chordsIn(s.song).length).toBe(s.song.split(' ').length);
      const def = s.t === 'ejercicio' || s.t === 'partitura' ? s.def : null;
      if (def) {
        const full = ((def.beats ?? 4) * 4 * DIV) / (def.beatType ?? 4);
        if (def.left) { expect(parseTokens(def.left).length, lesson.id).toBe(parseTokens(def.notes).length); parseTokens(def.left).forEach((b, i) => expect(b.reduce((a, t) => a + t.dur, 0), `${lesson.id} izquierda ${i + 1}`).toBe(full)); }
        parseTokens(def.notes).forEach((b, i) => expect(b.reduce((a, t) => a + t.dur, 0), `${lesson.id} compás ${i + 1}`).toBe(full));
        const sc = readScore(songXml({ id: 'x', title: 'x', fifths: 0, beats: 4, beatType: 4, tempo: 80, ...def }));
        if (s.t === 'ejercicio') for (const n of sc.notes) expect(n.midi >= ins.range[0] && n.midi <= ins.range[1], `${lesson.id} ${n.midi}`).toBe(true);
      }
    }
  });
  it('violín y guitarra tienen el mayor peso', () => { const n = (id: string) => COURSES.find((c) => c.id === id)!.units.flatMap((u) => u.lessons).length; expect(n('violin')).toBeGreaterThan(20); expect(n('guitarra')).toBeGreaterThan(20); });
});

describe('acordes', () => {
  for (const id of ['guitarra', 'ukelele', 'tiple', 'cuatro', 'mandolina']) it(`posiciones correctas en ${id}`, () => {
    const ins = instrument(id);
    for (let root = 0; root < 12; root++) for (const c of CHORDS) {
      const list = shapes(ins, root, c.id), pcs = c.steps.map((s) => mod(root + s, 12));
      expect(list.length, `${id} ${root}${c.id}`).toBeGreaterThan(0);
      for (const s of list) {
        const have = new Set(shapeNotes(ins, s).map((m) => mod(m, 12)));
        for (const p of have) expect(pcs, `${root}${c.id} ${s.frets}`).toContain(p);
        pcs.forEach((p, i) => { if (i !== 2) expect(have.has(p), `${id} ${root}${c.id} falta ${p} en ${s.frets}`).toBe(true); });
        s.frets.forEach((f, i) => expect(f > 0, `${root}${c.id} ${s.frets} / ${s.fingers}`).toBe(s.fingers[i] > 0));
        // el mismo dedo solo puede repetirse en el mismo traste
        for (let a = 0; a < s.frets.length; a++) for (let b = a + 1; b < s.frets.length; b++) if (s.fingers[a] && s.fingers[a] === s.fingers[b]) expect(s.frets[a], `${root}${c.id} ${s.frets} / ${s.fingers}`).toBe(s.frets[b]);
      }
    }
  });
});

describe('oído', () => {
  for (const g of GAMES) it(g.title, () => {
    for (let lv = 0; lv < g.levels.length; lv++) for (let k = 0; k < 60; k++) {
      const q = g.make(lv);
      expect(q.answers.some((a) => a.id === q.ok)).toBe(true);
      expect(q.seq.length).toBeGreaterThan(0);
      for (const e of q.seq) for (const m of [e.midi].flat()) { expect(m).toBeGreaterThan(35); expect(m).toBeLessThan(97); }
      if (g.id === 'ritmo') {
        expect(q.answers).toHaveLength(4);
        for (const a of q.answers) for (const b of parseTokens(a.score!.notes)) expect(b.reduce((x, t) => x + t.dur, 0)).toBeCloseTo(4 * DIV);
      }
    }
  });
  it('las frases del eco caben en la zona y no se repiten', () => {
    for (const [len, lo, hi, leap] of [[2, 62, 74, 4], [3, 55, 67, 2], [6, 57, 76, 4], [2, 43, 55, 4], [4, 55, 72, 2], [5, 55, 72, 3], [8, 55, 76, 5]]) {
      const seen: string[] = [];
      for (let k = 0; k < 120; k++) {
        const { midis: m, beats } = phrase(len, lo, hi, leap, true);
        expect(m).toHaveLength(len); expect(beats).toHaveLength(len);
        m.forEach((x, i) => { expect(x >= lo && x <= hi).toBe(true); if (i) expect(x).not.toBe(m[i - 1]); });
        if (len > 2) expect(seen.slice(-20), m.join()).not.toContain(m.join());
        seen.push(m.join());
      }
      expect(new Set(seen).size, `${len} notas`).toBeGreaterThan(len > 2 ? 85 : 40);
      if (len > 3) { const way = new Set(seen.map((x) => { const n = x.split(',').map(Number); return n.slice(1).map((v, i) => Math.sign(v - n[i])).join(); })); expect(way.size, `formas de ${len} notas`).toBeGreaterThan(5); }
    }
  });
  it('cada nivel de cantar intervalos pide solo lo que dice su nombre', () => {
    expect(SING[0]).toEqual([0, 12]);
    expect(SING[1]).toEqual([4, 7]);
    for (const l of SING.slice(1, 4)) expect(l).not.toContain(12);
  });
});

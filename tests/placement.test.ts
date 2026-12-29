// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { courseFor, lessonsOf, nextLesson } from '../src/content/lessons';
import { DIV, parseTokens, songXml } from '../src/core/dsl';
import { INSTRUMENTS, instrument } from '../src/core/instruments';
import { gradeChords, gradeNotes, gradePulse, sight, stagesFor, startLesson, topicState, TOPICS } from '../src/core/placement';
import { parseChord, shapes } from '../src/core/chords';
import { midiOf, parsePitch } from '../src/core/music';
import { readScore } from '../src/core/score';

describe('prueba inicial', () => {
  for (const ins of INSTRUMENTS) it(`etapas de ${ins.name}`, () => {
    const l = lessonsOf(courseFor(ins.id)).map((x) => x.id), st = stagesFor(ins);
    expect(new Set(st.map((s) => s.id)).size).toBe(st.length);
    let prev = 0;
    for (const s of st) {
      const at = l.indexOf(s.upto); expect(at, s.upto).toBeGreaterThanOrEqual(prev); prev = at;
      const inside = (m: number) => expect(m >= ins.range[0] && m <= ins.range[1], `${s.id} ${m}`).toBe(true);
      if (s.t === 'notas') { s.notes.forEach(inside); s.notes.forEach((m, i) => i && expect(m, s.id).not.toBe(s.notes[i - 1])); }
      if (s.t === 'larga') inside(s.note);
      if (s.t === 'acordes' && ins.strings.length) for (const c of s.chords) { const p = parseChord(c); expect(shapes(ins, p.root, p.chord)[0], c).toBeDefined(); }
      if (s.t === 'pulso') for (let k = 0; k < 40; k++) { const d = s.make(); for (const b of parseTokens(d.notes)) expect(b.reduce((a, t) => a + t.dur, 0), d.notes).toBe(4 * DIV); const n = readScore(songXml(d)).notes; n.forEach((x) => inside(x.midi)); n.forEach((x, i) => i && expect(x.midi, d.notes).not.toBe(n[i - 1].midi)); }
    }
    expect(startLesson(ins, {})).toBe(l[0]);
    const all = Object.fromEntries(st.map((s) => [s.id, true]));
    expect(startLesson(ins, { ...all, [st[1].id]: false })).toBe(l[l.indexOf(st[0].upto) + 1]);
    expect(nextLesson(ins.id, {}, startLesson(ins, all))?.lesson.id ?? '').toBe(startLesson(ins, all));
  });
  it('las melodías cambian', () => expect(new Set(Array.from({ length: 30 }, () => sight(1, [60, 62, 64, 65, 67], 0, 80).notes)).size).toBeGreaterThan(20));
  for (const t of TOPICS) it(`teoría: ${t.title}`, () => {
    const seen = new Set<string>();
    for (let k = 0; k < 400; k++) {
      const q = t.make(instrument(['violin', 'viola', 'violonchelo', 'piano'][k % 4]));
      expect(q.options.length, q.q).toBe(4); expect(new Set(q.options).size).toBe(4); expect(q.ok).toBeGreaterThanOrEqual(0);
      if (q.score) parseTokens(q.score.notes).forEach((b) => expect(b.reduce((a, x) => a + x.dur, 0), q.score!.notes).toBe(4 * DIV));
      for (const o of q.options) o.match(/\{[^}]+\}/g)?.forEach((n) => { expect(n).toMatch(/^\{[A-G][#b]?\d\}$/); midiOf(parsePitch(n.slice(1, -1))); });
      seen.add(q.q + (q.score?.notes ?? '') + q.options[q.ok]);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
  it('adivinar no basta', () => { let ok = 0; for (let k = 0; k < 20000; k++) { const h: boolean[] = []; while (topicState(h) === 'sigue') h.push(Math.random() < 0.25); if (topicState(h) === 'pasa') ok++; } expect(ok / 20000).toBeLessThan(0.07); });
  it('distingue tocar mal de estar desafinado', () => {
    const v = instrument('violin');
    expect(gradeNotes(v, [3, -8, 5, 12, -4, 2, 9, -6], 0).ok).toBe(true);
    expect(gradeNotes(v, [30, -35, 28, 40, -30, 5, 33, -26], 0).ok).toBe(false);
    expect(gradeNotes(v, [31, 34, 29, 33], 0).tune).toBe(32);
    expect(gradeNotes(v, [3, null, null, null], 0).ok).toBe(false);
    expect(gradeNotes(v, [3, 2, 1, 4, 5], 3).ok).toBe(false);
    expect(gradeChords([1, 2, null, 1, 2]).ok).toBe(true); expect(gradeChords([1, null, null, 1]).ok).toBe(false);
    const n = (verdict: 'bien' | 'falta', late?: number) => ({ id: '', midi: 60, verdict, cents: 0, inTune: 100, late });
    expect(gradePulse(v, Array.from({ length: 10 }, (_, i) => n('bien', 0.2 + (i % 2) * 0.03))).ok).toBe(true);
    expect(gradePulse(v, Array.from({ length: 10 }, (_, i) => n('bien', (i % 2) * 0.4))).ok).toBe(false);
    expect(gradePulse(v, Array.from({ length: 10 }, (_, i) => n(i < 6 ? 'bien' : 'falta', 0))).ok).toBe(false);
  });
});

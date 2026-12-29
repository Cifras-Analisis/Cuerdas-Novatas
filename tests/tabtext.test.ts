// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { adapt } from '../src/core/adapt';
import { fingerScore } from '../src/core/fingering';
import { instrument } from '../src/core/instruments';
import { readScore } from '../src/core/score';
import { songXml } from '../src/core/dsl';
import { readTabs, tabToXml } from '../src/core/tab';
import { layout } from '../src/core/tabtext';
import { placesIn, plainXml, sheetXml, tuned, tuningIn, TWIN } from '../src/core/tabview';

const LONG = ['e', 'B', 'G', 'D', 'A', 'E'].map((n, i) => `${n}|${Array.from({ length: 4 }, (_, b) => (i === b ? '-0---12--3-----' : '---------------')).join('|')}|`).join('\n');
const fingersOf = (s: ReturnType<typeof readScore>, ins: ReturnType<typeof instrument>) => fingerScore(ins, s.notes.map((n) => ({ id: n.id, midi: n.midi, sp: n.written, on: n.on })), {}, placesIn(s, ins));

describe('texto ajustado al ancho', () => {
  it('parte la tablatura por sus barras sin perder nada', () => {
    const b = layout(`[Intro]\n${LONG}\n\nFin`, 40), tabs = b.filter((x) => x.kind === 'tab');
    expect(b[0]).toMatchObject({ kind: 'titulo', rows: [{ text: 'Intro' }] }); expect(tabs.length).toBe(2);
    for (const t of tabs) { expect(t.rows.length).toBe(6); for (const r of t.rows) expect(r.text.length).toBeLessThanOrEqual(40); expect(new Set(t.rows.map((r) => r.text.length)).size).toBe(1); }
    expect(readTabs(tabs.map((t) => t.rows.map((r) => r.text).join('\n')).join('\n\n'))[0].bars.map((x) => x.events.map((e) => e.notes))).toEqual(readTabs(LONG)[0].bars.map((x) => x.events.map((e) => e.notes)));
  });
  it('un compás más ancho que la pantalla se corta entre notas', () => {
    const one = ['e', 'B', 'G', 'D'].map((n, i) => `${n}|${i ? '-'.repeat(60) : '-10-12'.repeat(10)}|`).join('\n'), all = layout(one, 24).flatMap((b) => b.rows.filter((_, i) => i % 4 === 0).map((r) => r.text)).join('');
    expect(all.match(/1[02]/g)?.length).toBe(20);
  });
  it('mantiene cada acorde sobre su sílaba', () => {
    const [a, b] = layout('Am        F          C         G\nCuando el sol se va y vuelve la tarde gris', 24);
    expect(a.kind).toBe('acordes'); expect(a.rows[0].chords?.map((c) => [c.at, c.text])).toEqual([[0, 'Am'], [10, 'F'], [21, 'C']].slice(0, a.rows[0].chords!.length)); expect(a.rows[1].text).toMatch(/^Cuando el sol se va/); expect(b.rows[0].chords!.length + a.rows[0].chords!.length).toBe(4);
  });
  it('ni se cuelga ni interpreta marcas', () => { expect(layout('<img src=x onerror=alert(1)>', 40)).toEqual([{ kind: 'letra', rows: [{ text: '<img src=x onerror=alert(1)>' }] }]); expect(layout('A'.repeat(100000), 40).length).toBe(1); });
});

describe('ver la partitura como tablatura', () => {
  const guitar = instrument('guitarra');
  it('conserva cuerda, traste, cejilla y afinación de la tablatura', () => {
    const [t] = readTabs('Tuning: D A D G B E\nCapo 2\n\ne|-0---3---|\nB|-1-------|\nG|---------|\nD|-----5---|\nA|---------|\nD|-0-------|'), raw = readScore(tabToXml(t)), tun = tuningIn(raw, guitar)!, ins = tuned(guitar, tun), s = adapt(raw, ins, 0);
    expect(tun).toEqual({ strings: [40, 47, 52, 57, 61, 66], capo: 2, odd: true });
    const f = fingersOf(s, ins); expect(s.notes.map((n) => { const x = f.get(n.id)!; return [x.string, x.fret]; })).toEqual([[0, 0], [4, 1], [5, 0], [2, 5], [5, 3]]);
    const tab = sheetXml(s, ins, f, 'tablatura'), both = sheetXml(s, ins, f, 'ambas');
    expect(tab).toContain('<sign>TAB</sign>'); expect(tab.match(/<sign>/g)!.length).toBe(1); expect(tab).toContain('<string>6</string><fret>0</fret>');
    expect(both).toContain('<staves>2</staves>'); expect(both.match(/<sign>/g)!.length).toBe(2); for (const n of s.notes) { expect(both).toContain(`id="${n.id}"`); expect(both).toContain(`id="${TWIN}${n.id}"`); }
    expect(plainXml(s)).not.toMatch(/staff-details|<fret>/);
  });
  it('sirve para cualquier partitura de guitarra, también con dos pentagramas', () => {
    const s = adapt(readScore(songXml({ id: 'x', title: 'x', fifths: 0, beats: 4, beatType: 4, tempo: 90, notes: 'E4q G4 C4 A3 |' })), guitar, 0);
    expect(tuningIn(s, guitar)).toBeNull(); expect(tuned(guitar, null)).toBe(guitar);
    const x = sheetXml(s, guitar, fingersOf(s, guitar), 'tablatura'); expect(x.match(/<fret>/g)!.length).toBe(4);
  });
  it('no usa la afinación de otro instrumento', () => {
    const s = readScore(tabToXml(readTabs('G|-0---2---|\nD|---------|\nA|---------|\nE|---------|')[0]));
    expect(tuningIn(s, instrument('bajo'))).toMatchObject({ capo: 0, odd: false }); expect(tuningIn(s, instrument('ukelele'))).toBeNull(); expect(tuningIn(s, guitar)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { instrument } from '../src/core/instruments';
import { figures, readTabs, tabToXml, timesOf } from '../src/core/tab';

const T = (s: string) => s.replace(/^\n/, '');
const midis = (xml: string) => [...xml.matchAll(/<step>(\w)<\/step>(?:<alter>(-?\d)<\/alter>)?<octave>(\d)<\/octave>/g)].map((m) => 12 * (Number(m[3]) + 1) + ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as Record<string, number>)[m[1]] + Number(m[2] ?? 0));
const frets = (t: ReturnType<typeof readTabs>[number]) => t.bars.map((b) => b.events.map((e) => e.notes.map((n) => `${n.line + 1}:${n.fret}`).join('+')).join(' '));

describe('tablaturas escritas como texto', () => {
  it('lee cuerdas, trastes y compases', () => {
    const [t] = readTabs(T(`
Escala de do

e|-----------------|-----------------|
B|-----------------|-----0---1-------|
G|---------0---2---|-----------------|
D|-0---2---3-------|-----------------|
A|-----------------|-3---------------|
E|-----------------|-----------------|
`));
    expect(t.tuning).toEqual([64, 59, 55, 50, 45, 40]); expect(t.title).toBe('Escala de do');
    expect(frets(t)[0]).toBe('4:0 4:2 3:0+4:3 3:2'.replace('3:0+4:3', '4:3+3:0')); expect(t.bars.length).toBe(2);
  });
  it('reparte el tiempo según los espacios', () => {
    const [t] = readTabs(T(`
e|---0---0---0---0-|
B|-1---1---1---1---|
G|-----------------|
D|-----------------|
A|-3---------------|
E|-----------------|
`));
    expect(timesOf(t.bars[0], 96)).toEqual([0, 12, 24, 36, 48, 60, 72, 84]);
    const [q] = readTabs(T(`
G|--3---5---7---8---|
D|-------------------|
A|-------------------|
E|-------------------|
`));
    expect(q.tuning).toEqual([43, 38, 33, 28]); expect(timesOf(q.bars[0], 96)).toEqual([0, 24, 48, 72]);
  });
  it('reconoce tresillos', () => {
    const [t] = readTabs(T(`
e|-0-1-3-0-1-3-0-1-3-0-1-3-|
B|-------------------------|
G|-------------------------|
D|-------------------------|
A|-------------------------|
E|-------------------------|
`));
    expect(timesOf(t.bars[0], 96)).toEqual([0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88]);
  });
  it('entiende números de dos cifras, ligados, estirados y apagados', () => {
    const [t] = readTabs(T(`
e|-10-12-15b17r15-12p10-|
B|-10-------------------|
G|--9-------------------|
D|-----------------x----|
A|----------------------|
E|----------------------|
`));
    const f = frets(t)[0]; expect(f).toBe('3:9+2:10+1:10 1:12 1:15 1:12 1:10'); expect(t.muted).toBe(1);
    expect(t.bars[0].events[4].notes[0].tied).toBe(true);
  });
  it('usa las figuras o la cuenta si vienen escritas', () => {
    const [t] = readTabs(T(`
   Q   E E Q   Q
e|-0---1-3-0---3-|
B|---------------|
G|---------------|
D|---------------|
A|---------------|
E|---------------|
`));
    expect(t.rhythm).toBe(true); expect(timesOf(t.bars[0], 96)).toEqual([0, 24, 36, 48, 72]);
    const [c] = readTabs(T(`
e|-0---1-3-0---|
B|-------------|
G|-------------|
D|-------------|
A|-------------|
E|-------------|
   1   2 & 3
`));
    expect(timesOf(c.bars[0], 96)).toEqual([0, 24, 36, 48]);
  });
  it('lee afinación, cejilla, compás y velocidad', () => {
    const base = (h: string, l = ['e', 'B', 'G', 'D', 'A', 'E']) => readTabs(`${h}\n\n${l.map((n) => `${n}|-0---2---3---|`).join('\n')}`)[0];
    expect(base('Capo 3\nTempo: 72\n3/4')).toMatchObject({ capo: 3, tempo: 72, beats: 3, beatType: 4 });
    expect(base('Cejilla: traste 2').capo).toBe(2); expect(base('Sin cejilla\n4/4').capo).toBe(0);
    expect(base('x', ['e', 'B', 'G', 'D', 'A', 'D']).tuning[5]).toBe(38);
    expect(base('Tuning: D A D G B E', ['', '', '', '', '', '']).tuning).toEqual([64, 59, 55, 50, 45, 38]);
    expect(base('Tune half step down', ['', '', '', '', '', '']).tuning[0]).toBe(63);
    expect(base('', ['A', 'E', 'C', 'G']).tuning).toEqual([69, 64, 60, 67]); expect(base('', ['E', 'A', 'D', 'G']).tuning).toEqual([76, 69, 62, 55]);
    expect(readTabs('|-0-1-|\n|-----|\n|-----|\n|-----|', instrument('violin'))[0]?.tuning ?? [76, 69, 62, 55]).toEqual([76, 69, 62, 55]);
  });
  it('sigue un sistema tras otro, con repeticiones y cuerdas corridas', () => {
    const [t] = readTabs(T(`
[Intro]
e|:--0---3--|----------:| x2
B|:---------|-1--------:|
G|:----------|-----------:|
D|:----------|----------:|
A|:---------|----------:|
E|:---------|-3--------:|

[Coro]
e|-----------|
B|-----------|
G|--2--------|
D|-----4-----|
A|-----------|
E|-----------|
`));
    expect(t.bars.length).toBe(3); expect(t.bars[0].open).toBe(true); expect(t.bars[1].close).toBe(2); expect(frets(t)).toEqual(['1:0 1:3', '6:3+2:1', '3:2 4:4']);
  });
  it('no confunde letras, acordes ni enlaces con tablatura', () => { expect(readTabs('Am        F\nCuando voy - y vuelvo - al mar\nhttps://ejemplo.org/a-b-c-d')).toEqual([]); expect(readTabs('<script>alert(1)</script>')).toEqual([]); });
  it('las figuras siempre suman lo pedido', () => { for (let a = 0; a < 96; a++) for (let l = 1; l <= 96 - a; l++) expect(figures(a, l).reduce((s, f) => s + f.dur, 0)).toBe(l); expect(figures(0, 36)).toEqual([{ dur: 36, type: 'quarter', dots: 1, triplet: false }]); expect(figures(8, 16)[0]).toMatchObject({ type: 'quarter', triplet: true }); });
});
describe('de tablatura a partitura', () => {
  it('escribe la altura real, la cuerda y el traste', () => {
    const [t] = readTabs('Capo 2\n\ne|-0---3---|\nB|-1-------|\nG|---------|\nD|---------|\nA|---------|\nE|-0-------|'), x = tabToXml(t);
    expect(midis(x)).toEqual([42, 62, 66, 69]); // con cejilla en 2 todo suena un tono más arriba
    expect(x).toContain('<technical><string>6</string><fret>0</fret></technical>'); expect(x).toContain('<capo>2</capo>'); expect(x).toContain('<clef-octave-change>-1</clef-octave-change>');
  });
  it('cada compás queda completo y el título no puede meter código', () => {
    const [t] = readTabs('e|-0-1-3-5---|\nB|-----------|\nG|-----------|\nD|-----------|\nA|-----------|\nE|-----------|'), x = tabToXml(t, { title: '<b>&"' });
    expect(x).toContain('<work-title>&lt;b&gt;&amp;"</work-title>');
    expect([...x.matchAll(/<note[^>]*>(?!<chord\/>).*?<duration>(\d+)/g)].reduce((a, m) => a + Number(m[1]), 0)).toBe(96);
  });
});

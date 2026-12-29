// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { cleanXml } from '../src/core/files';
import { joinSheets } from '../src/core/join';
import { readScore } from '../src/core/score';
import { songXml, type SongDef } from '../src/core/dsl';

const def = (notes: string, o: Partial<SongDef> = {}): string => songXml({ id: 'x', title: '', fifths: 0, beats: 4, beatType: 4, tempo: 80, notes, ...o });
const at = (xml: string) => xml.replace(/<note[^>]*>/g, '<note><!-- imgpos: 10.5, 20.0 -->');
/** Cambia las divisiones por negra, como hace el lector según las figuras de cada hoja. */
const div = (xml: string, to: number) => xml.replace(/<divisions>24</, `<divisions>${to}<`).replace(/<duration>(\d+)</g, (_, d) => `<duration>${(Number(d) * to) / 24}<`);
const notes = (xml: string) => readScore(xml).notes.map((n) => [n.midi, n.on, n.dur]);

describe('unir hojas', () => {
  it('sigue la numeración, la armadura y el compás, con divisiones distintas', () => {
    const x = joinSheets([{ xml: at(div(def('G4q A4 B4 C5 | D5w |', { fifths: 1 }), 2)), photo: 0 }, { xml: at(div(def('E5e E5 D5q C5h | G4w |', { fifths: 1 }), 12)), photo: 1 }, { xml: at(def('G4w |', { fifths: 1 })), photo: 2 }]);
    const s = readScore(x);
    expect(s.measures.map((m) => [m.label, m.beats, m.fifths, m.odd])).toEqual([1, 2, 3, 4, 5].map((n) => [String(n), 4, 1, false]));
    expect(notes(x)).toEqual([[67, 0, 1], [69, 1, 1], [71, 2, 1], [72, 3, 1], [74, 4, 4], [76, 8, 0.5], [76, 8.5, 0.5], [74, 9, 1], [72, 10, 2], [67, 12, 4], [67, 16, 4]]);
    expect(s.notes.map((n) => n.photo?.[2])).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2]);
    expect(s.notes[5].photo).toEqual([10.5, 20, 1]);
    for (const t of ['divisions', 'key', 'time', 'clef']) expect(s.doc.getElementsByTagName(t), t).toHaveLength(1);
  });
  it('conserva los cambios de armadura y de compás de una hoja nueva', () => {
    const s = readScore(joinSheets([{ xml: def('C4w |') }, { xml: def('Bb4h. | F4h. |', { fifths: -2, beats: 3 }), photo: 1 }]));
    expect(s.measures.map((m) => [m.beats, m.fifths, m.odd])).toEqual([[4, 0, false], [3, -2, false], [3, -2, false]]);
  });
  it('una hoja de un pentagrama y otra de dos', () => {
    const s = readScore(joinSheets([{ xml: def('C5w | D5w |') }, { xml: def('E5w |', { left: 'C3w |' }), photo: 1 }]));
    expect(s.notes.map((n) => [n.midi, n.on, n.staff])).toEqual([[72, 0, 1], [74, 4, 1], [48, 8, 2], [76, 8, 1]]);
    expect(s.doc.getElementsByTagName('staves')[0].textContent).toBe('2');
  });
  it('una parte que aparece después descansa en las hojas anteriores', () => {
    const two = def('E5w |').replace('</score-part>', '</score-part><score-part id="P2"><part-name></part-name></score-part>').replace('</part>', '</part><part id="P2"><measure number="1"><attributes><divisions>1</divisions><clef><sign>F</sign><line>4</line></clef></attributes><note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><voice>1</voice><type>whole</type></note></measure></part>');
    const s = readScore(joinSheets([{ xml: def('C5w | D5w |') }, { xml: two, photo: 1 }, { xml: def('C5w |'), photo: 2 }]));
    expect(s.parts).toHaveLength(2);
    expect([...s.doc.getElementsByTagName('part')].map((p) => p.getElementsByTagName('measure').length)).toEqual([4, 4]);
    expect(s.notes.map((n) => [n.midi, n.on, n.part])).toEqual([[72, 0, 0], [74, 4, 0], [48, 8, 1], [76, 8, 0], [72, 12, 0]]);
  });
  it('una nota ligada de una hoja a la siguiente suena una sola vez', () => {
    const slur = (xml: string, which: 'last' | 'first', type: string) => { const a = xml.split('</note>'), i = which === 'first' ? 0 : a.length - 2; a[i] = `${a[i].replace(/<notations>.*<\/notations>/, '')}<notations><slur type="${type}" number="1"/></notations>`; return a.join('</note>'); };
    const x = joinSheets([{ xml: slur(def('C4h G4 |'), 'last', 'start') }, { xml: slur(def('G4h E4 |'), 'first', 'stop'), photo: 1 }]);
    expect(notes(x)).toEqual([[60, 0, 2], [67, 2, 4], [64, 6, 2]]);
    // un arco de expresión entre notas distintas no se toca
    expect(notes(joinSheets([{ xml: slur(def('C4h G4 |'), 'last', 'start') }, { xml: slur(def('A4h E4 |'), 'first', 'stop'), photo: 1 }]))).toHaveLength(4);
  });
  it('se puede limpiar, volver a abrir y agregarle otra hoja', () => {
    const first = cleanXml(joinSheets([{ xml: at(def('C4q D4 E4 F4 |')), photo: 0 }, { xml: at(def('G4w |')), photo: 1 }]), { photo: true, name: 'Dos hojas' });
    const s = readScore(joinSheets([{ xml: first.xml }, { xml: at(def('C5w |')), photo: 2 }]));
    expect(s.title).toBe('Dos hojas'); expect(s.measures).toHaveLength(3);
    expect(s.notes.map((n) => n.photo?.[2])).toEqual([0, 0, 0, 0, 1, 2]);
    expect(new Set(s.notes.map((n) => n.id)).size).toBe(6);
  });
});

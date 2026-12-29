// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { exporter, importer, Settings } from '@coderline/alphatab/core';
import { convert, gpXml, isGuitarPro } from '../src/core/gp';
import { readScore } from '../src/core/score';

const TEX = `\\title "Prueba" \\artist "Autor" \\tempo 96
\\track "Guitarra" \\staff {score tabs} \\tuning (e4 b3 g3 d3 a2 d2) \\capo 2
\\ts (3 4) \\ks D 0.6.4 (2.4 3.2).8 5.4{h}.8 7.4.8 r.8 | 0.1.8{tu 3} 1.1.8{tu 3} 3.1.8{tu 3} -.1.4 5.1.4 | \\track "Bajo" \\tuning (g2 d2 a1 e1) 3.4.2 0.3.4 | 3.4.2{d} |`;
const file = () => new exporter.Gp7Exporter().export(importer.ScoreLoader.loadAlphaTex(TEX), null);

describe('archivos de Guitar Pro', () => {
  it('se reconocen por su contenido', () => {
    expect(isGuitarPro(file())).toBe(true);
    expect(isGuitarPro(new TextEncoder().encode('\x18FICHIER GUITAR PRO v5.00'))).toBe(true); expect(isGuitarPro(new TextEncoder().encode('BCFZ....'))).toBe(true);
    expect(isGuitarPro(new TextEncoder().encode('<?xml version="1.0"?>'))).toBe(false); expect(isGuitarPro(new TextEncoder().encode('PK\x03\x04' + '\0'.repeat(26) + 'META-INF/container.xml'))).toBe(false);
  });
  it('conservan pistas, afinación, cejilla, trastes y ritmo', () => {
    const f = convert(importer.ScoreLoader.loadScoreFromBytes(file(), new Settings()));
    expect(f).toMatchObject({ title: 'Prueba', artist: 'Autor', tempo: 96 }); expect(f.tracks.map((t) => t.name)).toEqual(['Guitarra', 'Bajo']);
    const [g, b] = f.tracks; expect(g.strings).toEqual([64, 59, 55, 50, 45, 38]); expect(g.capo).toBe(2);
    const xml = gpXml(f, g, ''), s = readScore(xml);
    expect(xml).toContain('<technical><string>6</string><fret>0</fret></technical>'); expect(s.tempo).toBe(96); expect(s.measures[0].beats).toBe(3);
    // 0 en la sexta afinada en re con cejilla en 2 suena mi
    expect(s.notes.slice(0, 5).map((n) => [n.midi, n.on, n.dur])).toEqual([[40, 0, 1], [54, 1, 0.5], [64, 1, 0.5], [57, 1.5, 0.5], [59, 2, 0.5]]);
    const m2 = s.notes.filter((n) => n.measure === 1); expect(m2.map((n) => n.midi)).toEqual([66, 67, 69, 71]); expect(m2[2].dur).toBeCloseTo(4 / 3, 2);
    const low = readScore(gpXml(f, b, 'Bajo')); expect(low.notes[0].midi).toBe(31); expect(low.title).toBe('Bajo');
  });
  it('un archivo dañado da error en vez de colgarse', () => {
    const b = file().slice(); for (let i = 40; i < b.length; i += 7) b[i] ^= 0x5a;
    expect(() => convert(importer.ScoreLoader.loadScoreFromBytes(b, new Settings()))).toThrow();
  });
});

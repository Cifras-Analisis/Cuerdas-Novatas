import { describe, expect, it } from 'vitest';
import { Halver, PitchDetector } from '../src/core/pitch';
import { keyAlter, midi, midiOf, nameOf, parsePitch, spell } from '../src/core/music';
import { instrument } from '../src/core/instruments';
import { fingerScore } from '../src/core/fingering';
import { Judge, Steady } from '../src/core/judge';

describe('nombres', () => {
  it('escribe según la tonalidad', () => {
    expect(nameOf(spell(66, 2), { system: 'letras' })).toBe('F♯');
    expect(nameOf(spell(66, -5), { system: 'letras' })).toBe('G♭');
    expect(nameOf(spell(70, 0), { system: 'letras' })).toBe('B♭');
    expect(nameOf(spell(61, 0), { system: 'solfeo' })).toBe('Do♯');
  });
  it('conserva la altura al deletrear', () => {
    for (let f = -7; f <= 7; f++) for (let m = 21; m < 109; m++) for (const h of ['tonalidad', 'sostenidos', 'bemoles'] as const) expect(midiOf(spell(m, f, h))).toBe(m);
  });
  it('marca solo lo que no está en la armadura', () => {
    expect(nameOf(parsePitch('F#4'), { system: 'letras', acc: 'fuera', fifths: 2 })).toBe('F');
    expect(nameOf(parsePitch('F4'), { system: 'letras', acc: 'fuera', fifths: 2 })).toBe('F♮');
    expect([0, 1, 2, 3, 4, 5, 6].map((s) => keyAlter(s, -2))).toEqual([0, 0, -1, 0, 0, 0, -1]);
  });
});

/** Onda parecida a un violín: armónicos fuertes y fundamental débil. */
function tone(f: number, rate: number, n: number, amps = [0.4, 1, 0.7, 0.5, 0.35, 0.2, 0.15]) {
  const x = new Float32Array(n);
  amps.forEach((a, k) => { if (f * (k + 1) < rate / 2.2) for (let i = 0; i < n; i++) x[i] += a * 0.15 * Math.sin(2 * Math.PI * f * (k + 1) * (i / rate) + k); });
  for (let i = 0; i < n; i++) x[i] += (Math.random() - 0.5) * 0.004;
  return x;
}

describe('detector de altura', () => {
  const run = (f: number, min: number, max: number, quarter: boolean) => {
    let x = new Halver().run(tone(f, 48000, 24000));
    if (quarter) x = new Halver().run(x);
    const d = new PitchDetector(quarter ? 12000 : 24000, min, max);
    for (let i = 0; i + 64 <= x.length; i += 64) d.push(x.subarray(i, i + 64));
    return d.detect();
  };
  it('acierta con menos de 2 cents en todo el violín', () => {
    for (let m = 55; m <= 98; m += 1) for (const off of [-0.23, 0, 0.17]) {
      const f = 440 * 2 ** ((m + off - 69) / 12);
      const c = 1200 * Math.log2(run(f, 150, 3200, false).f / f);
      expect(Math.abs(c), `MIDI ${m + off}`).toBeLessThan(2);
    }
  });
  it('acierta en guitarra, chelo y contrabajo', () => {
    for (const [m, min, max] of [[40, 70, 1200], [52, 70, 1200], [79, 70, 1200], [36, 55, 1200], [28, 36, 600], [43, 36, 600]]) {
      const f = 440 * 2 ** ((m - 69) / 12);
      expect(Math.abs(1200 * Math.log2(run(f, min, max, true).f / f)), `MIDI ${m}`).toBeLessThan(3);
    }
  });
});

describe('digitación', () => {
  const notes = (s: string) => s.split(' ').map((t, i) => ({ id: `n${i}`, midi: midi(t), sp: parsePitch(t), on: i }));
  const fing = (id: string, s: string) => { const n = notes(s), m = fingerScore(instrument(id), n); return n.map((x) => m.get(x.id)!); };
  it('violín: escala de Re en primera posición', () => {
    const f = fing('violin', 'D4 E4 F#4 G4 A4 B4 C#5 D5');
    expect(f.map((x) => x.finger)).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
    expect(f.map((x) => x.fret)).toEqual([0, 2, 4, 5, 0, 2, 4, 5]);
    expect(f.map((x) => x.string)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
  });
  it('violín: Fa natural en la cuerda Re es segundo dedo bajo', () => {
    const f = fing('violin', 'D4 E4 F4 G4');
    expect([f[2].finger, f[2].fret]).toEqual([2, 3]);
  });
  it('guitarra: escala de Do en primera posición', () => {
    const f = fing('guitarra', 'C3 D3 E3 F3 G3 A3 B3 C4');
    expect(f.map((x) => x.fret)).toEqual([3, 0, 2, 3, 0, 2, 0, 1]);
    expect(f.map((x) => x.finger)).toEqual([3, 0, 2, 3, 0, 2, 0, 1]);
  });
  it('una nota pisada lleva el mismo dedo sola o con un bajo al aire', () => {
    // Romance: si agudo en el traste 7, primero con la sexta al aire y después solo
    const at = (midi: number, on: number) => ({ id: `${midi}-${on}`, midi, sp: spell(midi), on }), f = fingerScore(instrument('guitarra'), [at(40, 0), at(71, 0), at(59, 1), at(55, 2), at(71, 3), at(59, 4), at(55, 5)]);
    expect(f.get('71-0')).toMatchObject({ string: 5, fret: 7 }); expect(f.get('71-3')!.finger).toBe(f.get('71-0')!.finger); expect(f.get('40-0')!.finger).toBe(0);
  });
  it('guitarra: acorde de Do', () => {
    const g = ['C3', 'E3', 'G3', 'C4', 'E4'].map((t, i) => ({ id: t, midi: midi(t), sp: parsePitch(t), on: 0, i }));
    const f = fingerScore(instrument('guitarra'), g);
    expect(['C3', 'E3', 'G3', 'C4', 'E4'].map((t) => [f.get(t)!.fret, f.get(t)!.finger])).toEqual([[3, 3], [2, 2], [0, 0], [1, 1], [0, 0]]);
  });
  it('piano: Do mayor pasa el pulgar', () => {
    expect(fing('piano', 'C4 D4 E4 F4 G4 A4 B4 C5').map((x) => x.finger)).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
  });
});

describe('juez', () => {
  const play = (midiPlayed: number, n = 40) => {
    const j = new Judge(440, 15, 0.005);
    for (let i = 0; i < n; i++) j.accept({ t: 1 + i * 0.0125, f: 440 * 2 ** ((midiPlayed + 0.1 * Math.sin(i) - 69) / 12), clarity: 0.95, rms: 0.1 });
    return j.grade({ id: 'a', midi: 69, from: 1, to: 1.5 });
  };
  it('distingue afinado, alto, bajo, otra nota y silencio', () => {
    expect(play(69.05).verdict).toBe('bien');
    expect(play(69.3).verdict).toBe('alto');
    expect(play(68.7)).toMatchObject({ verdict: 'bajo' });
    expect(play(71)).toMatchObject({ verdict: 'otra', played: 71 });
    expect(play(69, 0).verdict).toBe('falta');
    expect(play(81.02).verdict).toBe('otra');
    expect(play(57.02).verdict).toBe('otra');
  });
  it('perdona la octava solo cuando el detector duda de ella', () => {
    const j = new Judge(440, 15, 0.005);
    for (let i = 0; i < 40; i++) j.accept({ t: 1 + i * 0.0125, f: 880, clarity: 0.95, rms: 0.1, low: true });
    expect(j.grade({ id: 'a', midi: 69, from: 1, to: 1.5 }).verdict).toBe('bien');
  });
});

describe('color de la tarjeta', () => {
  const run = (cents: (t: number) => number | null, secs = 2) => { const s = new Steady(), out: string[] = []; for (let t = 0; t < secs; t += 0.0166) { s.add(t, cents(t), 'a', 15); if (out.at(-1) !== s.tone) out.push(s.tone); } return out; };
  it('no parpadea con vibrato', () => { for (const hz of [4.5, 5.5, 6.5]) expect(run((t) => 25 * Math.sin(2 * Math.PI * hz * t)).slice(1)).toEqual([]); });
  it('avisa pronto cuando la nota se va', () => {
    const s = new Steady(); let at = 0;
    for (let t = 0; t < 1; t += 0.0166) { s.add(t, t < 0.5 ? 0 : -30, 'a', 15); if (!at && s.tone === 'bajo') at = t - 0.5; }
    expect(at).toBeGreaterThan(0); expect(at).toBeLessThan(0.25);
  });
  it('se apaga en silencio', () => expect(run((t) => (t < 1 ? 0 : null))).toEqual(['bien', '']));
});

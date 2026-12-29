import { describe, expect, it } from 'vitest';
import { assess, type MicInfo } from '../src/core/miccheck';
import type { Frame } from '../src/core/pitch';

const info: MicInfo = { label: 'Micrófono interno', rate: 48000, changes: [], muted: false };
const many = (n: number, f: (i: number) => Partial<Frame>): Frame[] => Array.from({ length: n }, (_, i) => ({ t: i * 0.011, f: 0, clarity: 0, rms: 0, peak: 0, ...f(i) }));
const room = (rms: number) => many(200, () => ({ rms, clarity: 0.3, peak: rms * 4 }));
const note = (rms: number, over: Partial<Frame> = {}) => many(350, () => ({ rms, f: 440, clarity: 0.98, peak: Math.min(1, rms * 3), ...over }));
const of = (r: ReturnType<typeof assess>, id: string) => r.checks.find((c) => c.id === id)?.grade;

describe('revisión del micrófono', () => {
  it('un micrófono normal sirve y ajusta la sensibilidad entre el ruido y la nota', () => {
    const r = assess({ quiet: room(0.0004), note: note(0.05), info });
    expect(r.grade).toBe('bien'); expect(r.gate!).toBeGreaterThan(0.0004 * 2); expect(r.gate!).toBeLessThan(0.05 / 4);
  });
  it('reconoce el micrófono silenciado', () => { expect(assess({ quiet: room(0), note: room(0), info }).grade).toBe('mal'); expect(assess({ quiet: room(0.001), note: note(0.05), info: { ...info, muted: true } }).gate).toBeNull(); });
  it('avisa del ruido, de la saturación y del volumen muy bajo', () => {
    expect(of(assess({ quiet: room(0.012), note: note(0.04), info }), 'ruido')).toBe('aviso');
    expect(of(assess({ quiet: room(0.001), note: note(0.5, { peak: 1 }), info }), 'tope')).toBe('aviso');
    expect(of(assess({ quiet: room(0.0001), note: note(0.0008), info }), 'senal')).toBe('aviso');
  });
  it('si no hay nota lo dice y no toca la sensibilidad', () => { const r = assess({ quiet: room(0.002), note: room(0.0021), info }); expect(of(r, 'senal')).toBe('mal'); expect(r.gate).toBeNull(); });
  it('una nota que salta de altura no se da por buena', () => { let k = 0; expect(of(assess({ quiet: room(0.0004), note: note(0.05).map((f) => ({ ...f, f: [440, 610, 300, 880][k++ % 4] })), info }), 'altura')).toBe('mal'); });
  it('señala audífonos inalámbricos y arreglos del sistema', () => {
    const r = assess({ quiet: room(0.0004), note: note(0.05), info: { label: 'Headset (WH-1000 Hands-Free)', rate: 16000, changes: ['reducción de ruido'], muted: false } });
    expect(of(r, 'tipo')).toBe('aviso'); expect(r.checks.find((c) => c.id === 'sistema')?.text).toContain('reducción de ruido');
  });
});

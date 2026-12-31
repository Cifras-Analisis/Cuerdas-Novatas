import { describe, expect, it } from 'vitest';
import { INSTRUMENTS, instrument } from '../src/core/instruments';
import { heard, Judge } from '../src/core/judge';
import { Gate, Halver, PitchDetector } from '../src/core/pitch';
import { settle } from '../src/views/Tuner';

const R = 48000, hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
const rms = (x: Float32Array) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
const level = (x: Float32Array, v: number) => { const k = v / (rms(x) + 1e-12); return x.map((y) => y * k); };
/** Cuerda o voz: armónicos que caen, algo estirados si la cuerda es rígida (`stiff`). */
function tone(m: number, secs: number, stiff = 0) {
  const x = new Float32Array(Math.round(secs * R)), f = hz(m);
  for (let k = 1; k <= 24; k++) { const fk = f * k * Math.sqrt(1 + stiff * k * k); if (fk > 5000) break; const a = k ** -0.9, p = k * 1.7; for (let i = 0; i < x.length; i++) x[i] += a * Math.sin((2 * Math.PI * fk * i) / R + p) * Math.min(1, i / 1200, (x.length - i) / 1200); }
  return x;
}
/** El micrófono de un teléfono: quita los graves por debajo de `fc`, 12 dB por octava. */
function phone(x: Float32Array, fc: number) {
  const w = (2 * Math.PI * fc) / R, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al, b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y;
}
/** Ruido grave de cuarto: ventilador, mesa que vibra. */
const rumble = (n: number) => { const x = new Float32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += 0.006 * (rnd() - a); b += 0.006 * (a - b); x[i] = b; } return x; };
/** Lo mismo que hace la app con el micrófono. Devuelve la altura aceptada en cada lectura, o null. */
function listen(x: Float32Array, detect: [number, number]) {
  const h = new Halver(), d = new PitchDetector(24000, ...detect), g = new Gate(), j = new Judge(440, 15, 0.006), out: { t: number; m: number | null; low: boolean }[] = [];
  for (let i = 0; i + 512 <= x.length; i += 512) { d.push(h.run(x.subarray(i, i + 512))); if (!d.ready) continue; const f = d.detect(), t = (i + 512) / R - d.size / d.rate / 2; const m = j.accept({ t, ...f, gate: g.next(f, 0.006) }); out.push({ t, m, low: j.low }); }
  return out;
}
/** Parte del tiempo en que se oye la nota, dentro del tramo. */
const share = (r: ReturnType<typeof listen>, m: number, from: number, to: number) => { const q = r.filter((z) => z.t > from && z.t < to); return q.filter((z) => z.m !== null && Math.abs(z.m - m) < 0.5).length / q.length; };
const quiet = (secs: number) => Float32Array.from({ length: Math.round(secs * R) }, () => rnd() * 0.0005);
const join = (...xs: Float32Array[]) => { const y = new Float32Array(xs.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of xs) { y.set(x, i); i += x.length; } return y; };
const over = (a: Float32Array, b: Float32Array) => a.map((v, i) => v + b[i]);

describe('sonidos graves', () => {
  it('con cualquier instrumento se oye una voz grave', () => {
    for (const id of ['violin', 'ukelele', 'cuatro', 'mandolina', 'guitarra', 'voz']) for (const m of [40, 45, 50]) {
      const x = join(quiet(0.3), level(phone(tone(m, 0.6), 120), 0.02));
      expect(share(listen(over(x, quiet(0.9)), instrument(id).detect), m, 0.4, 0.8), `${id}, nota ${m}`).toBeGreaterThan(0.95);
    }
  });
  it('cada instrumento oye su nota más grave, aun con un teléfono que la recorta', () => {
    for (const i of INSTRUMENTS) for (const fc of [120, 200]) {
      const m = i.range[0], x = join(quiet(0.3), level(phone(tone(m, 0.6, i.id === 'piano' ? 0.0002 : 0), fc), 0.02));
      // al La 0 del piano ese corte le quita los siete primeros armónicos: se oye a ratos, y alcanza para calificarlo
      expect(share(listen(over(x, quiet(0.9)), i.detect), m, 0.4, 0.8), `${i.id} a ${fc} Hz`).toBeGreaterThan(i.id === 'piano' && fc === 200 ? 0.6 : 0.9);
    }
  });
  it('un retumbo de fondo no tapa las notas', () => {
    for (const [id, m] of [['violin', 55], ['ukelele', 60], ['guitarra', 45]] as const) {
      const x = join(quiet(0.5), level(tone(m, 1), 0.04)), y = over(x, level(rumble(x.length), 0.014));
      expect(share(listen(y, instrument(id).detect), m, 0.65, 1.35), `${id}, nota ${m}`).toBeGreaterThan(0.95);
    }
  });
  it('tras un rato tocando seguido, los graves débiles se siguen oyendo', () => {
    const g = new Gate();
    for (let i = 0; i < 100; i++) g.next({ f: 0, rms: 0.0003, clarity: 0.2 }, 0.006);
    // 40 segundos sin silencios, con notas entre fuertes y suaves
    for (let i = 0; i < 40 * 94; i++) g.next({ f: 220, rms: 0.004 + 0.003 * Math.sin(i / 20), clarity: 0.97 }, 0.006);
    expect(g.next({ f: 82, rms: 0.0014, clarity: 0.95 }, 0.006)).toBeLessThan(0.0014);
    // si lo que sube es el ruido, el mínimo sí lo sigue
    for (let i = 0; i < 20 * 94; i++) g.next({ f: 0, rms: 0.003, clarity: 0.3 }, 0.006);
    expect(g.at(0.006)).toBeGreaterThan(0.005);
  });
  it('el ruido solo no inventa notas', () => {
    for (const id of ['violin', 'bajo', 'piano']) for (const x of [quiet(4).map((v) => v * 8), level(rumble(4 * R), 0.01)]) {
      const r = listen(x, instrument(id).detect), hit = r.map((z) => z.m !== null); expect(hit.filter(Boolean).length / r.length, id).toBeLessThan(0.03);
      // y nada que dure lo de una nota (7 lecturas son 75 ms)
      expect(hit.some((_, i) => i > 6 && hit.slice(i - 6, i + 1).every(Boolean)), id).toBe(false);
    }
  });
  it('a un grave poco nítido se le pide más volumen', () => {
    const f = { t: 0, f: 41, clarity: 0.72, rms: 0.01 }, g = new Gate(), at = (rms: number) => g.next({ ...f, rms }, 0.006);
    expect(heard(f, 0.004)).toBe(true); expect(heard({ ...f, f: 440 }, 0.004)).toBe(false); expect(heard({ ...f, clarity: 0.5 }, 0.004)).toBe(false);
    for (let i = 0; i < 50; i++) g.next({ f: 0, rms: 0.004, clarity: 0.2 }, 0.006);
    expect(heard({ ...f, rms: 0.012 }, at(0.012))).toBe(false); expect(heard({ ...f, rms: 0.03 }, at(0.03))).toBe(true);
  });
  it('el afinador baja la octava solo si el detector duda y así cae en una cuerda', () => {
    const g = instrument('guitarra').strings, v = instrument('violin').strings;
    expect(settle(52.1, true, g)).toBeCloseTo(40.1); expect(settle(52.1, false, g)).toBe(52.1);
    expect(settle(64, true, g)).toBe(64); expect(settle(67, true, v)).toBe(55); expect(settle(76, true, v)).toBe(76); expect(settle(60, true, [])).toBe(60);
  });
});

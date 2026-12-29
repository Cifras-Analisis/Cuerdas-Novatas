import { describe, expect, it } from 'vitest';
import { Canceller } from '../src/core/cancel';
import { PitchDetector } from '../src/core/pitch';

const R = 24000;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tone(x: Float32Array, midi: number, at: number, dur: number, g: number) {
  const f = 440 * 2 ** ((midi - 69) / 12), amps = [0.5, 1, 0.7, 0.5, 0.35, 0.2], ph = amps.map(() => rnd() * 6.28), a = Math.floor(at * R), n = Math.floor(dur * R);
  for (let i = 0; i < n && a + i < x.length; i++) { const t = i / R, env = Math.min(1, t / 0.05) * Math.min(1, (dur - t) / 0.04); let s = 0; amps.forEach((v, k) => { s += v * Math.sin(2 * Math.PI * f * (k + 1) * t + ph[k]); }); x[a + i] += g * 0.25 * env * s; }
}
function sweep(x: Float32Array, at: number, g: number) { const a = Math.floor(at * R); let ph = 0; for (let i = 0; i < 0.06 * R; i++) { const t = i / R; ph += (2 * Math.PI * 5000 * 0.024 ** (t / 0.06)) / R; x[a + i] += g * Math.sin(ph) * Math.exp(-t * 30); } }
/** Altavoz con distorsión, retardo de 130 ms y un cuarto con reverberación. */
function room(x: Float32Array, g: number) {
  const L = 1200, d = Math.floor(0.13 * R), h = Float32Array.from({ length: L }, (_, i) => (i ? (rnd() * 2 - 1) * Math.exp(-i / 340) * 0.25 : 1)), y = new Float32Array(x.length), z = x.map((v) => Math.tanh(v * 1.5) / 1.5);
  for (let i = d; i < x.length; i++) { let s = 0; for (let k = 0; k < L && i - d - k >= 0; k++) s += h[k] * z[i - d - k]; y[i] = s * g; }
  return y;
}
const tune = [62, 69, 71, 69, 67, 66, 64, 62];
/** Oye una melodía de la app con alguien que la toca (o no) y devuelve los cents medidos por nota. */
function hear(user: number, cents: number, on = true) {
  const T = 6.6, app = new Float32Array(T * R), me = new Float32Array(T * R);
  for (let i = 0; i < 4; i++) sweep(app, 0.15 + i * 0.45, i ? 0.5 : 0.75);
  tune.forEach((m, i) => { tone(app, m, 2.1 + i * 0.55, 0.51, 0.5); if (user) tone(me, m + cents / 100, 2.13 + i * 0.55, 0.49, user); });
  const mic = room(app, 0.5).map((v, i) => v + me[i] + (rnd() - 0.5) * 0.002), c = new Canceller(), det = new PitchDetector(R, 150, 3200), out = new Float32Array(256), got: { t: number; m: number }[] = [];
  for (let i = 0; i + 256 <= mic.length; i += 256) {
    if (on) c.run(mic.subarray(i, i + 256), app.subarray(i, i + 256), out); else out.set(mic.subarray(i, i + 256));
    det.push(out); if (i % 512 || !det.ready) continue;
    const r = det.detect(); if (r.f && r.clarity > 0.8 && r.rms > 0.003) got.push({ t: (i + 256 - (on ? c.delay : 0) - det.size / 2) / R, m: 69 + 12 * Math.log2(r.f / 440) });
  }
  return tune.map((m, i) => { const a = 2.1 + i * 0.55, l = got.filter((x) => x.t > a + 0.12 && x.t < a + 0.48 && Math.abs(x.m - m) < 0.6).map((x) => (x.m - m) * 100).sort((x, y) => x - y); return l.length > 4 ? l[l.length >> 1] : null; });
}
describe('el micrófono ignora lo que suena la app', () => {
  it('sin el filtro, la app se oye a sí misma', () => expect(hear(0, 0, false).filter((x) => x !== null).length).toBe(8));
  it('con el filtro y nadie tocando no oye notas', () => expect(hear(0, 0).filter((x) => x !== null).length).toBeLessThanOrEqual(1));
  it('mide a quien toca lo mismo pero desafinado', () => { for (const c of [30, -30]) { const l = hear(0.3, c).filter((x): x is number => x !== null); expect(l.length).toBeGreaterThanOrEqual(7); for (const x of l) expect(Math.abs(x - c), `${x} en vez de ${c}`).toBeLessThan(4); } });
});

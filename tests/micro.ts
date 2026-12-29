// Mide cómo afecta la calidad del micrófono a la detección, con notas muestreadas de cada instrumento.
// Consola: const m = await import('/tests/micro.ts'); await m.run('violin')
import { loadSound } from '../src/core/audio';
import { INSTRUMENTS, instrument } from '../src/core/instruments';
import { Judge, median } from '../src/core/judge';
import { Halver, PitchDetector } from '../src/core/pitch';

const R = 48000, STEP = 0.8;
type Mix = (c: OfflineAudioContext, src: AudioNode) => AudioNode;
const filter = (c: OfflineAudioContext, type: BiquadFilterType, frequency: number, n = 1) => { const f = Array.from({ length: n }, () => new BiquadFilterNode(c, { type, frequency })); f.forEach((x, i) => i && f[i - 1].connect(x)); return f; };
const chain = (src: AudioNode, ...f: BiquadFilterNode[][]) => f.reduce<AudioNode>((a, g) => { a.connect(g[0]); return g[g.length - 1]; }, src);
/** Ruido rosado de volumen eficaz 1. */
export function pink(n: number, seed = 7) { const x = new Float32Array(n), b = [0, 0, 0]; let s = seed, e = 0; for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; const w = s / 2 ** 31 - 1; b[0] = 0.99765 * b[0] + w * 0.099046; b[1] = 0.963 * b[1] + w * 0.2965164; b[2] = 0.57 * b[2] + w * 1.0526913; x[i] = b[0] + b[1] + b[2] + w * 0.1848; e += x[i] ** 2; } const k = 1 / Math.sqrt(e / n); for (let i = 0; i < n; i++) x[i] *= k; return x; }
/** Condición: volumen de la nota, ruido del cuarto, filtro del micrófono, zumbido de la red y tope de saturación. */
export const CASES: Record<string, { gain: number; noise: number; mix?: Mix; hum?: number; clip?: number }> = {
  limpio: { gain: 0.1, noise: 0.0003 },
  lejos: { gain: 0.006, noise: 0.0003 },
  'cuarto ruidoso': { gain: 0.05, noise: 0.005 },
  'mucho ruido': { gain: 0.05, noise: 0.012 },
  teléfono: { gain: 0.05, noise: 0.001, mix: (c, s) => chain(s, filter(c, 'highpass', 180, 2), filter(c, 'lowpass', 9000)) },
  'Bluetooth de llamada': { gain: 0.08, noise: 0.001, mix: (c, s) => chain(s, filter(c, 'highpass', 300, 2), filter(c, 'lowpass', 3400, 4)) },
  zumbido: { gain: 0.03, noise: 0.0005, hum: 0.006 },
  saturado: { gain: 1.6, noise: 0.0005, clip: 0.35 },
};
export async function run(id: string, only?: string[]) {
  const ins = instrument(id), bank = await loadSound(ins.sound), [lo, hi] = ins.range, notes: number[] = [], out: Record<string, string> = {};
  for (let m = lo; m <= hi; m += Math.max(2, Math.round((hi - lo) / 11))) if (440 * 2 ** ((m - 69) / 12) >= ins.detect[0]) notes.push(m);
  for (const [name, k] of Object.entries(CASES)) {
    if (only && !only.includes(name)) continue;
    const n = Math.ceil((notes.length * STEP + 1) * R), c = new OfflineAudioContext(1, n, R), bus = new GainNode(c);
    notes.forEach((m, i) => {
      const s = bank.reduce((a, b) => (Math.abs(b.midi - m) < Math.abs(a.midi - m) ? b : a)), t = 0.5 + i * STEP;
      // igual volumen en todas: se normaliza cada muestra
      const d = s.buf.getChannelData(0); let e = 0; const len = Math.min(d.length, R * 0.6); for (let j = 0; j < len; j++) e += d[j] ** 2;
      const src = new AudioBufferSourceNode(c, { buffer: s.buf, playbackRate: 2 ** ((m - s.midi) / 12) }), g = new GainNode(c, { gain: 1 / (Math.sqrt(e / len) + 1e-9) });
      g.gain.setValueAtTime(g.gain.value, t + 0.62); g.gain.linearRampToValueAtTime(0, t + 0.7); src.connect(g).connect(bus); src.start(t); src.stop(t + 0.72);
    });
    (k.mix?.(c, bus) ?? bus).connect(c.destination);
    const x = (await c.startRendering()).getChannelData(0), z = pink(n);
    for (let i = 0; i < n; i++) { let v = x[i] * k.gain + z[i] * k.noise; if (k.hum) for (const h of [1, 2, 3, 5]) v += (k.hum / h) * Math.sin((2 * Math.PI * 60 * h * i) / R); x[i] = k.clip ? Math.max(-k.clip, Math.min(k.clip, v)) : v; }
    const low = ins.detect[1] < 1300, a = new Halver(), b = new Halver(), det = new PitchDetector(low ? 12000 : 24000, ...ins.detect), j = new Judge(440, 15, 0.006);
    const got: { t: number; m: number }[] = [], ghost: number[] = []; let floor = 1;
    for (let i = 0, odd = false; i + 512 <= n; i += 512, odd = !odd) {
      const y = a.run(x.subarray(i, i + 512)); det.push(low ? b.run(y) : y);
      if (!det.ready || odd) continue;
      const f = det.detect(), t = (i + 512) / R - det.size / det.rate / 2;
      floor = Math.min(floor * 1.002, Math.max(f.rms, 1e-5));
      const m = j.accept({ t, ...f, gate: Math.min(0.006, Math.max(0.0004, floor * 3)) });
      if (m === null) continue;
      const at = (t - 0.5) / STEP, i0 = Math.floor(at);
      if (i0 >= 0 && i0 < notes.length && (at - i0) * STEP < 0.7) got.push({ t, m }); else if (t < 0.45) ghost.push(m);
    }
    let ok = 0, oct = 0, none = 0; const off: number[] = [], bad: string[] = [];
    notes.forEach((m, i) => {
      const w = got.filter((q) => q.t > 0.5 + i * STEP + 0.08 && q.t < 0.5 + i * STEP + 0.62).map((q) => q.m);
      if (w.length < 5) { none++; bad.push(`${m}·`); return; }
      const d = median(w) - m; if (Math.abs(d) < 0.5) { ok++; off.push(Math.abs(d) * 100); } else { if (Math.abs(Math.abs(d) - 12) < 0.5) oct++; bad.push(`${m}${d > 0 ? '+' : ''}${d.toFixed(0)}`); }
    });
    out[name] = `${Math.round((ok / notes.length) * 100)}% bien, ${none} sin oír, ${oct} en otra octava, ${notes.length - ok - none - oct} otras, error ${off.length ? median(off).toFixed(1) : '-'} cents${ghost.length ? `, ${ghost.length} fantasmas` : ''}${bad.length ? ` [${bad.slice(0, 14).join(' ')}]` : ''}`;
  }
  return out;
}
export const all = async (ids = INSTRUMENTS.map((i) => i.id)) => { const r: Record<string, Record<string, string>> = {}; for (const id of ids) r[id] = await run(id); return r; };

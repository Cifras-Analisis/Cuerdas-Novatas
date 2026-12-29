// Reloj de audio, instrumentos muestreados, metrónomo y nota pedal.
import { freqOf } from './music';

let ctx: AudioContext | null = null;
let master: GainNode, final: AudioNode;
export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const comp = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 3, attack: 0.004, release: 0.2 });
    master = new GainNode(ctx, { gain: 0.9 });
    master.connect(comp).connect(ctx.destination);
    final = comp;
  }
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}
export const now = () => audio().currentTime;
export const output = () => { audio(); return master; };
/** Justo lo que sale por el altavoz: con esto se quita del micrófono el sonido de la app. */
export const played = () => { audio(); return final; };
/** Segundos entre programar un sonido y oírlo. */
export const outputDelay = () => { const c = audio(); return (c.outputLatency || 0) + (c.baseLatency || 0); };

interface Sample { midi: number; buf: AudioBuffer; loop?: [number, number] }
const banks = new Map<string, Promise<Sample[]>>();
const SUSTAIN = new Set(['violin', 'viola', 'cello', 'contrabass']);
let index: Promise<Record<string, number[]>> | null = null;

/** Busca un bucle cuyo inicio y final suenen igual, para sostener notas largas de arco. */
function findLoop(b: AudioBuffer, midi: number): [number, number] | undefined {
  const x = b.getChannelData(0), r = b.sampleRate;
  const period = r / freqOf(midi);
  const start = Math.round(r * 0.7), win = Math.round(Math.max(period * 4, r * 0.012));
  const end = Math.min(x.length - win - 1, Math.round(r * 1.9));
  if (end < start + r * 0.4) return undefined;
  let best = -1, at = 0;
  for (let e = Math.round(start + r * 0.4); e < end; e += 1) {
    let s = 0, a = 0, c = 0;
    for (let i = 0; i < win; i += 3) { s += x[start + i] * x[e + i]; a += x[start + i] ** 2; c += x[e + i] ** 2; }
    const v = s / (Math.sqrt(a * c) + 1e-9);
    if (v > best) { best = v; at = e; }
  }
  return best > 0.85 ? [start / r, at / r] : undefined;
}

/** Cents que cada muestra de cuerda frotada se aparta de su nota (media entre el inicio y la nota sostenida).
 *  Son grabaciones de músicos reales. Como la app las usa de referencia para afinar, se corrigen al tocarlas. */
const OFF: Record<string, Record<number, number>> = {
  violin: { 57: 9, 60: -4, 63: -3, 66: -2, 69: 4, 78: -7, 81: -21, 84: 7, 87: 4, 90: 12, 93: 13, 96: -3, 99: 29 },
  viola: { 48: 5, 51: 5, 54: -4, 57: 5, 60: 9, 63: -3, 66: 2, 78: 13, 81: -6, 84: 9, 87: 5, 90: -3 },
  cello: { 36: 5, 39: 5, 45: 2, 51: 2, 54: -2, 57: -8, 60: 8, 63: -2, 66: 6, 69: -3, 72: -2, 78: -2 },
  contrabass: { 27: -2, 30: 6, 42: -2, 45: 5, 48: 4 },
};

export function loadSound(name: string): Promise<Sample[]> {
  let p = banks.get(name);
  if (!p) {
    p = (async () => {
      const c = audio();
      index ??= fetch(new URL('sounds/index.json', document.baseURI)).then((r) => r.json());
      const list = (await index)[name] ?? [];
      const out = await Promise.all(list.map(async (midi) => {
        const r = await fetch(new URL(`sounds/${name}/${midi}.mp3`, document.baseURI));
        const buf = await c.decodeAudioData(await r.arrayBuffer());
        return { midi, buf } as Sample;
      }));
      if (SUSTAIN.has(name)) for (const s of out) s.loop = findLoop(s.buf, s.midi);
      return out;
    })();
    banks.set(name, p);
    p.catch(() => banks.delete(name));
  }
  return p;
}

export interface Voice { stop: (at?: number) => void }
export interface PlayOpts { when?: number; dur?: number; gain?: number; a4?: number; out?: AudioNode }

/** Toca una nota ya cargada. `midi` admite decimales (desafinación a propósito). */
export function playLoaded(bank: Sample[], name: string, midi: number, o: PlayOpts = {}): Voice {
  const c = audio();
  const s = bank.reduce((a, b) => (Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a));
  const when = Math.max(o.when ?? c.currentTime, c.currentTime);
  const src = new AudioBufferSourceNode(c, { buffer: s.buf, playbackRate: 2 ** ((midi - s.midi) / 12 - (OFF[name]?.[s.midi] ?? 0) / 1200) * ((o.a4 ?? 440) / 440) });
  const g = new GainNode(c, { gain: 0 });
  const vol = (o.gain ?? 0.8) * 0.9;
  const sus = SUSTAIN.has(name);
  if (s.loop) { src.loop = true; [src.loopStart, src.loopEnd] = s.loop; }
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + (sus ? 0.03 : 0.004));
  src.connect(g).connect(o.out ?? output());
  src.start(when);
  const stop = (at = c.currentTime) => {
    const t = Math.max(at, when + 0.02);
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, sus ? 0.05 : 0.09);
    try { src.stop(t + 0.6); } catch { /* ya detenida */ }
  };
  if (o.dur) stop(when + o.dur);
  return { stop };
}
export async function playNote(name: string, midi: number, o: PlayOpts = {}): Promise<Voice> {
  return playLoaded(await loadSound(name), name, midi, o);
}
/** Toca varias notas: [altura(s), pulso, duración] en segundos desde ahora. */
export async function playSequence(name: string, seq: { midi: number | number[]; at: number; dur: number; gain?: number }[], a4 = 440): Promise<{ stop: () => void; end: number }> {
  const bank = await loadSound(name);
  const t = now() + 0.08;
  const vs = seq.flatMap((s) => (Array.isArray(s.midi) ? s.midi : [s.midi]).map((m) => playLoaded(bank, name, m, { when: t + s.at, dur: s.dur, gain: s.gain ?? (Array.isArray(s.midi) ? 0.5 : 0.8), a4 })));
  return { stop: () => vs.forEach((v) => v.stop()), end: t + Math.max(0, ...seq.map((s) => s.at + s.dur)) };
}

/** Golpe de la cuenta de entrada con el micrófono abierto. Recorre de agudo a grave para que el filtro aprenda cómo suena el altavoz en el cuarto. */
export function sweep(when: number, gain: number) {
  const c = audio(), o = new OscillatorNode(c, { frequency: 5200 }), g = new GainNode(c, { gain: 0 });
  o.frequency.setValueAtTime(5200, when); o.frequency.exponentialRampToValueAtTime(130, when + 0.06);
  g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.075);
  o.connect(g).connect(output()); o.start(when); o.stop(when + 0.08);
}

export type ClickSound = 'madera' | 'clic' | 'campana';
export function click(when: number, accent: 0 | 1 | 2, kind: ClickSound = 'madera', gain = 0.7, out?: AudioNode) {
  const c = audio();
  const base = { madera: [1050, 780, 620], clic: [2100, 1600, 1300], campana: [1760, 1320, 1100] }[kind][2 - accent] ?? 800;
  const o = new OscillatorNode(c, { type: kind === 'clic' ? 'square' : kind === 'campana' ? 'sine' : 'triangle', frequency: base });
  const len = kind === 'campana' ? 0.16 : 0.045;
  const g = new GainNode(c, { gain: 0 });
  const v = gain * (accent === 2 ? 1 : accent === 1 ? 0.65 : 0.35) * (kind === 'clic' ? 0.35 : 1);
  g.gain.setValueAtTime(v, when);
  g.gain.exponentialRampToValueAtTime(0.0008, when + len);
  if (kind === 'madera') o.frequency.exponentialRampToValueAtTime(base * 0.72, when + len);
  o.connect(g).connect(out ?? output());
  o.start(when); o.stop(when + len + 0.01);
}

/** Nota pedal: armónicos suaves con un vaivén lento. */
export function drone(midis: number[], a4 = 440, gain = 0.25): Voice {
  const c = audio();
  const g = new GainNode(c, { gain: 0 });
  g.gain.setTargetAtTime(gain / Math.sqrt(midis.length), c.currentTime, 0.25);
  const lp = new BiquadFilterNode(c, { type: 'lowpass', frequency: 1900, Q: 0.3 });
  g.connect(lp).connect(output());
  const real = new Float32Array(9), imag = new Float32Array([0, 1, 0.62, 0.42, 0.26, 0.16, 0.12, 0.07, 0.05]);
  const wave = c.createPeriodicWave(real, imag);
  const os = midis.flatMap((m) => [-1.2, 1.2].map((d) => { const o = new OscillatorNode(c, { frequency: freqOf(m, a4), detune: d }); o.setPeriodicWave(wave); o.connect(g); o.start(); return o; }));
  return { stop: () => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.12); os.forEach((o) => o.stop(c.currentTime + 0.9)); } };
}

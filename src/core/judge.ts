// Compara lo que se toca con lo que pide la partitura.
import type { Frame } from './pitch';
import { midiOfFreq } from './music';

export type Verdict = 'bien' | 'alto' | 'bajo' | 'otra' | 'falta';
export interface NoteResult {
  id: string; midi: number; verdict: Verdict; /** desviación típica en cents: + alto, − bajo */ cents: number;
  /** porcentaje del tiempo afinado */ inTune: number; /** qué nota sonó en realidad */ played?: number;
  /** segundos de adelanto (−) o retraso (+) */ late?: number;
}
export interface Target { id: string; midi: number; from: number; to: number }

export const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Cents respecto a la nota pedida. Corrige el error típico de octava del detector. */
export function centsTo(midi: number, target: number): number {
  let c = (midi - target) * 100;
  if (Math.abs(Math.abs(c) - 1200) < 60) c -= Math.sign(c) * 1200;
  return c;
}

export class Judge {
  private frames: { t: number; m: number }[] = [];
  constructor(public a4: number, public tolerance: number, public gate: number) {}

  /** Filtra ruido. Devuelve la altura MIDI (con decimales) o null. */
  accept(f: Frame): number | null {
    if (!f.f || f.clarity < 0.8 || f.rms < this.gate) return null;
    const m = midiOfFreq(f.f, this.a4);
    this.frames.push({ t: f.t, m });
    if (this.frames.length > 4000) this.frames.splice(0, 2000);
    return m;
  }
  reset() { this.frames = []; }

  /** Estado de este instante: mediana de los últimos 90 ms. */
  now(t: number, span = 0.09): number | null {
    const a = this.frames.filter((x) => x.t > t - span && x.t <= t + 0.02).map((x) => x.m);
    return a.length >= 3 ? median(a) : null;
  }

  /** Juzga una nota ya terminada. Los tiempos son los del reloj de audio, con la latencia sumada. */
  grade(n: Target, hop = 0.0125): NoteResult {
    const len = n.to - n.from;
    // se ignora el ataque, que en cuerda frotada tarda en asentarse
    const skip = Math.min(0.07, len * 0.25);
    const inside = this.frames.filter((x) => x.t >= n.from + skip && x.t <= n.to - Math.min(0.03, len * 0.1));
    const need = Math.max(2, ((len - skip) / hop) * 0.15);
    if (inside.length < need) return { id: n.id, midi: n.midi, verdict: 'falta', cents: 0, inTune: 0 };
    const dev = inside.map((x) => centsTo(x.m, n.midi));
    const near = dev.filter((c) => Math.abs(c) <= 75);
    if (near.length < Math.max(2, inside.length * 0.35)) {
      const played = Math.round(median(inside.map((x) => x.m)));
      return { id: n.id, midi: n.midi, verdict: 'otra', cents: median(dev), inTune: 0, played };
    }
    const cents = median(near);
    const inTune = Math.round((near.filter((c) => Math.abs(c) <= this.tolerance).length / inside.length) * 100);
    const first = this.frames.find((x) => x.t > n.from - 0.25 && x.t < n.to && Math.abs(centsTo(x.m, n.midi)) <= 60);
    const verdict: Verdict = Math.abs(cents) <= this.tolerance ? 'bien' : cents > 0 ? 'alto' : 'bajo';
    return { id: n.id, midi: n.midi, verdict, cents: Math.round(cents), inTune, late: first ? first.t - n.from : undefined };
  }
}

export function summary(rs: NoteResult[]) {
  const by = (v: Verdict) => rs.filter((r) => r.verdict === v).length;
  const played = rs.filter((r) => ['bien', 'alto', 'bajo'].includes(r.verdict));
  return {
    total: rs.length, bien: by('bien'), alto: by('alto'), bajo: by('bajo'), otra: by('otra'), falta: by('falta'),
    score: rs.length ? Math.round((by('bien') / rs.length) * 100) : 0,
    tendency: Math.round(median(played.map((r) => r.cents))),
  };
}

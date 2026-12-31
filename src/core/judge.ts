// Compara lo que se toca con lo que pide la partitura.
import { THICK, type Frame } from './pitch';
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

/** Cents respecto a la nota pedida. La octava cuenta como otra nota, salvo que el propio detector dude de ella (`low`). */
export function centsTo(midi: number, target: number, low = false): number {
  const c = (midi - target) * 100;
  return low && Math.abs(c - 1200) < 60 ? c - 1200 : c;
}

/**
 * Lo que dice la tarjeta mientras suena la nota. Mira algo más de un ciclo de vibrato (unos 170 ms),
 * y pide un poco de holgura para dejar de estar afinado: así el color no parpadea con una nota bien tocada.
 */
export class Steady {
  private xs: { t: number; c: number }[] = [];
  private key = '';
  private from = 0;
  off: number | null = null;
  tone: '' | 'bien' | 'alto' | 'bajo' = '';
  constructor(private span = 0.24) {}
  /** `t` en segundos; `cents` null si no suena nada; `key` identifica la nota pedida. */
  add(t: number, cents: number | null, key: string, tolerance: number) {
    // el paso de una nota a otra trae mezcla de las dos: no cuenta
    if (key !== this.key) { this.key = key; this.xs = []; this.from = this.tone ? t + 0.08 : t; }
    if (cents !== null && t >= this.from) this.xs.push({ t, c: cents });
    this.xs = this.xs.filter((x) => x.t > t - this.span);
    if (!this.xs.length) { if (cents === null) this.clear(); return; }
    // se conserva lo anterior hasta tener con qué juzgar la nueva
    if (t - this.xs[0].t < 0.07 && this.tone) return;
    const mid = median(this.xs.map((x) => x.c)), near = this.xs.filter((x) => Math.abs(x.c - mid) < 45);
    this.off = near.length ? near.reduce((a, x) => a + x.c, 0) / near.length : mid;
    this.tone = Math.abs(this.off) <= tolerance + (this.tone === 'bien' ? 4 : 0) ? 'bien' : this.off > 0 ? 'alto' : 'bajo';
  }
  clear() { this.xs = []; this.off = null; this.tone = ''; }
}

/** ¿Es una nota y no ruido? A los graves se les pide menos nitidez, y a cambio `Gate` les pide más volumen. */
export const heard = (f: Frame, gate: number, clear = 0.8) => f.f > 0 && f.rms >= gate && f.clarity >= (f.f < THICK ? Math.min(clear, 0.66) : clear);

export class Judge {
  private frames: { t: number; m: number; low: boolean }[] = [];
  /** la última altura aceptada podría estar una octava más abajo */
  low = false;
  constructor(public a4: number, public tolerance: number, public gate: number) {}

  /** Filtra ruido. Devuelve la altura MIDI (con decimales) o null. */
  accept(f: Frame, clear = 0.8): number | null {
    if (!heard(f, f.gate ?? this.gate, clear)) return null;
    const m = midiOfFreq(f.f, this.a4);
    this.low = !!f.low;
    this.frames.push({ t: f.t, m, low: this.low });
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
    const dev = inside.map((x) => centsTo(x.m, n.midi, x.low));
    const near = dev.filter((c) => Math.abs(c) <= 75);
    if (near.length < Math.max(2, inside.length * 0.35)) {
      const played = Math.round(median(inside.map((x) => x.m)));
      return { id: n.id, midi: n.midi, verdict: 'otra', cents: median(dev), inTune: 0, played };
    }
    const cents = median(near);
    const inTune = Math.round((near.filter((c) => Math.abs(c) <= this.tolerance).length / inside.length) * 100);
    const first = this.frames.find((x) => x.t > n.from - 0.25 && x.t < n.to && Math.abs(centsTo(x.m, n.midi, x.low)) <= 60);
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

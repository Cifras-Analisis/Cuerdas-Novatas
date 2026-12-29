// Reproduce una partitura con el reloj de audio. No se detiene aunque el usuario se equivoque.
import { audio, click, loadSound, now, playLoaded, sweep, type Voice } from './audio';
import type { MeasureInfo, NoteEv, Score } from './score';

/** Una nota tal como suena, con las repeticiones desplegadas. */
export interface Play { key: string; id: string; ids: string[]; midi: number; on: number; dur: number; note: NoteEv; measure: number }
export interface Bar { info: MeasureInfo; on: number; len: number; index: number }
export interface Timeline { plays: Play[]; bars: Bar[]; length: number }

export function timeline(s: Score, shift = 0, part: number | null = null): Timeline {
  const byBar = new Map<number, NoteEv[]>();
  for (const n of s.notes) if (!n.grace && (part === null || n.part === part)) byBar.set(n.measure, [...(byBar.get(n.measure) ?? []), n]);
  const plays: Play[] = [], bars: Bar[] = [];
  let t = 0;
  s.order.forEach((m, k) => {
    const info = s.measures[m];
    if (!info) return;
    bars.push({ info, on: t, len: info.len, index: k });
    for (const n of byBar.get(m) ?? []) plays.push({ key: `${k}:${n.id}`, id: n.id, ids: n.ids, midi: n.midi + shift, on: t + n.on - info.start, dur: n.dur, note: n, measure: m });
    t += info.len;
  });
  return { plays: plays.sort((a, b) => a.on - b.on || a.midi - b.midi), bars, length: t };
}

export interface PlayerOptions { tempo: number; speed: number; sound: string; a4: number; melody: number; metronome: number; countIn: boolean; loop: [number, number] | null; /** al terminar vuelve a empezar */ repeat?: boolean; /** el micrófono está abierto y se le quita el sonido de la app */ hears?: boolean }
export type State = 'quieto' | 'cuenta' | 'sonando' | 'espera';

export class Player {
  state: State = 'quieto';
  pass = 0; // vueltas del bucle
  private start = 0; // instante de audio en que la posición era `from`
  private from = 0;
  private spq = 1;
  private next = 0;
  private beat = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private voices: Voice[] = [];
  private held = 0;
  private turn = 0; // cada orden de tocar o parar anula las que aún esperan el sonido
  onEnd: () => void = () => {};
  onLoop: () => void = () => {};
  onState: (s: State) => void = () => {};

  constructor(public line: Timeline, public o: PlayerOptions) {}

  private set(s: State) { this.state = s; this.onState(s); }
  get bounds(): [number, number] { return this.o.loop ?? [0, this.line.length]; }

  /** Posición en negras. Negativa durante la cuenta previa. */
  pos(t = now()): number {
    if (this.state === 'quieto' || this.state === 'espera') return this.held;
    return this.from + (t - this.start) / this.spq;
  }
  /** Donde va la canción o, durante la cuenta previa, donde va a empezar. */
  get here() { return this.state === 'cuenta' ? this.from : this.state === 'sonando' ? Math.max(this.from, this.pos()) : this.pos(); }
  /** Instante de audio en que suena una posición de la vuelta actual. */
  timeOf(q: number): number { return this.start + (q - this.from) * this.spq; }
  get secondsPerQuarter() { return this.spq; }

  async play(from = this.held) {
    this.halt();
    const c = audio(), turn = this.turn;
    const bank = await loadSound(this.o.sound);
    await c.resume();
    if (turn !== this.turn) return;
    const [a, b] = this.bounds;
    if (from < a - 1e-6 || from >= b - 1e-6) from = a;
    this.spq = 60 / (this.o.tempo * this.o.speed);
    this.from = from;
    this.pass = 0;
    const bar = this.barAt(from);
    const unit = this.unit(bar.info);
    const count = this.o.countIn ? Math.max(bar.len >= 2 ? 0 : 0, Math.round((bar.info.beats * 4) / bar.info.beatType / unit)) : 0;
    this.start = now() + 0.12 + count * unit * this.spq;
    for (let i = 0; i < count; i++) { const t = this.start - (count - i) * unit * this.spq; if (this.o.hears) sweep(t, i ? 0.5 : 0.75); else click(t, i === 0 ? 2 : 1, 'madera', 0.8); }
    this.next = this.line.plays.findIndex((p) => p.on >= from - 1e-6);
    if (this.next < 0) this.next = this.line.plays.length;
    this.beat = from;
    this.set(count ? 'cuenta' : 'sonando');
    this.timer = setInterval(() => this.tick(bank), 25);
    this.tick(bank);
  }

  unit(m: MeasureInfo): number { return m.beatType === 8 && m.beats % 3 === 0 ? 1.5 : 4 / m.beatType; }
  barAt(q: number): Bar { let r = this.line.bars[0]; for (const b of this.line.bars) if (b.on <= q + 1e-6) r = b; return r; }

  private tick(bank: Awaited<ReturnType<typeof loadSound>>) {
    const horizon = now() + 0.14;
    const [a, b] = this.bounds;
    if (this.state === 'cuenta' && now() >= this.start) this.set('sonando');
    for (;;) {
      const p = this.line.plays[this.next];
      const at = p && p.on < b - 1e-6 ? this.timeOf(p.on) : Infinity;
      const beatAt = this.beat < b - 1e-6 ? this.timeOf(this.beat) : Infinity;
      const endAt = this.timeOf(b);
      const t = Math.min(at, beatAt, endAt);
      if (t > horizon) break;
      if (t === beatAt) {
        const bar = this.barAt(this.beat);
        const u = this.unit(bar.info);
        // en la anacrusa el pulso se cuenta desde el final del compás
        const into = this.beat - bar.on + (bar.info.pickup ? (bar.info.beats * 4) / bar.info.beatType - bar.len : 0);
        const strong = Math.abs(into) < 1e-6;
        if (this.o.metronome > 0 && Math.abs(into / u - Math.round(into / u)) < 1e-6) click(beatAt, strong ? 2 : 1, 'madera', this.o.metronome);
        const nextInto = (Math.floor(into / u + 1e-6) + 1) * u;
        this.beat = Math.min(this.beat + (nextInto - into), bar.on + bar.len);
        continue;
      }
      if (t === at) {
        if (this.o.melody > 0) this.voices.push(playLoaded(bank, this.o.sound, p.midi, { when: at, dur: Math.max(0.08, p.dur * this.spq * 0.96), gain: this.o.melody, a4: this.o.a4 }));
        if (this.voices.length > 60) this.voices.splice(0, 30);
        this.next++;
        continue;
      }
      if (this.o.repeat) {
        this.start = endAt; this.from = a; this.beat = a; this.pass++;
        this.next = this.line.plays.findIndex((x) => x.on >= a - 1e-6);
        const wait = Math.max(0, (endAt - now()) * 1000);
        setTimeout(() => this.state !== 'quieto' && this.onLoop(), wait);
        continue;
      }
      clearInterval(this.timer);
      this.timer = setInterval(() => { if (now() >= endAt + 0.15) { this.halt(); this.held = a; this.set('quieto'); this.onEnd(); } }, 40);
      return;
    }
  }

  private halt() { this.turn++; clearInterval(this.timer); this.voices.forEach((v) => v.stop()); this.voices = []; }
  pause() { if (this.state === 'quieto') { this.turn++; return; } this.held = Math.max(this.bounds[0], Math.min(this.pos(), this.line.length)); this.halt(); this.set('quieto'); }
  seek(q: number) { const was = this.state === 'sonando' || this.state === 'cuenta'; this.halt(); this.held = q; this.set('quieto'); if (was) void this.play(q); }
  /** Modo espera: la posición la mueve quien toca. */
  hold(q: number) { this.halt(); this.held = q; if (this.state !== 'espera') this.set('espera'); }
  dispose() { this.halt(); this.state = 'quieto'; this.onEnd = this.onLoop = this.onState = () => {}; }
}

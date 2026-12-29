// Une micrófono, reproductor y juez durante la práctica.
import { chordPresence, listen } from './mic';
import { now } from './audio';
import { Judge, centsTo, type NoteResult } from './judge';
import type { Frame } from './pitch';
import type { Play, Player } from './player';
import type { Instrument } from './instruments';
import { settings } from './store';

export interface Live { midi: number; cents: number | null; target: Play | null }

export class Coach {
  readonly judge: Judge;
  trace: { q: number; m: number }[] = [];
  results = new Map<string, NoteResult>();
  all: NoteResult[] = [];
  live: Live | null = null;
  level = 0;
  private off: (() => void) | null = null;
  private pending: Play[] = [];
  private groups = new Map<number, Play[]>();
  private presence = new Map<string, number>();
  private lat: number;
  private poly: boolean;
  onResult: (p: Play, r: NoteResult) => void = () => {};
  onAdvance: (q: number) => void = () => {};
  onDone: () => void = () => {};
  /** modo espera */
  private wait: { groups: Play[][]; at: number; good: number; rearm: boolean } | null = null;

  constructor(private player: Player, private ins: Instrument, private plays: Play[]) {
    const s = settings.value;
    this.judge = new Judge(s.a4, ins.family === 'arco' || ins.family === 'voz' ? s.tolerance : Math.max(25, s.tolerance), s.gate);
    this.lat = s.latency / 1000;
    this.poly = ins.family === 'teclado' || ins.family === 'traste';
    for (const p of plays) this.groups.set(p.on, [...(this.groups.get(p.on) ?? []), p]);
  }

  async start() { this.off = await listen((f) => this.hear(f), this.ins.detect); }
  stop() { this.off?.(); this.off = null; }

  /** Prepara la calificación desde una posición; se llama al empezar y en cada vuelta del bucle. */
  arm(from: number, to: number) {
    this.pending = this.plays.filter((p) => p.on >= from - 1e-6 && p.on < to - 1e-6 && p.dur * this.player.secondsPerQuarter >= 0.07);
    this.trace = []; this.results.clear(); this.all = []; this.presence.clear(); this.judge.reset();
  }
  armWait(from: number, to: number) {
    const g = [...this.groups.entries()].filter(([on]) => on >= from - 1e-6 && on < to - 1e-6).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    this.trace = []; this.results.clear(); this.all = []; this.judge.reset();
    this.wait = { groups: g, at: 0, good: 0, rearm: false };
    if (g.length) this.player.hold(g[0][0].on);
  }
  endWait() { this.wait = null; }

  target(q: number): Play | null {
    let best: Play | null = null;
    for (const p of this.plays) { if (p.on > q + 1e-6) break; if (p.on + p.dur > q && (!best || p.midi > best.midi || p.on > best.on)) best = p; }
    return best;
  }

  private lastUpdate = 0;
  private hear(f: Frame) {
    // la calificación sigue al micrófono y no a la pantalla, que puede ir lenta o estar tapada
    if (now() - this.lastUpdate > 0.035) { this.lastUpdate = now(); this.update(); }
    this.level = this.level * 0.7 + f.rms * 0.3;
    const m = this.judge.accept(f);
    const t = f.t - this.lat;
    if (this.wait) { this.hearWait(m, f.t); return; }
    const playing = this.player.state === 'sonando';
    const q = this.player.pos(t);
    const tgt = playing ? this.target(q) : null;
    if (m === null) { if (now() - f.t > 0.02) this.live = this.live && now() - f.t < 0.2 ? this.live : null; return; }
    const cents = tgt ? centsTo(m, tgt.midi, this.judge.low) : null;
    const shown = tgt && cents !== null && Math.abs(cents) < 100 ? tgt.midi + cents / 100 : m;
    this.live = { midi: m, cents, target: tgt };
    if (playing && q >= 0) { this.trace.push({ q, m: shown }); if (this.trace.length > 6000) this.trace.splice(0, 2000); }
  }

  /** Revisa qué notas ya terminaron. */
  private update() {
    if (this.wait || this.player.state !== 'sonando') return;
    const t = now();
    const seen = new Set<number>();
    if (this.poly) for (const p of this.pending) {
      if (seen.has(p.on)) continue;
      seen.add(p.on);
      const at = this.player.timeOf(p.on) + this.lat;
      const d = t - at;
      if (d < 0.1) break;
      if (d < Math.max(0.42, Math.min(0.7, p.dur * this.player.secondsPerQuarter))) {
        const g = this.groups.get(p.on)!;
        const pr = chordPresence(g.map((x) => x.midi), this.judge.a4);
        g.forEach((x, i) => this.presence.set(x.key, Math.max(this.presence.get(x.key) ?? 0, pr[i])));
      }
    }
    // una nota larga no retrasa a las cortas que terminan antes
    const open: Play[] = [];
    for (const p of this.pending) {
      const from = this.player.timeOf(p.on) + this.lat, to = this.player.timeOf(p.on + p.dur) + this.lat;
      if (t < to + 0.09) open.push(p); else this.grade(p, from, to);
    }
    this.pending = open;
  }
  /** Al terminar la canción cierra las notas que falten. */
  flush() {
    for (const p of this.pending) this.grade(p, this.player.timeOf(p.on) + this.lat, this.player.timeOf(p.on + p.dur) + this.lat);
    this.pending = [];
  }
  private grade(p: Play, from: number, to: number) {
    let r = this.judge.grade({ id: p.key, midi: p.midi, from, to });
    if (this.poly && (r.verdict === 'falta' || r.verdict === 'otra') && (this.presence.get(p.key) ?? 0) >= 0.5) r = { ...r, verdict: 'bien', cents: 0, inTune: 100 };
    this.results.set(p.key, r); this.all.push(r);
    this.onResult(p, r);
  }

  private hearWait(m: number | null, t: number) {
    const w = this.wait!;
    const g = w.groups[w.at];
    if (!g) return;
    const top = g[g.length - 1];
    if (m !== null) this.live = { midi: m, cents: centsTo(m, top.midi, this.judge.low), target: top };
    else if (this.live && !this.judge.now(t, 0.2)) { this.live = null; w.rearm = false; }
    let ok = false;
    if (g.length > 1) ok = chordPresence(g.map((x) => x.midi), this.judge.a4).filter((x) => x >= 0.5).length >= Math.ceil(g.length * 0.7);
    else if (m !== null) ok = Math.abs(centsTo(m, top.midi, this.judge.low)) <= Math.max(30, this.judge.tolerance);
    if (w.rearm) { if (!ok) w.rearm = false; else if (!this.attack()) return; }
    w.good = ok ? w.good + 1 : Math.max(0, w.good - 2);
    if (w.good < 9) return;
    const med = this.judge.now(t, 0.12);
    for (const p of g) {
      const cents = g.length === 1 && med !== null ? Math.round(centsTo(med, p.midi, true)) : 0;
      const r: NoteResult = { id: p.key, midi: p.midi, verdict: Math.abs(cents) <= this.judge.tolerance ? 'bien' : cents > 0 ? 'alto' : 'bajo', cents, inTune: 100 };
      this.results.set(p.key, r); this.all.push(r); this.onResult(p, r);
    }
    w.good = 0; w.at++;
    const next = w.groups[w.at];
    if (!next) { this.wait = null; this.onDone(); return; }
    // una nota repetida exige volver a atacar
    w.rearm = next[next.length - 1].midi === top.midi;
    this.base = this.level;
    this.player.hold(next[0].on);
    this.onAdvance(next[0].on);
  }
  private base = 0;
  private attack(): boolean {
    if (this.level < this.base * 0.6) this.base = this.level;
    if (this.level > this.base * 1.5) { this.wait!.rearm = false; return true; }
    return false;
  }
}

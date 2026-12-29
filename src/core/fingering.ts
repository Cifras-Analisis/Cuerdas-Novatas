// Digitación: elige cuerda, traste y dedo para cada nota minimizando los movimientos de la mano.
// En instrumentos de arco, «traste» es el semitono desde la cuerda al aire.
import type { Instrument } from './instruments';
import type { Spelled } from './music';
import { STEP_PC, mod, spell } from './music';

export interface Finger { string: number; fret: number; finger: number; pos: number; hand?: 'izq' | 'der' }
/** Lugar escrito en una tablatura. */
export interface Place { string: number; fret: number }
export interface FingerInput { id: string; midi: number; sp: Spelled; on: number; staff?: number }

/** Todas las formas razonables de tocar una nota. */
export function options(ins: Instrument, midi: number, sp?: Spelled): Finger[] {
  const out: Finger[] = [];
  ins.strings.forEach((open, string) => {
    const fret = midi - open;
    if (fret < 0 || fret > ins.frets) return;
    if (fret === 0) { out.push({ string, fret, finger: 0, pos: 0 }); return; }
    if (ins.family === 'traste') {
      for (let f = 1; f <= 4; f++) if (fret - f + 1 >= 1) out.push({ string, fret, finger: f, pos: fret - f + 1 });
    } else if (ins.id === 'violin' || ins.id === 'viola') {
      // El dedo sale de contar letras desde la cuerda al aire: Sol en la cuerda Re = dedo 3.
      const s = sp ?? spell(midi);
      const o = spell(open);
      const steps = s.step + s.octave * 7 - (o.step + o.octave * 7);
      const n = Math.max(1, steps); // Sol♯ en la cuerda Sol: primer dedo bajo
      for (let f = 1; f <= 4; f++) { const pos = n - f + 1; if (pos >= 1) out.push({ string, fret, finger: f, pos }); }
    } else if (ins.id === 'contrabajo') {
      [[1, 0], [2, 1], [4, 2]].forEach(([f, d]) => { if (fret - d >= 1) out.push({ string, fret, finger: f, pos: fret - d }); });
    } else {
      for (let f = 1; f <= 4; f++) { const pos = fret - f + 1; if (pos >= 1) out.push({ string, fret, finger: f, pos }); }
    }
  });
  return out;
}

function restCost(ins: Instrument, o: Finger): number {
  if (o.finger === 0) return 0;
  const first = ins.id === 'violonchelo' || ins.id === 'contrabajo' ? 2 : 1;
  let c = Math.abs(o.pos - first) * 0.9 + (o.finger === 4 ? 0.7 : 0);
  if (ins.family === 'traste') c = (o.pos - 1) * 0.5 + (o.finger === 4 ? 0.25 : 0) + (ins.strings.length - 1 - o.string) * 0.05;
  return c;
}

function moveCost(a: Finger, b: Finger): number {
  const str = Math.abs(a.string - b.string) * 0.35;
  if (a.finger === 0 || b.finger === 0) return str;
  const shift = Math.abs(a.pos - b.pos);
  // el mismo dedo en otra cuerda y otro traste obliga a saltar
  const hop = a.finger === b.finger && a.string !== b.string && a.fret !== b.fret ? 0.6 : 0;
  return str + (shift ? 1.6 + shift * 0.8 : 0) + hop;
}

function chordOption(ins: Instrument, notes: FingerInput[], near: number, given?: Map<string, Place>): Finger[] {
  // con tablatura no hay nada que elegir salvo los dedos
  const cands = given && notes.every((n) => given.has(n.id)) && new Set(notes.map((n) => given.get(n.id)!.string)).size === notes.length ? notes.map((n) => { const p = given.get(n.id)!; return [{ s: p.string, f: p.fret }]; }) : notes.map((n) => ins.strings.map((o, s) => ({ s, f: n.midi - o })).filter((x) => x.f >= 0 && x.f <= ins.frets));
  let best: { s: number; f: number }[] = [];
  let bestCost = Infinity;
  const pick: { s: number; f: number }[] = [];
  const walk = (i: number) => {
    if (i === notes.length) {
      const pressed = pick.filter((p) => p.f > 0).map((p) => p.f);
      const lo = pressed.length ? Math.min(...pressed) : 0;
      const span = pressed.length ? Math.max(...pressed) - lo : 0;
      const cost = (span > 3 ? (span - 3) * 8 : span * 0.6) + lo * 0.5 + (lo && near ? Math.abs(lo - near) * 0.3 : 0) + pressed.length * 0.4;
      if (cost < bestCost) { bestCost = cost; best = pick.map((p) => ({ ...p })); }
      return;
    }
    for (const c of cands[i]) if (!pick.some((p) => p.s === c.s)) { pick.push(c); walk(i + 1); pick.pop(); }
  };
  if (notes.length <= ins.strings.length) walk(0);
  if (!best.length) return [];
  const pressed = [...new Set(best.filter((b) => b.f > 0).map((b) => b.f))].sort((a, b) => a - b);
  const lo = pressed[0] ?? 0;
  const byFret = best.map((b, i) => ({ ...b, i })).filter((b) => b.f > 0).sort((a, b) => a.f - b.f || a.s - b.s);
  const barre = byFret.length > 4;
  const res: Finger[] = best.map((b) => ({ string: b.s, fret: b.f, finger: 0, pos: lo }));
  let next = 1;
  byFret.forEach((b, k) => {
    if (barre && b.f === lo) { res[b.i].finger = 1; next = 2; return; }
    // deja libres los dedos de los trastes intermedios cuando alcanzan
    const room = 4 - (byFret.length - k - 1);
    const f = Math.min(Math.max(next, Math.min(b.f - lo + 1, room)), 4);
    res[b.i].finger = f;
    next = f + 1;
  });
  return res;
}

/** Digita toda la partitura. `fixed` son las elecciones del usuario (id -> opción); `given`, la cuerda y el traste que ya trae la partitura. */
export function fingerScore(ins: Instrument, notes: FingerInput[], fixed: Record<string, Finger> = {}, given?: Map<string, Place>): Map<string, Finger> {
  const out = new Map<string, Finger>();
  if (ins.family === 'voz') return out;
  const groups: FingerInput[][] = [];
  for (const n of [...notes].sort((a, b) => a.on - b.on || a.midi - b.midi)) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(g[0].on - n.on) < 1e-6 && (ins.family !== 'teclado' || g[0].staff === n.staff)) g.push(n);
    else groups.push([n]);
  }
  if (ins.family === 'teclado') {
    for (const st of [1, 2]) pianoFingers(groups.filter((g) => (g[0].staff ?? 1) === st), st === 2, out);
    for (const [id, f] of Object.entries(fixed)) if (out.has(id)) out.set(id, f);
    return out;
  }
  // Viterbi sobre las opciones de cada momento; un acorde aporta una sola opción conjunta.
  interface Cell { opts: Finger[][]; cost: number[]; back: number[] }
  const cells: Cell[] = [];
  groups.forEach((g) => {
    let opts: Finger[][];
    if (g.length === 1) {
      const f = fixed[g[0].id];
      const p = given?.get(g[0].id), all = f ? [f] : options(ins, g[0].midi, g[0].sp), same = p && !f ? all.filter((o) => o.string === p.string && o.fret === p.fret) : [];
      // un traste más allá de los que dibuja la app también se respeta
      opts = (same.length ? same : p && !f ? (p.fret ? [1, 2, 3, 4].map((k) => ({ ...p, finger: k, pos: Math.max(1, p.fret - k + 1) })) : [{ ...p, finger: 0, pos: 0 }]) : all).map((o) => [o]);
    } else {
      const c = chordOption(ins, g, 0, given);
      const one = c.filter((x) => x.fret > 0);
      // una sola nota pisada con cuerdas al aire: el dedo se elige como si fuera una nota suelta
      if (one.length === 1 && !fixed[g[c.indexOf(one[0])].id]) {
        const at = c.indexOf(one[0]), ways = options(ins, g[at].midi, g[at].sp).filter((o) => o.string === one[0].string && o.fret === one[0].fret);
        opts = ways.length ? ways.map((o) => c.map((x, i) => (i === at ? o : { ...x, pos: 0 }))) : [c];
      } else opts = c.length ? [c] : [];
    }
    const prev = cells[cells.length - 1];
    const rep = (o: Finger[]) => o.find((x) => x.finger > 0) ?? o[0];
    const cost: number[] = [];
    const back: number[] = [];
    opts.forEach((o, k) => {
      const r = o.reduce((s, x) => s + restCost(ins, x), 0) / o.length;
      cost[k] = r; back[k] = -1;
      if (prev?.opts.length) {
        let best = Infinity;
        prev.opts.forEach((p, j) => {
          const c = prev.cost[j] + moveCost(rep(p), rep(o));
          if (c < best) { best = c; back[k] = j; }
        });
        cost[k] = best + r;
      }
    });
    cells.push({ opts, cost, back });
  });
  let k = -1;
  for (let i = cells.length - 1; i >= 0; i--) {
    const c = cells[i];
    if (!c.opts.length) { k = -1; continue; }
    if (k < 0 || k >= c.opts.length) k = c.cost.indexOf(Math.min(...c.cost));
    c.opts[k].forEach((f, j) => out.set(groups[i][j].id, fixed[groups[i][j].id] ?? f));
    k = c.back[k];
  }
  return out;
}

const isBlack = (m: number) => !STEP_PC.includes(mod(m, 12));

function pianoFingers(groups: FingerInput[][], left: boolean, out: Map<string, Finger>) {
  const hand = left ? 'izq' as const : 'der' as const;
  const put = (n: FingerInput, finger: number) => out.set(n.id, { string: -1, fret: 0, finger, pos: 0, hand });
  const shapes: Record<number, number[]> = { 2: [1, 5], 3: [1, 3, 5], 4: [1, 2, 3, 5], 5: [1, 2, 3, 4, 5] };
  // se piensa como mano derecha; la izquierda es su espejo
  const key = (n: FingerInput) => (left ? -n.midi : n.midi);
  let run: FingerInput[] = [];
  const flush = () => {
    if (!run.length) return;
    let cost: number[] = [1, 2, 3, 4, 5].map((f) => (f === 1 && isBlack(run[0].midi) ? 1.5 : 0));
    const back: number[][] = [];
    for (let i = 1; i < run.length; i++) {
      const d = key(run[i]) - key(run[i - 1]);
      const nc: number[] = []; const b: number[] = [];
      for (let f = 1; f <= 5; f++) {
        let best = Infinity, arg = 0;
        for (let p = 1; p <= 5; p++) {
          let c = 0;
          const df = f - p;
          if (d === 0) c = df === 0 ? 0 : 1.5;
          else if (df === 0) c = 4;
          else if (Math.sign(d) === Math.sign(df)) {
            const ideal = Math.abs(df) * 1.8;
            c = Math.abs(Math.abs(d) - ideal) * (Math.abs(d) > ideal ? 0.7 : 0.45);
          } else {
            // paso del pulgar por debajo o de un dedo por encima
            const cross = (d > 0 && f === 1 && p >= 2 && p <= 4) || (d < 0 && p === 1 && f >= 2 && f <= 4);
            c = cross && Math.abs(d) <= 3 ? 1.6 + (isBlack(run[i].midi) && f === 1 ? 2 : 0) : 12;
          }
          if (f === 1 && isBlack(run[i].midi)) c += 1;
          if (f === 4) c += 0.15;
          if (cost[p - 1] + c < best) { best = cost[p - 1] + c; arg = p; }
        }
        nc.push(best); b.push(arg);
      }
      cost = nc; back.push(b);
    }
    let f = cost.indexOf(Math.min(...cost)) + 1;
    for (let i = run.length - 1; i >= 0; i--) { put(run[i], f); if (i > 0) f = back[i - 1][f - 1]; }
    run = [];
  };
  for (const g of groups) {
    if (g.length === 1) { run.push(g[0]); continue; }
    flush();
    const s = [...g].sort((a, b) => key(a) - key(b));
    const shape = shapes[s.length] ?? s.map((_, i) => Math.min(5, i + 1));
    const span = Math.abs(s[s.length - 1].midi - s[0].midi);
    s.forEach((n, i) => put(n, s.length === 2 && span < 7 ? (i ? Math.min(5, 1 + Math.round(span / 1.8)) : 1) : shape[i]));
  }
  flush();
}

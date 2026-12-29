// Ejercicios que escuchan el instrumento: tocar notas en orden, sostener una nota y acordes.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from './ChordDiagram';
import { Fingerboard, FINGER_NAMES, type Mark } from './Fingerboard';
import { Gauge } from './Gauge';
import { Piano } from './Piano';
import { Icon, toast, useFrame } from './ui';
import { now, playNote, playSequence } from '../core/audio';
import { shapeNotes, type Shape } from '../core/chords';
import { fingerScore, type Finger } from '../core/fingering';
import type { Instrument } from '../core/instruments';
import { centsTo, Judge } from '../core/judge';
import { chordPresence, listen, threshold } from '../core/mic';
import { midiOf, nameOf, spell, type Spelled } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

/** Micrófono con lectura limpia: avisa de cada altura estable y de cada silencio. `low`: la altura podría ser una octava más grave. */
export function useEar(on: boolean, ins: Instrument, fn: (m: number | null, rms: number, t: number, low: boolean) => void, clear?: number) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (!on) return;
    const s = settings.value, j = new Judge(s.a4, s.tolerance, s.gate);
    let off: (() => void) | undefined, dead = false;
    listen((x) => { const m = j.accept(x, clear); f.current(m, x.rms, x.t, j.low); }, ins.detect).then((o) => { if (dead) o(); else off = o; }).catch((e: Error) => toast(e.message));
    return () => { dead = true; off?.(); };
  }, [on, ins.id]);
}
const word = (c: number, tol: number, ins: Instrument) => Math.abs(c) <= tol ? { c: 'ok', t: tr('Afinada') }
  : Math.abs(Math.abs(c) - 1200) < 60 ? { c: 'miss', t: tr`Es la misma nota, pero una octava más ${c > 0 ? tr('aguda') : tr('grave')}` }
  : Math.abs(c) > 100 ? { c: 'miss', t: c > 0 ? tr('Es otra nota, más aguda') : tr('Es otra nota, más grave') }
    : c > 0 ? { c: 'high', t: ins.family === 'arco' ? tr('↑ Alta: acerca el dedo a la cejuela') : tr('↑ Alta: afloja la presión o revisa la afinación') } : { c: 'low', t: ins.family === 'arco' ? tr('↓ Baja: acerca el dedo al puente') : tr('↓ Baja: revisa la afinación') };

export function NoteCheck({ ins, notes, fixed, fifths = 0, onDone }: { ins: Instrument; notes: Spelled[]; fixed?: (Finger | undefined)[]; fifths?: number; onDone: () => void }) {
  const s = settings.value, [i, setI] = useState(0), [on, setOn] = useState(false), [say, setSay] = useState<{ c: string; t: string } | null>(null);
  const midis = useMemo(() => notes.map(midiOf), [notes]);
  const fingers = useMemo(() => { const fx: Record<string, Finger> = {}; fixed?.forEach((f, k) => { if (f) fx[k] = f; }); return fingerScore(ins, midis.map((m, k) => ({ id: String(k), midi: m, sp: notes[k], on: k })), fx); }, [ins.id, notes]);
  const st = useRef({ i: 0, held: 0, last: 0, quiet: true, low: 1, cents: null as number | null, at: 0, tone: 0 });
  const tol = ins.family === 'arco' || ins.family === 'voz' ? Math.max(20, s.tolerance) : 35, need = ins.family === 'arco' || ins.family === 'voz' ? 0.35 : 0.09;
  const done = i >= notes.length;
  useEar(on && !done, ins, (m, rms, t, low) => {
    const x = st.current;
    x.low = Math.min(x.low * 1.02, rms);
    if (t < x.tone) return;
    if (m === null) { if (t - x.last > 0.18) { x.quiet = true; x.held = 0; x.cents = null; } return; }
    const dt = Math.min(0.05, t - x.last); x.last = t;
    const c = ins.family === 'voz' ? ((((m - midis[x.i]) * 100 + 600) % 1200) + 1200) % 1200 - 600 : centsTo(m, midis[x.i], low);
    x.cents = c; x.at = t;
    // si se repite la nota hay que volver a atacarla
    if (!x.quiet && x.i > 0 && midis[x.i] === midis[x.i - 1]) { if (rms > x.low * 1.6) x.quiet = true; else return; }
    // duda entre esta nota y su octava grave: ese instante no cuenta
    if (low && Math.abs((m - midis[x.i]) * 100) < 50) return;
    x.held = Math.abs(c) <= tol ? x.held + dt : Math.max(0, x.held - dt * 2);
    if (x.held >= need) { x.held = 0; x.quiet = false; x.low = rms; x.i++; setI(x.i); if (x.i >= midis.length) { setOn(false); setSay({ c: 'ok', t: tr('Muy bien') }); onDone(); } }
  });
  useFrame(() => { const x = st.current, w = x.cents === null || now() - x.at > 0.5 ? null : word(x.cents, tol, ins); if (w?.t !== say?.t) setSay(w); }, on && !done);
  const cur = Math.min(i, notes.length - 1), f = fingers.get(String(cur)), n = notes[cur];
  const mark = (k: number, kind: Mark['kind']): Mark[] => { const g = fingers.get(String(k)); return g && g.string >= 0 ? [{ string: g.string, fret: g.fret, finger: g.finger, kind, label: nameOf(notes[k], { system: s.names, acc: s.acc, fifths }) }] : []; };
  const frets = Math.max(ins.family === 'arco' ? 7 : 5, ...[...fingers.values()].map((g) => g.fret + 1));
  const live = st.current.cents;
  return <div class="card stack">
    <div class="row" style="justify-content:space-between"><div class="row" style="gap:14px"><b style="font:560 2.6rem/1 var(--display)">{nameOf(n, { system: s.names, acc: s.acc, fifths })}</b><span>{f && f.string >= 0 ? <><span class={`dot f${f.finger}`}>{f.finger}</span>{tr` ${f.finger ? `${FINGER_NAMES[f.finger]}, ${ins.family === 'arco' ? tr('semitono') : tr('traste')} ${f.fret}, ` : tr('al aire, ')}cuerda `}{nameOf(spell(ins.strings[f.string]), { system: s.names })}</> : f ? tr`dedo ${f.finger}` : ''}</span></div>
      <span class="dim num">{Math.min(i + 1, notes.length)}{tr(' de ')}{notes.length}</span></div>
    {ins.strings.length ? <Fingerboard ins={ins} fifths={fifths} frets={frets} marks={done ? [] : [...(i + 1 < notes.length ? mark(i + 1, 'sigue') : []), ...mark(i, 'ahora')]} live={on && live !== null && f && f.string >= 0 && Math.abs(live) < 200 && say ? { string: f.string, fret: f.fret + live / 100, state: Math.abs(live) <= tol ? 'bien' : live > 0 ? 'alto' : 'bajo' } : null} />
      : ins.family === 'teclado' ? <Piano from={Math.min(...midis) - 3} to={Math.max(...midis) + 4} fifths={fifths} marks={done ? [] : [{ midi: midis[cur], finger: f?.finger, kind: 'ahora' }]} /> : <Gauge read={() => (on && say ? st.current.cents : null)} />}
    <div class={`say ${done ? 'ok' : say?.c ?? 'dim'}`} aria-live="polite">{done ? tr('Lo lograste') : on ? say?.t ?? tr('Te escucho…') : ''}</div>
    <div class="row">{done ? <button class="btn" onClick={() => { st.current = { ...st.current, i: 0, held: 0, quiet: true, cents: null }; setI(0); setOn(true); }}>{tr('Repetir')}</button> : <button class={`btn ${on ? '' : 'main'}`} onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Parar') : tr('Escúchame')}</button>}
      <button class="btn" onClick={() => { st.current.tone = now() + 1.3; void playNote(ins.sound, midis[cur], { dur: 1, a4: s.a4 }); }}><Icon n="oir" />{tr('Oír la nota')}</button>
      <button class="btn" onClick={() => { const q = 0.55; st.current.tone = now() + midis.length * q + 0.4; void playSequence(ins.sound, midis.map((m, k) => ({ midi: m, at: k * q, dur: q * 0.95 })), s.a4); }}>{tr('Oír todo')}</button></div>
  </div>;
}

export function LongNote({ ins, note, seconds, onDone }: { ins: Instrument; note: Spelled; seconds: number; onDone: () => void }) {
  const s = settings.value, m0 = midiOf(note), [on, setOn] = useState(false), [view, setView] = useState({ held: 0, say: '', c: 'dim' }), [best, setBest] = useState(0);
  const st = useRef({ held: 0, last: 0, cents: null as number | null, mid: 0, hist: [] as [number, number][] }), tol = Math.max(15, s.tolerance), done = best >= seconds;
  const f = fingerScore(ins, [{ id: 'a', midi: m0, sp: note, on: 0 }]).get('a');
  useEar(on, ins, (m, _r, t, low) => {
    const x = st.current;
    if (m === null) { if (t - x.last > 0.3) { x.held = 0; x.cents = null; x.hist = []; } return; }
    const dt = Math.min(0.05, t - x.last); x.last = t;
    const c = centsTo(m, m0, low); x.cents = c;
    // el vibrato oscila alrededor de la nota: cuenta su centro, como lo percibe el oído (media de 0,35 s, unos dos ciclos)
    x.hist.push([t, c]); while (x.hist[0][0] < t - 0.35) x.hist.shift();
    x.mid = x.hist.reduce((a, h) => a + h[1], 0) / x.hist.length;
    if (Math.abs(x.mid) <= tol) x.held += dt; else x.held = Math.max(0, x.held - dt * 3);
    if (x.held >= seconds && best < seconds) { setBest(x.held); onDone(); }
  });
  useFrame(() => { const x = st.current, w = x.cents === null ? { t: tr('Te escucho…'), c: 'dim' } : word(x.mid, tol, ins); if (w.t !== view.say || Math.abs(x.held - view.held) > 0.05) setView({ held: x.held, say: w.t, c: w.c }); }, on);
  return <div class="card stack">
    <div class="row" style="justify-content:space-between"><b style="font:560 2.6rem/1 var(--display)">{nameOf(note, { system: s.names })}</b><span class="dim">{f && f.string >= 0 ? tr`${f.finger ? tr`dedo ${f.finger}, ` : tr('al aire, ')}cuerda ${nameOf(spell(ins.strings[f.string]), { system: s.names })}` : ''}</span></div>
    <Gauge read={() => (on ? st.current.cents : null)} />
    <div class="bar"><i style={`width:${done && !on ? 100 : Math.min(100, (view.held / seconds) * 100)}%;background:var(--ok)`} /></div>
    <div class={`say ${done ? 'ok' : view.c}`} aria-live="polite">{done ? tr`Lo lograste: ${seconds} segundos seguidos` : on ? view.say : tr`Sostén la nota ${seconds} segundos sin salirte de la zona verde`}</div>
    <div class="row"><button class={`btn ${on ? '' : 'main'}`} onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Parar') : tr('Escúchame')}</button><button class="btn" disabled={on} onClick={() => void playNote(ins.sound, m0, { dur: 2.5, a4: s.a4 })}><Icon n="oir" />{tr('Oír la nota')}</button></div>
  </div>;
}

const missing = (l: string[], all: number) => l.length > all / 2 ? tr('Ese es otro acorde. Revisa el dibujo') : l.length === 1 ? tr`Falta que suene la cuerda ${l[0]}` : tr`Falta que suenen las cuerdas ${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`;
export function ChordCheck({ ins, chords, onDone }: { ins: Instrument; chords: { name: string; shape: Shape }[]; onDone?: () => void }) {
  const s = settings.value, [i, setI] = useState(0), [on, setOn] = useState(false), [heard, setHeard] = useState<(boolean | null)[]>([]), [done, setDone] = useState(false);
  const good = useRef(0), next = useRef(0), idx = useRef(0), loud = useRef(0), env = useRef<[number, number][]>([]), hit = useRef(0), c = chords[i % chords.length];
  useEar(on, ins, (_m, rms, t) => {
    const min = threshold() * 1.5;
    if (rms > min) loud.current = t;
    // golpe nuevo: el volumen sube frente a los últimos 250 ms. Un acorde que sigue sonando no cuenta dos veces
    const e = env.current; while (e.length && e[0][0] < t - 0.25) e.shift();
    if (rms > min && rms > 1.35 * Math.min(...e.map((x) => x[1]), e.length ? Infinity : 0)) hit.current = t;
    e.push([t, rms]);
  });
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const t = now();
      if (t < next.current || hit.current < next.current - 0.3 || t - loud.current > 0.3) return;
      const sh = chords[idx.current % chords.length].shape, p = chordPresence(shapeNotes(ins, sh), s.a4);
      let k = 0;
      const st = sh.frets.map((f) => (f < 0 ? null : p[k++] >= 0.5));
      setHeard(st);
      good.current = p.filter((x) => x >= 0.5).length >= Math.ceil(p.length * 0.75) ? good.current + 1 : 0;
      if (good.current >= 3) { good.current = 0; next.current = t + 0.5; idx.current++; if (idx.current === chords.length) { setDone(true); onDone?.(); } setI(idx.current); setHeard([]); }
    }, 90);
    return () => clearInterval(id);
  }, [on]);
  return <div class="card stack">
    <div class="row" style="justify-content:center;gap:26px">{chords.map((x, k) => <div style={`opacity:${k === i % chords.length ? 1 : 0.45}`}><ChordDiagram ins={ins} shape={x.shape} title={x.name} size={k === i % chords.length ? 190 : 140} state={on && k === i % chords.length ? heard : undefined} /></div>)}</div>
    <div class={`say ${done ? 'ok' : 'dim'}`} style="text-align:center" aria-live="polite">{done && !on ? tr('Todos suenan limpios') : on ? (heard.some((x) => x === false) ? missing(c.shape.frets.flatMap((_, k) => (heard[k] === false ? [nameOf(spell(ins.strings[k]), { system: s.names })] : [])), heard.filter((x) => x !== null).length) : i >= chords.length ? `${i === 1 ? tr('Va 1 acorde') : tr`Van ${i} acordes`}. ${chords.length > 1 ? tr('Sigue cambiando') : tr('Suelta la mano y vuelve a ponerlo')}` : tr`Toca ${c.name} y deja que suene`) : ''}</div>
    <div class="row" style="justify-content:center"><button class={`btn ${on ? '' : 'main'}`} onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Parar') : tr('Escúchame')}</button><button class="btn" onClick={() => { next.current = now() + 2; void playSequence(ins.sound, shapeNotes(ins, c.shape).map((m, k) => ({ midi: m, at: k * 0.04, dur: 1.8, gain: 0.55 })), s.a4); }}><Icon n="oir" />{tr('Oír el acorde')}</button></div>
  </div>;
}

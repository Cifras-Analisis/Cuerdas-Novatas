import { useEffect, useRef, useState } from 'preact/hooks';
import { Gauge } from '../components/Gauge';
import { Head, Icon, Seg, toast, useFrame } from '../components/ui';
import { now, playNote, type Voice } from '../core/audio';
import { instrument } from '../core/instruments';
import { heard, median } from '../core/judge';
import { listen } from '../core/mic';
import { freqOf, midiOfFreq, nameOf, spell } from '../core/music';
import { set, settings } from '../core/store';
import { low, tr } from '../i18n';

/** La altura, bajada una octava cuando el detector duda y así cae en una cuerda: los teléfonos recortan los graves y dejan más fuerte la octava. */
export const settle = (m: number, low: boolean | undefined, strings: number[]) => { const far = (x: number) => Math.min(...strings.map((s) => Math.abs(s - x))); return low && strings.length && far(m - 12) < Math.min(1.5, far(m)) ? m - 12 : m; };

/** Lectura estable del micrófono: mediana corta más suavizado. */
export function usePitch(on: boolean, detect: [number, number], strings: number[] = []) {
  const st = useRef({ buf: [] as { t: number; m: number }[], m: null as number | null, last: 0 });
  const [error, setError] = useState('');
  useEffect(() => {
    if (!on) return;
    let off: (() => void) | undefined, dead = false;
    listen((f) => {
      const s = st.current;
      if (heard(f, (f.gate ?? settings.value.gate) * 0.5, 0.86)) {
        s.buf.push({ t: f.t, m: settle(midiOfFreq(f.f, settings.value.a4), f.low, strings) });
        s.buf = s.buf.filter((x) => x.t > f.t - 0.14);
        const m = median(s.buf.map((x) => x.m));
        s.m = s.m === null || Math.abs(m - s.m) > 0.6 ? m : s.m + (m - s.m) * 0.22;
        s.last = f.t;
      } else if (f.t - s.last > 0.35) { s.m = null; s.buf = []; }
    }, detect).then((o) => { if (dead) o(); else off = o; }).catch((e: Error) => setError(e.message));
    return () => { dead = true; off?.(); st.current.m = null; };
  }, [on, detect[0], detect[1], strings.join()]);
  return { read: () => st.current.m, error };
}

export function Tuner() {
  const s = settings.value, ins = instrument(s.instrument);
  const [on, setOn] = useState(false), [target, setTarget] = useState<number | null>(null);
  const [view, setView] = useState<{ m: number | null; near: number; cents: number }>({ m: null, near: 69, cents: 0 });
  const [done, setDone] = useState<Set<number>>(new Set());
  const { read, error } = usePitch(on, ins.detect, ins.strings);
  const held = useRef({ midi: 0, since: 0 });
  const tone = useRef<Voice | null>(null);
  useEffect(() => { setTarget(null); setDone(new Set()); }, [ins.id]);
  useEffect(() => { if (error) { setOn(false); toast(error); } }, [error]);

  const goal = (m: number) => target ?? (ins.strings.length ? ins.strings.reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)) : Math.round(m));
  // si no toca una cuerda cercana, se muestra en modo cromático
  const ref = (m: number) => { const g = goal(m); return target !== null || Math.abs(g - m) < 2.5 ? g : Math.round(m); };
  const cents = () => { const m = read(); return m === null ? null : (m - ref(m)) * 100; };
  useFrame(() => {
    const m = read();
    if (m === null) { if (view.m !== null) setView({ ...view, m: null }); held.current.since = 0; return; }
    const g = ref(m), c = Math.round((m - g) * 100);
    if (view.m === null || view.near !== g || view.cents !== c) setView({ m, near: g, cents: c });
    if (Math.abs(c) <= 5 && ins.strings.includes(g)) {
      if (held.current.midi !== g || !held.current.since) held.current = { midi: g, since: now() };
      else if (now() - held.current.since > 0.8 && !done.has(g)) setDone(new Set([...done, g]));
    } else held.current.since = 0;
  }, on);

  const n = spell(view.near, 0, s.spelling), nm = nameOf(n, { system: s.names });
  const base = nm.replace(/[♯♭]/, ''), acc = nm.slice(base.length);
  const live = view.m !== null, far = Math.abs(view.cents) > 50;
  const word = !live ? '' : Math.abs(view.cents) <= 5 ? tr('Afinada') : far ? (view.cents < 0 ? tr('Muy baja: tensa la cuerda') : tr('Muy alta: afloja la cuerda')) : view.cents < 0 ? tr`↓ Baja ${-view.cents} cents: tensa un poco` : tr`↑ Alta ${view.cents} cents: afloja un poco`;
  return <div class="view">
    <Head title={tr('Afinador')} back="#/herramientas">{ins.strings.length ? tr`Toca una cuerda al aire de tu ${low(ins.name)}. La app reconoce cuál es.` : tr('Canta o toca una nota y mira qué tan cerca está.')}</Head>
    <div class="card tuner">
      <div class={`name ${!live ? 'dim' : Math.abs(view.cents) <= 5 ? 'ok' : ''}`}>{live ? <>{base}<sup>{acc}</sup><sub>{n.octave}</sub></> : <span style="opacity:.35">{on ? '–' : nameOf(spell(ins.strings[0] ?? 69), { system: s.names })}</span>}</div>
      <Gauge read={cents} />
      <div class={`say ${!live ? 'dim' : Math.abs(view.cents) <= 5 ? 'ok' : view.cents < 0 ? 'low' : 'high'}`} aria-live="polite">{on ? word || tr('Esperando sonido…') : tr('El micrófono está apagado')}</div>
      {live && <div class="sm dim num">{freqOf(view.m!, s.a4).toFixed(1)}{tr` Hz, objetivo ${freqOf(view.near, s.a4).toFixed(1)} Hz`}</div>}
      <button class={`btn ${on ? '' : 'main'}`} onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Apagar micrófono') : tr('Empezar a afinar')}</button>
      {ins.strings.length > 0 && <div class="strbtns" role="group" aria-label="Cuerdas">{ins.strings.map((m) => { const q = spell(m); return <button class={`strbtn ${done.has(m) ? 'done' : ''}`} aria-pressed={target === m} title={tr('Oír esta cuerda y fijarla como objetivo')} onClick={() => { tone.current?.stop(); if (target === m) { setTarget(null); return; } setTarget(m); void playNote(ins.sound, m, { dur: 2.2, a4: s.a4 }).then((v) => { tone.current = v; }); }}>{nameOf(q, { system: s.names })}<small>{done.has(m) ? tr('lista') : q.octave}</small></button>; })}</div>}
      <p class="sm dim">{tr('Toca un botón para oír la cuerda y afinar solo esa. Vuelve a tocarlo para que la app la detecte sola.')}</p>
    </div>
    <div class="card row" style="margin-top:14px;justify-content:space-between"><div><b>{tr('La de referencia')}</b><p class="sm dim">{tr('440 Hz es lo habitual. Muchas orquestas usan 442.')}</p></div>
      <div class="row tight"><Seg label={tr('Referencia')} value={[432, 440, 442].includes(s.a4) ? s.a4 : 0} options={[[432, '432'], [440, '440'], [442, '442']]} onChange={(a4) => a4 && set({ a4 })} /><button class="btn icon" aria-label={tr('Bajar referencia')} onClick={() => set({ a4: Math.max(410, s.a4 - 1) })}><Icon n="menos" /></button><b class="num">{s.a4} Hz</b><button class="btn icon" aria-label={tr('Subir referencia')} onClick={() => set({ a4: Math.min(470, s.a4 + 1) })}><Icon n="mas" /></button></div></div>
  </div>;
}

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Gauge } from '../components/Gauge';
import { useEar } from '../components/Listen';
import { MiniScore } from '../components/MiniScore';
import { Head, Icon, Med, toast } from '../components/ui';
import { courseFor, lessonsOf, ALL } from '../content/lessons';
import { adapt } from '../core/adapt';
import { now, playNote } from '../core/audio';
import { parseChord, shapeNotes, shapes } from '../core/chords';
import { songXml, type SongDef } from '../core/dsl';
import { instrument, type Instrument } from '../core/instruments';
import { centsTo, median } from '../core/judge';
import { chordPresence, threshold } from '../core/mic';
import { CHORDS, mod, nameOf, spell } from '../core/music';
import { gradeChords, gradeLong, gradeNotes, gradePulse, stagesFor, startLesson, topicState, TOPICS, type Outcome, type Stage, type TheoryQ } from '../core/placement';
import { keepAwake } from '../core/platform';
import { Player, timeline } from '../core/player';
import { Coach } from '../core/practice';
import { readScore, tidy, xmlOf } from '../core/score';
import { addTime, progress, settings, type TestResult } from '../core/store';
import { Advice } from './Plan';
import { tok } from '../content/basics';
import { rich } from './Lesson';
import { Tuner } from './Tuner';
import { lang, low, tr } from '../i18n';

type Row = TestResult['skill'][number];
const row = (x: { id: string; title: string }, o: Outcome | null): Row => ({ id: x.id, title: x.title, ok: o ? o.ok : null, detail: o?.detail ?? '' });

export function Placement() {
  const ins = instrument(settings.value.instrument), stages = useMemo(() => stagesFor(ins), [ins.id]), old = progress.value.tests[ins.id];
  const [step, setStep] = useState<'inicio' | 'tocar' | 'teoria' | 'fin'>(old ? 'fin' : 'inicio'), [k, setK] = useState(0), [skill, setSkill] = useState<Row[]>([]), [last, setLast] = useState<Outcome | null>(null), [tries, setTries] = useState(0), t0 = useRef(performance.now());
  useEffect(() => { void keepAwake(true); return () => { void keepAwake(false); addTime('lecciones', Math.min(3600, (performance.now() - t0.current) / 1000)); }; }, []);
  useEffect(() => { scrollTo(0, 0); }, [step, k, last]);
  const begin = (to: 'tocar' | 'teoria') => { setSkill([]); setK(0); setTries(0); setLast(null); setStep(to); };
  const done = (theory: Row[]) => {
    const all = stages.map((s) => skill.find((x) => x.id === s.id) ?? row(s, null)), r: TestResult = { at: Date.now(), skill: all, theory, start: startLesson(ins, Object.fromEntries(all.map((x) => [x.id, x.ok]))) };
    progress.value = { ...progress.value, tests: { ...progress.value.tests, [ins.id]: r } };
    setStep('fin');
  };
  // tras dos etapas falladas seguidas ya se sabe el nivel
  function next(o: Outcome) {
    const list = [...skill, row(stages[k], o)], two = list.length > 1 && !list[list.length - 1].ok && !list[list.length - 2].ok;
    setSkill(list); setLast(null); setTries(0);
    if (two || k + 1 >= stages.length || (!o.ok && k === 0)) setStep('teoria'); else setK(k + 1);
  }
  if (step === 'fin' && progress.value.tests[ins.id]) return <Result ins={ins} r={progress.value.tests[ins.id]} again={() => begin('tocar')} />;
  if (step === 'teoria') return <Shell title={tr('Teoría')} text={tr('Responde lo que sabes. Si no sabes, dilo: adivinar solo te manda más adelante de lo que te conviene.')}><Theory ins={ins} onDone={done} /></Shell>;
  if (step === 'inicio' || step === 'fin') return <div class="view" style="max-width:760px"><Head title={tr('Test de nivel')} back="#/lecciones">{tr`Para saber desde dónde empezar con ${ins.family === 'voz' ? tr('tu voz') : tr`tu ${low(ins.name)}`}.`}</Head><div class="stack lg">
    <div class="list">{[['mic', tr('Tocas'), tr('Notas, escalas, lectura con pulso') + (ins.family === 'arco' || ins.family === 'voz' ? '' : tr(' y acordes')) + tr('. La app mide cada nota y se detiene cuando encuentra tu nivel.')], ['leer', tr('Respondes'), tr('Hasta seis temas de teoría. Las preguntas cambian cada vez.')], ['prueba', tr('Recibes un punto de partida'), tr('Ves qué salió bien, qué falta y tu primera lección. Puedes repetirlo cuando quieras.')]].map(([i, t, d]) => <div class="item"><Med n={i} /><div class="t"><b>{t}</b><span>{d}</span></div></div>)}</div>
    <p class="note">{tr('Busca un lugar tranquilo')}{ins.strings.length ? <>{tr(' y ')}<a href="#/afinador">{tr('afina antes de empezar')}</a></> : ''}{tr('. Dura entre tres y ocho minutos.')}</p>
    <div class="row"><button class="btn main" onClick={() => begin('tocar')}><Icon n="play" />{tr('Empezar')}</button><button class="btn" onClick={() => begin('teoria')}>{ins.family === 'voz' ? tr('Nunca he cantado') : tr('Nunca he tocado')}{tr(': ir a la teoría')}</button></div></div></div>;
  const s = stages[k];
  return <Shell title={s.title} text={s.text} at={k} of={stages.length}>
    {last ? <div class="card stack"><div class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class={`lnum ${last.ok ? 'done' : ''}`}><Icon n={last.ok ? 'ok' : 'cerrar'} /></span><div><h2>{last.ok ? tr('Superada') : last.tune ? tr('Primero afina') : tr('Todavía no')}</h2><p class="dim">{last.detail}</p></div></div>
      {last.tune && <div class="embed"><Tuner /></div>}
      <div class="row">{last.tune ? <button class="btn main" onClick={() => setLast(null)}>{tr('Ya afiné, repetir')}</button> : <button class="btn main" onClick={() => next(last)}>{tr('Seguir')}</button>}{!last.ok && !last.tune && tries < 1 && <button class="btn" onClick={() => { setTries(tries + 1); setLast(null); }}>{tr('Intentar otra vez')}</button>}</div></div>
      : <><Run key={`${s.id}${tries}`} s={s} ins={ins} onDone={setLast} /><button class="btn ghost" style="justify-self:start" onClick={() => next({ ok: false, detail: tr('No la intentaste.') })}>{tr('No sé hacer esto')}</button></>}
  </Shell>;
}
const Shell = ({ title, text, at, of, children }: { title: string; text: string; at?: number; of?: number; children: preact.ComponentChildren }) => <div class="view" style="max-width:760px"><div class="lesson">
  <div class="row"><a class="btn icon ghost" href="#/lecciones" aria-label={tr('Salir del test de nivel')}><Icon n="cerrar" /></a><div class="grow"><span class="sm dim">{tr('Test de nivel')}{of ? tr`, etapa ${at! + 1} de ${of}` : ''}</span></div></div>
  {of && <div class="steps">{Array.from({ length: of }, (_, i) => <i class={i < at! ? 'done' : i === at ? 'cur' : ''} />)}</div>}
  <div><h1>{rich(title)}</h1><p class="dim" style="margin-top:8px">{rich(text)}</p></div>{children}</div></div>;

function Run({ s, ins, onDone }: { s: Stage; ins: Instrument; onDone: (o: Outcome) => void }) {
  return s.t === 'notas' ? <Notes s={s} ins={ins} onDone={onDone} /> : s.t === 'larga' ? <Long s={s} ins={ins} onDone={onDone} /> : s.t === 'pulso' ? <Pulse s={s} ins={ins} onDone={onDone} /> : <Chords s={s} ins={ins} onDone={onDone} />;
}
type P<K extends Stage['t']> = { s: Extract<Stage, { t: K }>; ins: Instrument; onDone: (o: Outcome) => void };
/** Lo escribe en la clave del instrumento, con las notas en su altura real. */
const written = (d: SongDef, ins: Instrument) => { const x = adapt(readScore(songXml(d)), ins, 0); return x; };
const picture = (d: SongDef, ins: Instrument, tempo = false) => { const x = written(d, ins); tidy(x.doc); const t = xmlOf(x); return tempo ? t : t.replace(/<direction[ >].*?<\/direction>/s, ''); };
const inBars = (notes: number[], fifths: number) => { const l = notes.map((m) => `${tok(m, fifths)}q`); while (l.length % 4) l.push('rq'); return l.reduce((a, t, i) => a + t + (i % 4 === 3 ? ' | ' : ' '), '').trim(); };

/** Notas en orden, al paso de quien toca. Una nota desafinada también avanza: su desviación queda medida. */
function Notes({ s, ins, onDone }: P<'notas'>) {
  const v = settings.value, [on, setOn] = useState(false), [i, setI] = useState(0), voz = ins.family === 'voz', free = voz || ins.family === 'arco', need = free ? 0.3 : 0.08;
  const xml = useMemo(() => picture({ id: 'p', title: '', fifths: s.fifths, beats: 4, beatType: 4, tempo: 80, notes: inBars(s.notes, s.fifths) }, ins), [s]);
  const st = useRef({ i: 0, held: 0, last: 0, cents: [] as number[], all: [] as (number | null)[], wrong: 0, other: 0, since: 0, mute: 0, over: false });
  const end = () => { const x = st.current; if (x.over) return; x.over = true; setOn(false); onDone(gradeNotes(ins, s.notes.map((_, k) => x.all[k] ?? null), x.wrong)); };
  const cue = (k: number) => { if (!voz) return; st.current.mute = now() + 1.1; void playNote(ins.sound, s.notes[k], { dur: 0.9, a4: v.a4 }); };
  useEffect(() => { if (!on) return; st.current.last = now(); cue(st.current.i); const t = setTimeout(end, (s.notes.length * (voz ? 6 : 4.5) + 12) * 1000); return () => clearTimeout(t); }, [on]);
  useEar(on, ins, (m, _r, t, low) => {
    const x = st.current;
    if (x.over || t < x.mute) return;
    if (m === null) { if (t - x.last > 0.15) { x.held = 0; x.cents = []; x.other = 0; } return; }
    const dt = Math.min(0.05, t - x.last), want = s.notes[x.i]; x.last = t;
    const raw = centsTo(m, want, low), c = voz ? mod(raw + 600, 1200) - 600 : raw;
    if (low && Math.abs((m - want) * 100) < 50 && !voz) return;
    if (Math.abs(c) <= 50) {
      x.held += dt; x.cents.push(c); x.other = 0;
      if (x.held < need) return;
      // en los de arco y la voz se descarta el ataque, que siempre se mueve
      x.all[x.i] = median(free ? x.cents.slice(Math.floor(x.cents.length / 3)) : x.cents); x.i++; x.held = 0; x.cents = []; setI(x.i);
      if (x.i >= s.notes.length) end(); else cue(x.i);
      return;
    }
    x.held = Math.max(0, x.held - dt); if (!x.held) x.cents = [];
    // una nota equivocada cuenta una vez, y no si es la anterior que sigue sonando o un armónico suyo
    const prev = x.i ? s.notes[x.i - 1] : null, near = Math.round(m);
    if (Math.abs(m - near) > 0.4 || (prev !== null && mod(near - prev, 12) === 0) || mod(near - want, 12) === 0) { x.other = 0; return; }
    if (near !== x.other) { x.other = near; x.since = t; } else if (x.since && t - x.since > (free ? 0.35 : 0.2)) { x.wrong++; x.since = 0; }
  });
  return <div class="card stack"><MiniScore xml={xml} scale={46} lit={on ? i : undefined} />
    <div class="row between"><b style="font:560 2.4rem/1 var(--display)">{on && i < s.notes.length ? nameOf(spell(s.notes[i], s.fifths), { system: v.names, acc: v.acc, fifths: s.fifths }) : ' '}</b><span class="dim num">{on ? tr`${Math.min(i + 1, s.notes.length)} de ${s.notes.length}` : tr`${s.notes.length} notas`}</span></div>
    <p class="say dim" aria-live="polite">{on ? tr('Te escucho…') : ''}</p>
    <div class="row"><button class={`btn ${on ? '' : 'main'}`} onClick={() => (on ? end() : setOn(true))}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Terminar') : tr('Empezar')}</button></div></div>;
}

function Long({ s, ins, onDone }: P<'larga'>) {
  const v = settings.value, [on, setOn] = useState(false), [bar, setBar] = useState(0), st = useRef({ held: 0, best: 0, last: 0, hist: [] as [number, number][], c: null as number | null, over: false });
  const end = () => { const x = st.current; if (x.over) return; x.over = true; setOn(false); onDone(gradeLong(Math.max(x.best, x.held), s.seconds, Math.max(x.best, x.held))); };
  useEffect(() => { if (!on) return; const t = setTimeout(end, 25000); return () => clearTimeout(t); }, [on]);
  useEar(on, ins, (m, _r, t, low) => {
    const x = st.current; if (x.over) return;
    if (m === null) { if (t - x.last > 0.25) { x.best = Math.max(x.best, x.held); x.held = 0; x.hist = []; x.c = null; setBar(0); } return; }
    const dt = Math.min(0.05, t - x.last), c = centsTo(m, s.note, low); x.last = t; x.c = c;
    x.hist.push([t, c]); while (x.hist[0][0] < t - 0.35) x.hist.shift();
    // el centro de la nota debe quedarse a menos de 20 cents
    if (Math.abs(x.hist.reduce((a, h) => a + h[1], 0) / x.hist.length) <= 20) x.held += dt; else { x.best = Math.max(x.best, x.held); x.held = 0; }
    setBar(Math.round((x.held / s.seconds) * 40) / 40);
    if (x.held >= s.seconds) end();
  });
  return <div class="card stack"><b style="font:560 2.4rem/1 var(--display)">{nameOf(spell(s.note), { system: v.names })}</b><Gauge read={() => (on ? st.current.c : null)} /><div class="bar"><i style={`width:${bar * 100}%`} /></div>
    <div class="row"><button class={`btn ${on ? '' : 'main'}`} onClick={() => (on ? end() : setOn(true))}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Terminar') : tr('Empezar')}</button></div></div>;
}

/** Lectura a primera vista con el metrónomo. La califica el mismo juez de la pantalla de práctica. */
function Pulse({ s, ins, onDone }: P<'pulso'>) {
  const v = settings.value, [on, setOn] = useState(false), def = useMemo(() => s.make(), [s]), xml = useMemo(() => picture(def, ins, true), [def]), run = useRef<{ p: Player; c: Coach } | null>(null);
  const halt = () => { run.current?.p.pause(); run.current?.c.stop(); run.current = null; };
  useEffect(() => halt, []);
  async function start() {
    try {
      const p = new Player(timeline(written(def, ins)), { tempo: def.tempo, speed: 1, sound: ins.sound, a4: v.a4, melody: 0, metronome: 0.8, countIn: true, loop: null }), c = new Coach(p, ins, p.line.plays);
      await c.start();
      run.current = { p, c };
      p.onEnd = () => { setTimeout(() => { c.flush(); const rs = c.all; halt(); setOn(false); onDone(gradePulse(ins, rs)); }, 250 + v.latency); };
      await p.play(0); c.arm(0, p.line.length); setOn(true);
    } catch (e) { toast((e as Error).message); halt(); }
  }
  return <div class="card stack"><MiniScore xml={xml} scale={48} /><p class="say dim" aria-live="polite">{on ? tr('Un compás de cuenta y entras') : ''}</p>
    <div class="row">{on ? <button class="btn" onClick={() => { const c = run.current?.c; halt(); setOn(false); onDone(gradePulse(ins, c ? [...c.all, ...def.notes.split(' ').slice(c.all.length).map(() => ({ id: '', midi: 0, verdict: 'falta' as const, cents: 0, inTune: 0 }))] : [])); }}><Icon n="stop" />{tr('Parar')}</button> : <button class="btn main" onClick={() => void start()}><Icon n="play" />{tr('Empezar')}</button>}</div></div>;
}

/** Acordes por su nombre, sin dibujo. Vale cualquier posición conocida del mismo acorde. */
function Chords({ s, ins, onDone }: P<'acordes'>) {
  const v = settings.value, [on, setOn] = useState(false), [i, setI] = useState(0), [left, setLeft] = useState(1), loud = useRef(0);
  const forms = useMemo(() => s.chords.map((n) => { const c = parseChord(n), pcs = CHORDS.find((x) => x.id === c.chord)!.steps.map((x) => mod(c.root + x, 12)); return { pcs, list: ins.strings.length ? shapes(ins, c.root, c.chord).slice(0, 5).map((x) => shapeNotes(ins, x)) : [48, 60, 72, 36].map((b) => CHORDS.find((x) => x.id === c.chord)!.steps.map((x) => b + c.root + x)) }; }), [s]);
  useEar(on, ins, (_m, rms, t) => { if (rms > threshold() * 1.5) loud.current = t; });
  useEffect(() => {
    if (!on) return;
    let k = 0, from = now(), good = 0; const times: (number | null)[] = [];
    const id = setInterval(() => {
      const t = now(), step = (r: number | null) => { times.push(r); k++; good = 0; from = t; setI(k); if (k >= s.chords.length) { clearInterval(id); setOn(false); onDone(gradeChords(times)); } };
      setLeft(Math.max(0, 1 - (t - from) / s.each));
      if (t - from > s.each) { step(null); return; }
      if (t - loud.current > 0.3) { good = 0; return; }
      // todas las notas del acorde deben oírse en alguna cuerda, y tres de cada cuatro cuerdas deben sonar
      const f = forms[k], hit = f.list.some((ms) => { const p = chordPresence(ms, v.a4); return p.filter((x) => x >= 0.5).length >= Math.ceil(ms.length * 0.75) && f.pcs.every((pc) => ms.some((m, j) => mod(m, 12) === pc && p[j] >= 0.5) || (f.pcs.length > 3 && !ms.some((m) => mod(m, 12) === pc))); });
      good = hit ? good + 1 : 0;
      if (good >= 3) step(t - from);
    }, 90);
    return () => clearInterval(id);
  }, [on]);
  return <div class="card stack" style="justify-items:center;text-align:center"><b style="font:560 5rem/1.1 var(--display)">{on ? s.chords[Math.min(i, s.chords.length - 1)] : s.chords[0]}</b><span class="dim">{on ? (i + 1 < s.chords.length ? tr`Después: ${s.chords[i + 1]}` : tr('Es el último')) : s.chords.join(', ')}</span><div class="bar" style="width:100%"><i style={`width:${left * 100}%;transition:none`} /></div>
    <button class={`btn ${on ? '' : 'main'}`} onClick={() => { if (on) { setOn(false); onDone(gradeChords(s.chords.map(() => null))); } else setOn(true); }}><Icon n={on ? 'stop' : 'mic'} />{on ? tr('Terminar') : tr('Empezar')}</button></div>;
}

function Theory({ ins, onDone }: { ins: Instrument; onDone: (r: Row[]) => void }) {
  const [t, setT] = useState(0), [hits, setHits] = useState<boolean[]>([]), [rows, setRows] = useState<Row[]>([]), [q, setQ] = useState<TheoryQ>(() => TOPICS[0].make(ins)), seen = useRef(new Set<string>());
  const fresh = (k: number) => { let x = TOPICS[k].make(ins); for (let g = 0; g < 30 && seen.current.has(x.q + (x.score?.notes ?? '') + x.options[x.ok]); g++) x = TOPICS[k].make(ins); seen.current.add(x.q + (x.score?.notes ?? '') + x.options[x.ok]); return x; };
  function answer(k: number) {
    const h = [...hits, k === q.ok], st = topicState(h);
    if (st === 'sigue') { setHits(h); setQ(fresh(t)); return; }
    const list = [...rows, { id: TOPICS[t].id, title: TOPICS[t].title, ok: st === 'pasa', detail: tr`${h.filter(Boolean).length} de ${h.length} respuestas.` }], stop = st === 'falla' && list.length > 1 && !list[list.length - 2].ok;
    if (stop || t + 1 >= TOPICS.length) { onDone(TOPICS.map((x) => list.find((y) => y.id === x.id) ?? { id: x.id, title: x.title, ok: null, detail: '' })); return; }
    setRows(list); setHits([]); setT(t + 1); setQ(fresh(t + 1));
  }
  return <div class="stack"><div class="row between"><b>{TOPICS[t].title}</b><span class="sm dim num">{tr`Tema ${t + 1} de `}{TOPICS.length}</span></div><div class="steps">{TOPICS.map((_, i) => <i class={i < t ? 'done' : i === t ? 'cur' : ''} />)}</div>
    <div class="card stack"><b class="big">{rich(q.q)}</b>{q.score && <div style="max-width:420px"><MiniScore def={q.score} scale={64} /></div>}<div class="answers">{q.options.map((o, k) => <button class="btn" key={`${hits.length}${t}${k}`} onClick={() => answer(k)}>{rich(o)}</button>)}</div><button class="btn ghost" style="justify-self:start" onClick={() => answer(-1)}>{tr('No lo sé')}</button></div></div>;
}

function Result({ ins, r, again }: { ins: Instrument; r: TestResult; again: () => void }) {
  const course = courseFor(ins.id), l = lessonsOf(course), at = l.findIndex((x) => x.id === r.start), weak = r.theory.filter((x) => x.ok === false).map((x) => TOPICS.find((t) => t.id === x.id)!), read = [...new Set(weak.map((t) => t.lesson))];
  const table = (t: string, rows: Row[]) => <section class="stack"><h2>{t}</h2><div class="list">{rows.map((x) => <div class="item"><span class={`lnum ${x.ok ? 'done' : ''}`}>{x.ok === null ? '–' : <Icon n={x.ok ? 'ok' : 'cerrar'} />}</span><div class="t"><b>{rich(x.title)}</b><span>{x.ok === null ? tr('No hizo falta evaluarla.') : x.detail}</span></div></div>)}</div></section>;
  return <div class="view" style="max-width:860px"><Head title={tr('Tu punto de partida')} back="#/lecciones">{ins.name}{tr`, ${new Date(r.at).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}. Es una aproximación: si una lección te queda fácil, salta a la siguiente.`}</Head><div class="stack lg">
    {r.start ? <a class="feature" href={`#/leccion/${r.start}`}><div class="stack" style="gap:6px"><span class="dim sm">{course.title}{tr`, lección ${at + 1} de `}{l.length}</span><h2>{rich(l[at].title)}</h2><p>{rich(l[at].goal)}</p></div><Med n="play" gold /></a> : <a class="feature" href="#/tocar"><div class="stack" style="gap:6px"><h2>{tr('Ya dominas este curso')}</h2><p>{tr('Lo que sigue es repertorio. Busca las partituras avanzadas.')}</p></div><Med n="tocar" gold /></a>}
    <div class="stack"><Advice ins={ins} /><div><a class="btn" href="#/plan"><Icon n="diario" />{tr('Ajustar mi plan y los recordatorios')}</a></div></div>
    {read.length > 0 && <section class="stack"><h2>{tr('Para reforzar en teoría')}</h2><div class="list">{read.map((id) => { const x = ALL.find((y) => y.lesson.id === id)!.lesson; return <a class="item" href={`#/leccion/${id}`}><Med n="leer" /><div class="t"><b>{rich(x.title)}</b><span>{rich(x.goal)}</span></div><Icon n="sigue" /></a>; })}</div></section>}
    <div class="split">{table(ins.family === 'voz' ? tr('Voz') : tr('Instrumento'), r.skill)}{table(tr('Teoría'), r.theory)}</div>
    <div><button class="btn" onClick={again}><Icon n="bucle" />{tr('Repetir el test de nivel')}</button></div></div></div>;
}

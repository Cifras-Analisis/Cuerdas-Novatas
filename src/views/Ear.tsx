import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Fingerboard, type Mark } from '../components/Fingerboard';
import { Gauge } from '../components/Gauge';
import { useEar } from '../components/Listen';
import { MiniScore } from '../components/MiniScore';
import { Piano, type KeyMark } from '../components/Piano';
import { Head, Icon, Seg, toast } from '../components/ui';
import { click, now, playNote, playSequence } from '../core/audio';
import { GAMES, melody, type Ev, type Game, type Question } from '../core/games';
import { instrument, type Instrument } from '../core/instruments';
import { centsTo } from '../core/judge';
import { INTERVALS, mod, nameOf, spell } from '../core/music';
import { addTime, progress, settings } from '../core/store';

const LIVE = [
  { id: 'eco', title: 'Eco', icon: 'mic', text: 'La app toca una frase corta y tú la repites con tu instrumento.', levels: ['Dos notas', 'Tres notas', 'Cuatro notas', 'Cinco notas', 'Seis notas, con saltos'] },
  { id: 'cantar', title: 'Cantar intervalos', icon: 'mic', text: 'Oyes una nota y cantas la que falta. Vale cualquier octava.', levels: ['Unísono y octava', 'Tercera mayor y quinta', 'Con cuarta y tercera menor', 'Con segundas y sextas', 'Todos'] },
  { id: 'melodia', title: 'Dictado melódico', icon: 'leer', text: 'Escucha una melodía y repítela en el diapasón o el teclado de la pantalla.', levels: ['Tres notas', 'Cuatro notas', 'Cinco notas', 'Seis notas', 'Ocho notas, con saltos'] },
];
const levelsOf = (id: string) => (GAMES.find((g) => g.id === id) ?? LIVE.find((g) => g.id === id)!).levels;
const stat = (id: string) => progress.value.ear[id] ?? { ok: 0, total: 0, level: 0, streak: 0 };
/** Suma un resultado. Sube de nivel tras 8 aciertos seguidos. */
function score(id: string, ok: boolean): boolean {
  const s = stat(id), streak = ok ? s.streak + 1 : 0, up = streak >= 8 && s.level < levelsOf(id).length - 1;
  progress.value = { ...progress.value, ear: { ...progress.value.ear, [id]: { ok: s.ok + (ok ? 1 : 0), total: s.total + 1, level: s.level + (up ? 1 : 0), streak: up ? 0 : streak } } };
  if (up) toast(`Subes de nivel: ${levelsOf(id)[s.level + 1].toLowerCase()}.`);
  return up;
}
const setLevel = (id: string, level: number) => { progress.value = { ...progress.value, ear: { ...progress.value.ear, [id]: { ...stat(id), level, streak: 0 } } }; };

export function Ear() {
  const row = (g: { id: string; title: string; text: string; icon: string; levels: string[] }) => { const s = stat(g.id); return <a class="tile" href={`#/oido/${g.id}`}><Icon n={g.icon} /><h3>{g.title}</h3><p>{g.text}</p>{s.total > 0 && <p class="num">Nivel {s.level + 1} de {g.levels.length}, {Math.round((s.ok / s.total) * 100)} % de aciertos</p>}</a>; };
  return <div class="view"><Head title="Oído">Cinco minutos al día bastan. Con ocho aciertos seguidos subes de nivel.</Head>
    <div class="stack lg"><section class="stack"><h2>Con tu instrumento o tu voz</h2><div class="grid">{LIVE.map(row)}</div></section><section class="stack"><h2>Escuchar y responder</h2><div class="grid">{GAMES.map(row)}</div></section></div></div>;
}

export function EarGame({ id }: { id: string }) {
  const g = GAMES.find((x) => x.id === id), live = LIVE.find((x) => x.id === id), t0 = useRef(performance.now());
  useEffect(() => () => addTime('oido', Math.min(3600, (performance.now() - t0.current) / 1000)), []);
  const info = g ?? live;
  if (!info) return <div class="view"><Head title="Oído" back="#/oido">No encontré ese ejercicio.</Head></div>;
  const s = stat(id);
  return <div class="view" style="max-width:860px"><Head title={info.title} back="#/oido" side={<select style="width:auto;max-width:100%" aria-label="Nivel" value={s.level} onChange={(e) => setLevel(id, Number(e.currentTarget.value))}>{info.levels.map((l, i) => <option value={i}>{i + 1}. {l}</option>)}</select>}>{info.text}</Head>
    {g ? <Choice key={s.level} g={g} level={s.level} /> : id === 'eco' ? <Echo key={s.level} level={s.level} /> : id === 'cantar' ? <Sing key={s.level} level={s.level} /> : <Dictation key={s.level} level={s.level} />}</div>;
}
const Tally = ({ id }: { id: string }) => { const s = stat(id); return <div class="row" style="justify-content:space-between"><div class="steps" style="width:190px" role="img" aria-label={`${s.streak} aciertos seguidos de 8`}>{Array.from({ length: 8 }, (_, i) => <i class={i < s.streak ? 'done' : ''} />)}</div><span class="sm dim num">{s.streak ? `${s.streak} seguidos` : ''}</span></div>; };

function Choice({ g, level }: { g: Game; level: number }) {
  const [q, setQ] = useState<Question>(() => g.make(level)), [ans, setAns] = useState<string | null>(null), ins = instrument(settings.value.instrument);
  const cur = useRef<{ stop: () => void } | null>(null), bus = useRef(0);
  const sound = q.piano || ins.family === 'voz' ? 'acoustic_grand_piano' : ins.sound;
  const play = async (seq: Ev[], clicks = false) => { cur.current?.stop(); const n = ++bus.current; const t = now() + 0.08; const v = await playSequence(sound, seq, settings.value.a4); if (n !== bus.current) { v.stop(); return; } cur.current = v; if (clicks) q.clicks?.forEach((c) => click(Math.max(t, now()) + c.at, c.accent, settings.value.click, 0.4)); };
  const started = useRef(false);
  useEffect(() => () => { bus.current++; cur.current?.stop(); }, []);
  useEffect(() => { if (started.current) void play(q.seq, true); }, [q]);
  const next = () => { started.current = true; setAns(null); setQ(g.make(level)); };
  const right = ans === q.ok;
  return <div class="card stack">
    <Tally id={g.id} />
    <div class="row"><button class="btn main" onClick={() => { started.current = true; void play(q.seq, true); }}><Icon n="oir" />{started.current ? 'Oír otra vez' : 'Escuchar'}</button><b class="big">{g.ask}</b></div>
    <div class="answers" style={q.answers[0].score ? 'grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))' : ''}>{q.answers.map((a) => <button class={`btn ${ans !== null && a.id === q.ok ? 'right' : ans === a.id ? 'wrong' : ''}`} style={a.score ? 'display:block;padding:4px 8px;background:var(--paper)' : ''} onClick={() => { if (ans !== null) { if (q.hear) void play(q.hear(a.id)); return; } setAns(a.id); score(g.id, a.id === q.ok); }}>{a.score ? <><MiniScore def={a.score} scale={36} />{ans !== null && a.id === q.ok && <b class="ok sm">Correcto</b>}</> : a.label}</button>)}</div>
    {ans !== null && <div class="row" style="justify-content:space-between"><p role="status"><b class={right ? 'ok' : 'high'}>{right ? 'Bien. ' : 'No era esa. '}</b>{q.explain} <span class="dim">{q.hear ? 'Toca cualquier respuesta para compararla.' : ''}</span></p><button class="btn main" onClick={next}>Siguiente</button></div>}
  </div>;
}

/** Zona cómoda de cada instrumento para frases cortas. */
function zone(ins: Instrument): { tonic: number; lo: number; hi: number } {
  if (ins.id === 'violin' || ins.id === 'mandolina') return { tonic: 62, lo: 62, hi: 74 };
  if (ins.id === 'viola') return { tonic: 55, lo: 55, hi: 67 };
  if (ins.id === 'guitarra' || ins.id === 'tiple') return { tonic: 60, lo: 55, hi: 67 };
  if (ins.strings.length) { const s = [...ins.strings].sort((a, b) => a - b), t = s[1]; return { tonic: t, lo: t, hi: t + 12 }; }
  return { tonic: 60, lo: 60, hi: 72 };
}
function Echo({ level }: { level: number }) {
  const s = settings.value, ins = instrument(s.instrument), z = zone(ins), make = () => melody(z.tonic, level + 2, z.lo, z.hi, level > 3 ? 4 : level > 1 ? 2 : 1);
  const [notes, setNotes] = useState(make), [phase, setPhase] = useState<'listo' | 'oye' | 'toca' | 'bien'>('listo'), [at, setAt] = useState(0), [got, setGot] = useState<number[]>([]), [show, setShow] = useState(false);
  const st = useRef({ i: 0, buf: [] as number[], from: 0, last: 0 });
  const seq = (n: number[]) => n.map((m, i) => ({ midi: m, at: i * 0.7, dur: 0.66 }));
  async function play(n = notes) { setPhase('oye'); const v = await playSequence(ins.sound, seq(n), s.a4); st.current = { i: 0, buf: [], from: v.end + 0.25, last: 0 }; setAt(0); setGot([]); setTimeout(() => setPhase('toca'), (v.end - now()) * 1000); }
  useEar(phase === 'oye' || phase === 'toca', ins, (m, _r, t) => {
    const x = st.current;
    if (phase !== 'toca' || t < x.from || m === null) return;
    const free = ins.family === 'voz', tgt = notes[x.i], c = free ? mod((m - tgt) * 100 + 600, 1200) - 600 : centsTo(m, tgt);
    if (Math.abs(c) < 50) { x.buf.push(c); if (x.buf.length >= (ins.family === 'arco' || free ? 14 : 6)) { const mid = [...x.buf].sort((a, b) => a - b)[x.buf.length >> 1]; x.buf = []; x.i++; setAt(x.i); setGot((g) => [...g, Math.round(mid)]); if (x.i >= notes.length) { setPhase('bien'); if (!show) score('eco', true); } } } else x.buf = x.buf.slice(0, Math.max(0, x.buf.length - 2));
  });
  const next = () => { const n = make(); setNotes(n); setShow(false); void play(n); };
  return <div class="card stack"><Tally id="eco" />
    <div class="row" style="justify-content:center;gap:12px;padding:12px 0">{notes.map((m, i) => <div style="display:grid;justify-items:center;gap:6px;min-width:58px"><span class="strbtn" style={`cursor:default;${i < at ? 'border-color:var(--ok);background:color-mix(in srgb,var(--ok) 16%,var(--surface))' : i === at && phase === 'toca' ? 'border-color:var(--resin)' : ''}`}>{i < at || show || i === 0 ? nameOf(spell(m, 0, s.spelling), { system: s.names }) : '?'}</span><small class={got[i] === undefined ? 'dim' : Math.abs(got[i]) <= s.tolerance ? 'ok' : got[i] > 0 ? 'high' : 'low'}>{got[i] === undefined ? '' : Math.abs(got[i]) <= s.tolerance ? 'afinada' : got[i] > 0 ? `↑ ${got[i]}` : `↓ ${-got[i]}`}</small></div>)}</div>
    <p class={`say ${phase === 'bien' ? 'ok' : 'dim'}`} style="text-align:center" aria-live="polite">{phase === 'listo' ? 'Te doy la primera nota. Las demás las buscas tú.' : phase === 'oye' ? 'Escucha…' : phase === 'toca' ? 'Tu turno' : show ? 'Bien. Esta no cuenta porque viste la respuesta.' : 'La sacaste de oído'}</p>
    {show && ins.strings.length > 0 && <Fingerboard ins={ins} marks={notes.map((m) => place(ins, m)).filter((x): x is Mark => !!x)} />}
    <div class="row" style="justify-content:center">{phase === 'bien' ? <button class="btn main" onClick={next}>Siguiente frase</button> : <button class="btn main" disabled={phase === 'oye'} onClick={() => void play()}><Icon n="oir" />{phase === 'listo' ? 'Empezar' : 'Oír otra vez'}</button>}{phase !== 'bien' && phase !== 'listo' && <><button class="btn" onClick={() => { if (!show) score('eco', false); setShow(true); }}>Ver las notas</button><button class="btn" onClick={next}>Otra frase</button></>}</div></div>;
}
const place = (ins: Instrument, m: number): Mark | null => { let b: Mark | null = null; ins.strings.forEach((o, i) => { const f = m - o; if (f >= 0 && f <= 7 && (!b || f < b.fret)) b = { string: i, fret: f, kind: 'escala' }; }); return b; };

const SING = [[0, 12], [4, 7, 12], [3, 4, 5, 7], [2, 3, 4, 5, 7, 9], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]];
function Sing({ level }: { level: number }) {
  const s = settings.value, voz = instrument('voz'), make = () => ({ m: 57 + Math.floor(Math.random() * 8), n: SING[level][Math.floor(Math.random() * SING[level].length)] });
  const [q, setQ] = useState(make), [on, setOn] = useState(false), [ok, setOk] = useState(false), [held, setHeld] = useState(0);
  const st = useRef({ c: null as number | null, held: 0, last: 0, from: 0 });
  useEar(on, voz, (m, _r, t) => {
    const x = st.current;
    if (t < x.from || ok) return;
    if (m === null) { if (t - x.last > 0.25) x.c = null; return; }
    const dt = Math.min(0.05, t - x.last); x.last = t;
    x.c = mod((m - q.m - q.n) * 100 + 600, 1200) - 600;
    x.held = Math.abs(x.c) <= 35 ? x.held + dt : Math.max(0, x.held - dt);
    setHeld(x.held);
    if (x.held > 0.8) { setOk(true); score('cantar', true); }
  });
  const ref = (k = q) => { st.current = { c: null, held: 0, last: 0, from: now() + 1.4 }; setHeld(0); setOn(true); void playNote('acoustic_grand_piano', k.m, { dur: 1.1, a4: s.a4 }); };
  const next = () => { const n = make(); setQ(n); setOk(false); ref(n); };
  return <div class="card stack" style="text-align:center"><Tally id="cantar" /><p class="dim" style="margin:0 auto">Desde {nameOf(spell(q.m, 0, s.spelling), { system: s.names })}, canta hacia arriba:</p><h2 style="font-size:2.2rem">{INTERVALS[q.n]}</h2>
    <Gauge read={() => (on ? st.current.c : null)} /><div class="bar"><i style={`width:${Math.min(100, held / 0.008)}%;background:var(--ok)`} /></div>
    <p class={`say ${ok ? 'ok' : 'dim'}`}>{ok ? 'Exacto' : on ? 'Canta «la» y sostén' : ''}</p>
    <div class="row" style="justify-content:center">{ok ? <button class="btn main" onClick={next}>Siguiente</button> : <><button class="btn main" onClick={() => ref()}><Icon n="oir" />{on ? 'Oír la primera nota' : 'Empezar'}</button>{on && <button class="btn" onClick={() => { score('cantar', false); st.current.from = now() + 2.8; void playSequence('acoustic_grand_piano', [{ midi: q.m, at: 0, dur: 0.9 }, { midi: q.m + q.n, at: 0.95, dur: 1.4 }], s.a4); }}>Oír la respuesta</button>}</>}</div></div>;
}

function Dictation({ level }: { level: number }) {
  const s = settings.value, ins = instrument(s.instrument), z = zone(ins), len = [3, 4, 5, 6, 8][level], make = () => melody(z.tonic, len, z.lo, z.hi, level > 3 ? 4 : level > 0 ? 2 : 1);
  const [notes, setNotes] = useState(make), [i, setI] = useState(1), [bad, setBad] = useState<number | null>(null), [miss, setMiss] = useState(0), [board, setBoard] = useState<'mio' | 'piano'>(ins.strings.length ? 'mio' : 'piano');
  const done = i >= notes.length, play = (n = notes) => void playSequence(ins.sound, n.map((m, k) => ({ midi: m, at: k * 0.62, dur: 0.58 })), s.a4);
  const tap = (m: number) => { if (done) return; void playNote(ins.sound, m, { dur: 0.6, a4: s.a4 }); if (m === notes[i]) { setBad(null); setI(i + 1); if (i + 1 >= notes.length) score('melodia', miss <= 1); } else { setBad(m); setMiss(miss + 1); } };
  const last = notes[i - 1], km: KeyMark[] = [{ midi: last, kind: 'bien' }, ...(bad !== null ? [{ midi: bad, kind: 'mal' as const }] : [])];
  const fm = km.flatMap((k) => { const p = place(ins, k.midi); return p ? [{ ...p, kind: k.kind as Mark['kind'] }] : []; });
  const next = () => { const n = make(); setNotes(n); setI(1); setBad(null); setMiss(0); play(n); };
  const strip = useMemo(() => notes.map((m) => nameOf(spell(m, 0, s.spelling), { system: s.names })), [notes, s.names, s.spelling]);
  return <div class="card stack"><Tally id="melodia" /><div class="row" style="justify-content:space-between"><button class="btn main" onClick={() => play()}><Icon n="oir" />Escuchar</button>{ins.strings.length > 0 && <Seg label="Dónde responder" value={board} options={[['mio', ins.name], ['piano', 'Piano']]} onChange={setBoard} />}</div>
    <div class="row" style="justify-content:center;gap:8px">{strip.map((n, k) => <span class="strbtn" style={`width:52px;min-height:52px;font-size:1.05rem;cursor:default;${k < i ? 'border-color:var(--ok)' : k === i ? 'border-color:var(--resin)' : ''}`}>{k < i ? n : '?'}</span>)}</div>
    {board === 'piano' ? <Piano from={z.lo - 2} to={z.hi + 2} marks={km} onTap={tap} names /> : <Fingerboard ins={ins} marks={fm} frets={7} onTap={(st, f) => tap(ins.strings[st] + f)} />}
    <div class="row" style="justify-content:space-between"><p class={done ? 'ok' : bad !== null ? 'high' : 'dim'} role="status">{done ? (miss <= 1 ? 'Muy buen oído.' : 'Completada. Escúchala otra vez y cántala.') : bad !== null ? (bad < notes[i] ? 'La nota que buscas es más aguda.' : 'La nota que buscas es más grave.') : 'La primera nota ya está puesta.'}</p>{done && <button class="btn main" onClick={next}>Siguiente</button>}</div></div>;
}

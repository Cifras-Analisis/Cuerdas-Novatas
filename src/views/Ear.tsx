import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Fingerboard, type Mark } from '../components/Fingerboard';
import { Gauge } from '../components/Gauge';
import { useEar } from '../components/Listen';
import { MiniScore } from '../components/MiniScore';
import { Piano, type KeyMark } from '../components/Piano';
import { Head, Icon, Med, toast, useFrame } from '../components/ui';
import { click, now, playNote, playSequence } from '../core/audio';
import { GAMES, phrase, SING, type Ev, type Game, type Question } from '../core/games';
import { instrument, type Instrument } from '../core/instruments';
import { centsTo } from '../core/judge';
import { chordPresence, threshold } from '../core/mic';
import { INTERVALS, mod, nameOf, spell } from '../core/music';
import { addTime, progress, settings } from '../core/store';
import { tr } from '../i18n';

const LIVE = [
  { id: 'eco', title: tr('Eco'), icon: 'mic', text: tr('La app toca una frase corta y tú la repites con tu instrumento.'), levels: [tr('Dos notas'), tr('Tres notas'), tr('Cuatro notas'), tr('Cinco notas'), tr('Seis notas, con saltos')] },
  { id: 'cantar', title: tr('Cantar intervalos'), icon: 'mic', text: tr('Igualas una nota con tu voz, en la octava que te quede cómoda, y desde ahí cantas el intervalo.'), levels: [tr('Unísono y octava'), tr('Tercera mayor y quinta'), tr('Con cuarta y tercera menor'), tr('Con segunda y sexta mayores'), tr('Todos')] },
  { id: 'melodia', title: tr('Dictado melódico'), icon: 'leer', text: tr('Escucha una melodía y repítela en el diapasón o el teclado de la pantalla.'), levels: [tr('Tres notas'), tr('Cuatro notas'), tr('Cinco notas'), tr('Seis notas'), tr('Ocho notas, con saltos')] },
];
const levelsOf = (id: string) => (GAMES.find((g) => g.id === id) ?? LIVE.find((g) => g.id === id)!).levels;
const stat = (id: string) => progress.value.ear[id] ?? { ok: 0, total: 0, level: 0, streak: 0 };
/** Suma un resultado. Sube de nivel tras 8 aciertos seguidos. */
function score(id: string, ok: boolean): boolean {
  const s = stat(id), streak = ok ? s.streak + 1 : 0, up = streak >= 8 && s.level < levelsOf(id).length - 1;
  progress.value = { ...progress.value, ear: { ...progress.value.ear, [id]: { ok: s.ok + (ok ? 1 : 0), total: s.total + 1, level: s.level + (up ? 1 : 0), streak: up ? 0 : streak } } };
  if (up) toast(tr`Subes de nivel: ${levelsOf(id)[s.level + 1].toLowerCase()}.`);
  return up;
}
const setLevel = (id: string, level: number) => { progress.value = { ...progress.value, ear: { ...progress.value.ear, [id]: { ...stat(id), level, streak: 0 } } }; };

export function Ear() {
  const row = (g: { id: string; title: string; text: string; icon: string; levels: string[] }) => { const s = stat(g.id); return <a class="tile" href={`#/oido/${g.id}`}><Med n={g.icon} /><h3>{g.title}</h3><p>{g.text}</p>{s.total > 0 && <p class="num">{tr`Nivel ${s.level + 1} de ${g.levels.length}, ${Math.round((s.ok / s.total) * 100)} % de aciertos`}</p>}</a>; };
  return <div class="view"><Head title={tr('Oído')}>{tr('Cinco minutos al día bastan. Con ocho aciertos seguidos subes de nivel.')}</Head>
    <div class="stack lg"><section class="stack"><h2>{tr('Con tu instrumento o tu voz')}</h2><div class="grid">{LIVE.map(row)}</div></section><section class="stack"><h2>{tr('Escuchar y responder')}</h2><div class="grid">{GAMES.map(row)}</div></section></div></div>;
}

export function EarGame({ id }: { id: string }) {
  const g = GAMES.find((x) => x.id === id), live = LIVE.find((x) => x.id === id), t0 = useRef(performance.now());
  useEffect(() => () => addTime('oido', Math.min(3600, (performance.now() - t0.current) / 1000)), []);
  const info = g ?? live;
  if (!info) return <div class="view"><Head title={tr('Oído')} back="#/oido">{tr('No encontré ese ejercicio.')}</Head></div>;
  const s = stat(id);
  return <div class="view" style="max-width:860px"><Head title={info.title} back="#/oido" side={<select style="width:auto;max-width:100%" aria-label={tr('Nivel')} value={s.level} onChange={(e) => setLevel(id, Number(e.currentTarget.value))}>{info.levels.map((l, i) => <option value={i}>{i + 1}. {l}</option>)}</select>}>{info.text}</Head>
    {g ? <Choice key={s.level} g={g} level={s.level} /> : id === 'eco' ? <Echo key={s.level} level={s.level} /> : id === 'cantar' ? <Sing key={s.level} level={s.level} /> : <Dictation key={s.level} level={s.level} />}</div>;
}
const Tally = ({ id }: { id: string }) => { const s = stat(id); return <div class="row" style="justify-content:space-between"><div class="steps" style="width:190px" role="img" aria-label={tr`${s.streak} aciertos seguidos de 8`}>{Array.from({ length: 8 }, (_, i) => <i class={i < s.streak ? 'done' : ''} />)}</div><span class="sm dim num">{s.streak ? tr`${s.streak} seguidos` : ''}</span></div>; };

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
    <div class="row"><button class="btn main" onClick={() => { started.current = true; void play(q.seq, true); }}><Icon n="oir" />{started.current ? tr('Oír otra vez') : tr('Escuchar')}</button><b class="big">{g.ask}</b></div>
    <div class="answers" style={q.answers[0].score ? 'grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))' : ''}>{q.answers.map((a) => <button class={`btn ${ans !== null && a.id === q.ok ? 'right' : ans === a.id ? 'wrong' : ''}`} style={a.score ? 'display:block;padding:4px 8px;background:var(--paper)' : ''} onClick={() => { if (ans !== null) { if (q.hear) void play(q.hear(a.id)); return; } setAns(a.id); score(g.id, a.id === q.ok); }}>{a.score ? <><MiniScore def={a.score} scale={36} />{ans !== null && a.id === q.ok && <b class="ok sm">{tr('Correcto')}</b>}</> : a.label}</button>)}</div>
    {ans !== null && <div class="row" style="justify-content:space-between"><p role="status"><b class={right ? 'ok' : 'warn'}>{right ? tr('Bien. ') : tr('No era esa. ')}</b>{q.explain} <span class="dim">{q.hear ? tr('Toca cualquier respuesta para compararla.') : ''}</span></p><button class="btn main" onClick={next}>{tr('Siguiente')}</button></div>}
  </div>;
}

/** Zona cómoda de cada instrumento para frases cortas. */
function zone(ins: Instrument): { lo: number; hi: number } {
  if (ins.id === 'violin' || ins.id === 'mandolina') return { lo: 62, hi: 74 };
  if (ins.id === 'viola') return { lo: 55, hi: 67 };
  if (ins.id === 'guitarra' || ins.id === 'tiple') return { lo: 55, hi: 67 };
  if (ins.strings.length) { const s = [...ins.strings].sort((a, b) => a - b), t = s[1]; return { lo: t, hi: t + 12 }; }
  return { lo: 60, hi: 72 };
}
/** Lo que oye el micrófono ahora mismo, dicho en palabras. */
interface Heard { m: number; c: number; t: number }
function Echo({ level }: { level: number }) {
  const s = settings.value, ins = instrument(s.instrument), z = zone(ins), bottom = ins.strings.length ? Math.min(...ins.strings) : z.lo - 5;
  const make = () => phrase(level + 2, level > 1 ? Math.max(bottom, z.lo - 5) : z.lo, level > 2 ? z.hi + 2 : z.hi, level === 0 || level > 3 ? 4 : 2, level > 1);
  const [q, setQ] = useState(make), notes = q.midis;
  const [phase, setPhase] = useState<'listo' | 'oye' | 'toca' | 'bien'>('listo'), [at, setAt] = useState(0), [got, setGot] = useState<number[]>([]), [show, setShow] = useState(false), [hear, setHear] = useState<Heard | null>(null);
  const sung = ins.family === 'voz', plucked = ins.family === 'traste' || ins.family === 'teclado';
  const st = useRef({ i: 0, buf: [] as number[], from: 0, shift: 0, heard: null as Heard | null, low: [] as [number, number][], hit: 0, seen: 0, look: 0 });
  const bus = useRef(0), cur = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => { bus.current++; cur.current?.stop(); }, []);
  async function play(p = q) {
    const n = ++bus.current;
    cur.current?.stop(); setPhase('oye'); setAt(0); setGot([]);
    let t = 0;
    const v = await playSequence(ins.sound, p.midis.map((m, i) => { const e = { midi: m, at: t, dur: p.beats[i] * 0.62 }; t += p.beats[i] * 0.66; return e; }), s.a4);
    if (n !== bus.current) { v.stop(); return; }
    cur.current = v;
    st.current = { i: 0, buf: [], from: v.end + 0.15, shift: 0, heard: null, low: [], hit: 0, seen: 0, look: 0 };
    setTimeout(() => { if (n === bus.current) setPhase('toca'); }, (v.end - now()) * 1000);
  }
  const accept = (c: number) => { const x = st.current; x.buf = []; x.seen = 0; x.hit = 0; x.i++; setAt(x.i); setGot((g) => [...g, Math.round(c)]); if (x.i >= notes.length) { setPhase('bien'); if (!show) score('eco', true); } };
  useEar(phase === 'oye' || phase === 'toca', ins, (m, rms, t, low) => {
    const x = st.current;
    if (phase !== 'toca' || t < x.from || x.i >= notes.length) return;
    while (x.low.length && x.low[0][0] < t - 0.25) x.low.shift();
    if (rms > threshold() && rms > 1.35 * Math.min(rms, ...x.low.map((l) => l[1]))) x.hit = t;
    x.low.push([t, rms]);
    // la voz canta en su propia octava, que fija la primera nota; las demás se piden exactas
    if (m !== null && sung && x.i === 0) x.shift = 12 * Math.round((m - notes[0]) / 12);
    const tgt = notes[x.i] + x.shift, c = m === null ? null : centsTo(m, tgt, low);
    // si el detector duda entre esta nota y su octava grave, ese instante no cuenta para darla por buena
    if (c !== null && low && Math.abs(c) < 50) return;
    if (c !== null) x.heard = { m: m!, c, t };
    if (c !== null && Math.abs(c) < 50) { x.buf.push(c); if (x.buf.length >= (plucked ? 5 : 12)) accept([...x.buf].sort((a, b) => a - b)[x.buf.length >> 1]); return; }
    if (c !== null) x.buf = x.buf.slice(0, Math.max(0, x.buf.length - 2));
    // con otras cuerdas sonando no hay una altura única: se busca la nota pedida en el espectro después de un ataque nuevo
    if (plucked && x.hit && t - x.hit > 0.09 && t - x.hit < 0.8 && t - x.look > 0.05) {
      x.look = t;
      // los armónicos de la octava grave también caen sobre la nota: si esa octava está sonando, no vale
      const [on, under] = chordPresence([tgt, tgt - 12], s.a4);
      x.seen = on >= 0.6 && under < 0.5 ? x.seen + 1 : 0;
      if (x.seen >= 3) accept(0);
    }
  }, 0.6);
  useFrame(() => { const h = st.current.heard, v = h && now() - h.t < 0.4 ? h : null; if ((v && Math.round(v.m)) !== (hear && Math.round(hear.m)) || (v && Math.abs(v.c) < 50) !== (hear && Math.abs(hear.c) < 50)) setHear(v); }, phase === 'toca');
  const name = (m: number) => nameOf(spell(m, q.fifths, s.spelling), { system: s.names });
  const next = () => { const n = make(); setQ(n); setShow(false); void play(n); };
  const says = !hear ? tr('Tu turno. Te escucho…') : Math.abs(hear.c) < 50 ? tr`Oigo ${name(Math.round(hear.m))}: sostenla un poco` : Math.abs(Math.abs(hear.c) - 1200) < 60 ? tr`Oigo ${name(Math.round(hear.m))}, pero una octava más ${hear.c > 0 ? tr('aguda') : tr('grave')}` : tr`Oigo ${name(Math.round(hear.m))}. Busca más ${hear.c > 0 ? tr('grave') : tr('agudo')}`;
  return <div class="card stack"><Tally id="eco" />
    <div class="row" style="justify-content:center;gap:12px;padding:12px 0">{notes.map((m, i) => <div style="display:grid;justify-items:center;gap:6px;min-width:58px"><span class="strbtn" style={`cursor:default;${i < at ? 'border-color:var(--ok);background:color-mix(in srgb,var(--ok) 16%,var(--surface))' : i === at && phase === 'toca' ? 'border-color:var(--resin)' : ''}`}>{i < at || show || i === 0 ? name(m) : '?'}</span><small class={got[i] === undefined ? 'dim' : Math.abs(got[i]) <= s.tolerance ? 'ok' : got[i] > 0 ? 'high' : 'low'}>{got[i] === undefined ? '' : Math.abs(got[i]) <= s.tolerance ? tr('afinada') : got[i] > 0 ? `↑ ${got[i]}` : `↓ ${-got[i]}`}</small></div>)}</div>
    <p class={`say ${phase === 'bien' || (phase === 'toca' && hear && Math.abs(hear.c) < 50) ? 'ok' : 'dim'}`} style="text-align:center" aria-live="polite">{phase === 'listo' ? tr('Te doy la primera nota. Las demás las buscas tú.') : phase === 'oye' ? tr('Escucha…') : phase === 'toca' ? says : show ? tr('Bien. Esta no cuenta porque viste la respuesta.') : tr('La sacaste de oído')}</p>
    {show && ins.strings.length > 0 && <Fingerboard ins={ins} fifths={q.fifths} marks={notes.map((m) => place(ins, m)).filter((x): x is Mark => !!x)} />}
    <div class="row" style="justify-content:center">{phase === 'bien' ? <button class="btn main" onClick={next}>{tr('Siguiente frase')}</button> : <button class="btn main" disabled={phase === 'oye'} onClick={() => void play()}><Icon n="oir" />{phase === 'listo' ? tr('Empezar') : tr('Oír otra vez')}</button>}{phase !== 'bien' && phase !== 'listo' && <><button class="btn" onClick={() => { if (!show) score('eco', false); setShow(true); }}>{tr('Ver las notas')}</button><button class="btn" onClick={next}>{tr('Otra frase')}</button></>}</div></div>;
}
const place = (ins: Instrument, m: number): Mark | null => { let b: Mark | null = null; ins.strings.forEach((o, i) => { const f = m - o; if (f >= 0 && f <= 7 && (!b || f < b.fret)) b = { string: i, fret: f, kind: 'escala' }; }); return b; };

function Sing({ level }: { level: number }) {
  const s = settings.value, voz = instrument('voz'), own = s.voices[0], prev = useRef('');
  const make = (): { m: number; n: number } => {
    for (let k = 0; ; k++) {
      const n = SING[level][Math.floor(Math.random() * SING[level].length)];
      // si la app ya conoce la voz, da una nota desde la que el intervalo le quede cómodo
      const lo = own && own.hi - own.lo >= n + 3 ? own.lo : 57, hi = own && own.hi - own.lo >= n + 3 ? own.hi - n : 64;
      const q = { m: lo + Math.floor(Math.random() * (hi - lo + 1)), n }, id = `${q.m}/${n}`;
      if (id !== prev.current || k > 20) { prev.current = id; return q; }
    }
  };
  const [q, setQ] = useState(make), [on, setOn] = useState(false), [ok, setOk] = useState(false), [held, setHeld] = useState(0), [step, setStep] = useState(0), [say, setSay] = useState('');
  // paso 0: igualar la nota que suena, en la octava de cada voz; paso 1: cantar el intervalo exacto desde ahí
  const st = useRef({ c: null as number | null, held: 0, last: 0, from: 0, step: 0, base: 0 }), first = q.n === 0;
  useEar(on, voz, (m, _r, t, low) => {
    const x = st.current;
    if (t < x.from || ok) return;
    if (m === null) { if (t - x.last > 0.25) { x.c = null; setSay(''); } return; }
    const dt = Math.min(0.05, t - x.last); x.last = t;
    if (x.step === 0) x.c = mod((m - q.m) * 100 + 600, 1200) - 600;
    else {
      x.c = centsTo(m, x.base + q.n, low);
      const from = (m - x.base) * 100;
      setSay(Math.abs(x.c) <= 35 ? '' : Math.abs(from) < 45 ? tr('Esa es la primera nota. Falta subir') : Math.abs(mod(x.c + 600, 1200) - 600) < 45 ? tr`Es la nota, pero una octava más ${x.c > 0 ? tr('arriba') : tr('abajo')}` : x.c > 0 ? tr('Baja un poco') : tr('Sube más'));
    }
    if (low && x.step && Math.abs((m - x.base - q.n) * 100) < 50) return;
    x.held = Math.abs(x.c) <= 35 ? x.held + dt : Math.max(0, x.held - dt);
    const need = x.step === 0 && !first ? 0.45 : 0.8;
    setHeld(Math.min(1, x.held / need));
    if (x.held < need) return;
    if (x.step === 0 && !first) { x.base = q.m + 12 * Math.round((m - q.m) / 12); x.step = 1; x.held = 0; setStep(1); setHeld(0); } else { setOk(true); score('cantar', true); }
  });
  const ref = (k = q) => { st.current = { c: null, held: 0, last: 0, from: now() + 1.25, step: 0, base: 0 }; setStep(0); setHeld(0); setSay(''); setOn(true); void playNote('acoustic_grand_piano', k.m, { dur: 1.1, a4: s.a4 }); };
  const next = () => { const n = make(); setQ(n); setOk(false); ref(n); };
  const answer = () => { const x = st.current, b = x.step ? x.base : q.m; score('cantar', false); x.from = now() + 2.6; void playSequence('acoustic_grand_piano', [{ midi: b, at: 0, dur: 0.9 }, { midi: b + q.n, at: 0.95, dur: 1.4 }], s.a4); };
  const mark = (i: number, t: string) => <span class={ok || step > i ? 'ok' : on && step === i ? '' : 'dim'} style={on && step === i && !ok ? 'font-weight:700' : ''}>{ok || step > i ? '✓ ' : `${i + 1}. `}{t}</span>;
  return <div class="card stack" style="text-align:center"><Tally id="cantar" /><p class="dim" style="margin:0 auto">{first ? tr`Iguala la nota que suena, ${nameOf(spell(q.m, 0, s.spelling), { system: s.names })}:` : tr`Desde ${nameOf(spell(q.m, 0, s.spelling), { system: s.names })}, canta hacia arriba:`}</p><h2 style="font-size:2.2rem">{INTERVALS[q.n]}</h2>
    {!first && <div class="row" style="justify-content:center;gap:18px">{mark(0, tr('La nota que suena'))}{mark(1, INTERVALS[q.n])}</div>}
    <Gauge read={() => (on ? st.current.c : null)} /><div class="bar"><i style={`width:${held * 100}%;background:var(--ok)`} /></div>
    <p class={`say ${ok ? 'ok' : 'dim'}`} aria-live="polite">{ok ? tr('Exacto') : on ? say || (step ? tr`Ahora ${INTERVALS[q.n].toLowerCase()} más arriba` : tr('Canta la misma nota con «la» y sostén')) : first ? '' : tr('Primero cantas la nota que suena y luego subes.')}</p>
    <div class="row" style="justify-content:center">{ok ? <button class="btn main" onClick={next}>{tr('Siguiente')}</button> : <><button class="btn main" onClick={() => ref()}><Icon n="oir" />{on ? tr('Oír la primera nota') : tr('Empezar')}</button>{on && <button class="btn" onClick={answer}>{tr('Oír la respuesta')}</button>}{on && <button class="btn" onClick={next}>{tr('Otra')}</button>}</>}</div></div>;
}

function Dictation({ level }: { level: number }) {
  const s = settings.value, ins = instrument(s.instrument), z = zone(ins), len = [3, 4, 5, 6, 8][level], make = () => phrase(len, z.lo, z.hi, [2, 2, 3, 3, 5][level], true);
  const [q, setQ] = useState(make), notes = q.midis, [i, setI] = useState(1), [bad, setBad] = useState<number | null>(null), [miss, setMiss] = useState(0), board = ins.strings.length ? 'mio' : 'piano';
  const done = i >= notes.length, play = (p = q) => { let at = 0; void playSequence(ins.sound, p.midis.map((m, k) => { const d = 0.36 + p.beats[k] * 0.3, e = { midi: m, at, dur: d * 0.94 }; at += d; return e; }), s.a4); };
  const tap = (m: number) => { if (done) return; void playNote(ins.sound, m, { dur: 0.6, a4: s.a4 }); if (m === notes[i]) { setBad(null); setI(i + 1); if (i + 1 >= notes.length) score('melodia', miss <= 1); } else { setBad(m); setMiss(miss + 1); } };
  const last = notes[i - 1], km: KeyMark[] = [{ midi: last, kind: 'bien' }, ...(bad !== null ? [{ midi: bad, kind: 'mal' as const }] : [])];
  const fm = km.flatMap((k) => { const p = place(ins, k.midi); return p ? [{ ...p, kind: k.kind as Mark['kind'] }] : []; });
  const next = () => { const n = make(); setQ(n); setI(1); setBad(null); setMiss(0); play(n); };
  const strip = useMemo(() => notes.map((m) => nameOf(spell(m, q.fifths, s.spelling), { system: s.names })), [q, s.names, s.spelling]);
  return <div class="card stack"><Tally id="melodia" /><div class="row" style="justify-content:space-between"><button class="btn main" onClick={() => play()}><Icon n="oir" />{tr('Escuchar')}</button></div>
    <div class="row" style="justify-content:center;gap:8px">{strip.map((n, k) => <span class="strbtn" style={`width:52px;min-height:52px;font-size:1.05rem;cursor:default;${k < i ? 'border-color:var(--ok)' : k === i ? 'border-color:var(--resin)' : ''}`}>{k < i ? n : '?'}</span>)}</div>
    {board === 'piano' ? <Piano from={z.lo - 2} to={z.hi + 2} marks={km} onTap={tap} names /> : <Fingerboard ins={ins} marks={fm} frets={7} onTap={(st, f) => tap(ins.strings[st] + f)} />}
    <div class="row" style="justify-content:space-between"><p class={done ? 'ok' : bad !== null ? 'warn' : 'dim'} role="status">{done ? (miss <= 1 ? tr('Muy buen oído.') : tr('Completada. Escúchala otra vez y cántala.')) : bad !== null ? (bad < notes[i] ? tr('La nota que buscas es más aguda.') : tr('La nota que buscas es más grave.')) : tr('La primera nota ya está puesta.')}</p>{done && <button class="btn main" onClick={next}>{tr('Siguiente')}</button>}</div></div>;
}

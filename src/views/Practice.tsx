import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Fingerboard, FingerLegend, FINGER_NAMES, type Mark } from '../components/Fingerboard';
import { Piano, type KeyMark } from '../components/Piano';
import { Parts } from '../components/Parts';
import { PitchLane } from '../components/PitchLane';
import { ScoreView, type ScoreHandle } from '../components/ScoreView';
import { BackIcon, Field, Icon, Modal, Seg, Switch, toast, useAsync, useFrame } from '../components/ui';
import { ALL } from '../content/lessons';
import { goBack, origin } from '../core/nav';
import { advance, rich } from './Lesson';
import { adapt, bestShift } from '../core/adapt';
import { now, playNote } from '../core/audio';
import { Coach } from '../core/practice';
import { songXml } from '../core/dsl';
import { fingerScore, options, type Finger } from '../core/fingering';
import { instrument } from '../core/instruments';
import { median, summary, type NoteResult } from '../core/judge';
import { accWord, keyName, nameOf, spell } from '../core/music';
import { keepAwake } from '../core/platform';
import { Player, timeline, type State } from '../core/player';
import { openMxl } from '../core/files';
import { chordText, onlyPart, readScore, tidy, type NoteEv, type Score } from '../core/score';
import { PARTS, partsOf, rangeOf, suggest } from '../core/sections';
import { addTake, addTime, cutsBySong, getPiece, savePiece, set, settings, type Piece } from '../core/store';
import { SCORES, SONGS } from '../content/songs';
import { exercise, fitting } from './exercise';

interface Loaded { score: Score; piece?: Piece }
interface Lap { n: number; score: number | null }

async function load(ref: string): Promise<Loaded> {
  const [kind, id] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
  if (kind === 'pieza') {
    const piece = await getPiece(id);
    if (!piece) throw new Error('Esa partitura ya no está en la biblioteca.');
    return { score: readScore(piece.xml), piece };
  }
  if (kind === 'obra') {
    const r = await fetch(`partituras/${id}.mxl`);
    if (!r.ok || !SCORES.some((x) => x.id === id)) throw new Error('No encontré esa partitura.');
    return { score: openMxl(new Uint8Array(await r.arrayBuffer())) };
  }
  const def = kind === 'ejercicio' ? exercise.value : SONGS.find((s) => s.id === id);
  if (!def) throw new Error('No encontré esa canción.');
  const score = readScore(songXml(def));
  tidy(score.doc);
  return { score };
}

export function Practice({ id }: { id: string }) {
  const data = useAsync(() => load(id), [id]);
  if (!data) return <div class="view"><p class="dim">Abriendo…</p></div>;
  return <Studio {...data} id={id} />;
}

const LEVELS = [0, 0.35, 0.8];

function Studio({ score: original, piece, id }: Loaded & { id: string }) {
  const s = settings.value, ins = instrument(s.instrument);
  const [part, setPart] = useState(0);
  const [octave, setOctave] = useState<number | null>(piece?.octave ?? null);
  const [speed, setSpeed] = useState(1), [guide, setGuide] = useState(1), [metro, setMetro] = useState(true), [mic, setMic] = useState(false), [waitMode, setWaitMode] = useState(false), [countIn, setCountIn] = useState(true);
  const [range, setRange] = useState<[number, number] | null>(null), [again, setAgain] = useState(false), [parts, setParts] = useState(false), [join, setJoin] = useState(false), [lap, setLap] = useState<Lap | null>(null);
  const [state, setState] = useState<State>('quieto'), [panel, setPanel] = useState(false), [report, setReport] = useState<NoteResult[] | null>(null);
  const [note, setNote] = useState<NoteEv | null>(null), [fixed, setFixed] = useState<Record<string, Finger>>(piece?.fingers ?? {});
  const [cur, setCur] = useState<{ ids: string[]; next: string[] }>({ ids: [], next: [] });
  const [live, setLive] = useState<{ midi: number; cents: number | null } | null>(null);
  const view = useRef<ScoreHandle>(null), scroller = useRef<HTMLDivElement>(null);

  const single = useMemo(() => (original.parts.length > 1 ? readScore(onlyPart(original, part)) : original), [original, part]);
  const shift = useMemo(() => octave ?? bestShift(single, ins), [single, ins.id, octave]);
  const score = useMemo(() => adapt(single, ins, shift), [single, ins.id, shift]);
  const line = useMemo(() => timeline(score, score === single ? shift : 0), [score]);
  const mine = useMemo(() => (ins.family === 'teclado' ? line.plays : line.plays.filter((p) => p.note.staff === 1)), [line, ins.family]);
  const fingers = useMemo(() => fingerScore(ins, score.notes.filter((n) => ins.family === 'teclado' || n.staff === 1).map((n) => ({ id: n.id, midi: n.midi + (score === single ? shift : 0), sp: n.written, on: n.on, staff: n.staff })), fixed), [score, ins, fixed]);
  const last = score.measures.length - 1, cuts = (cutsBySong.value[id] ?? []).filter((c) => c <= last);
  const loop = useMemo(() => (range ? rangeOf(line, range[0], Math.min(range[1], last)) : null), [line, range]);
  const fifths = score.measures[0]?.fifths ?? 0, chords = useMemo(() => chordText(single), [single]);

  // abierta desde una lección, Herramientas o el Diario: al terminar se sigue allí
  const [from] = useState(() => origin('tocar')), [ended, setEnded] = useState(false);
  const lesson = from.page === 'leccion' ? ALL.find((x) => x.lesson.id === from.h.slice(8))?.lesson : undefined;
  const leave = () => { stop(); if (lesson) advance(lesson.id); goBack('tocar'); };
  const exit = { text: lesson ? 'Seguir con la lección' : from.h === 'tocar' ? 'Elegir otra canción' : `Volver a ${from.name}`, main: !!lesson, run: leave };

  const player = useMemo(() => new Player(line, { tempo: score.tempo, speed: 1, sound: ins.sound, a4: s.a4, melody: 0.8, metronome: 0.5, countIn: true, loop: null }), [line, ins.sound]);
  const coach = useRef<Coach | null>(null), lately = useRef<number[]>([]), toneRef = useRef('');
  const trace = useRef<{ q: number; m: number }[]>([]), results = useRef(new Map<string, NoteResult>());
  const started = useRef(0);

  Object.assign(player.o, { speed, a4: s.a4, melody: LEVELS[guide] * (mic && s.ignore ? 0.7 : 1), metronome: metro ? 0.55 : 0, countIn, hears: mic && s.ignore, loop, repeat: again });
  useEffect(() => { player.onState = setState; player.onEnd = finish; player.onLoop = () => { const c = coach.current; c?.flush(); setLap({ n: player.pass, score: c?.all.length ? summary(c.all).score : null }); view.current?.clear(); c?.arm(...player.bounds); results.current.clear(); }; });
  useEffect(() => () => { player.dispose(); coach.current?.stop(); void keepAwake(false); flushTime(); }, [player]);
  const flushTime = () => { if (started.current) { addTime('tocar', now() - started.current); started.current = 0; } };

  function finish() {
    flushTime(); void keepAwake(false);
    const c = coach.current;
    if (!c) { if (lesson) setEnded(true); return; }
    c.flush(); c.stop(); coach.current = null; setLive(null);
    if (c.all.length) {
      const r = summary(c.all);
      addTake({ at: Date.now(), song: location.hash, title: score.title, instrument: ins.id, score: r.score, tendency: r.tendency, speed, notes: c.all.map((n) => ({ midi: n.midi, cents: n.cents, verdict: n.verdict })) });
      setReport(c.all);
    }
  }
  async function start(from?: number) {
    setLap(null);
    try {
      view.current?.clear(); results.current.clear(); trace.current = [];
      const [a, b] = player.bounds;
      const at = from ?? (player.pos() >= b - 0.01 || player.pos() < a ? a : player.pos());
      if (mic) {
        const c = new Coach(player, ins, mine);
        c.onResult = (p, r) => view.current?.mark(p.ids, r.verdict, r.cents);
        c.onDone = () => { player.pause(); finish(); };
        await c.start();
        coach.current?.stop(); coach.current = c;
        results.current = c.results;
        if (waitMode) { c.armWait(at, b); trace.current = c.trace; started.current = now(); void keepAwake(true); return; }
        await player.play(at);
        c.arm(at, b); trace.current = c.trace;
      } else await player.play(at);
      started.current = now();
      void keepAwake(true);
    } catch (e) { toast((e as Error).message); coach.current?.stop(); coach.current = null; }
  }
  function stop() { player.pause(); coach.current?.endWait(); coach.current?.stop(); coach.current = null; setLive(null); flushTime(); void keepAwake(false); }
  function restart() { stop(); view.current?.clear(); results.current.clear(); trace.current = []; player.seek(player.bounds[0]); view.current?.cursor(player.bounds[0]); }

  const lastKey = useRef(''), lastLive = useRef(0);
  useFrame(() => {
    const q = player.pos(), c = coach.current;
    if (state !== 'quieto' && c) trace.current = c.trace;
    view.current?.cursor(Math.max(player.bounds[0], q));
    const on = mine.filter((p) => p.on <= q + 0.02 && p.on + p.dur > q + 0.02), nextOn = mine.find((p) => p.on > q + 0.02);
    const nx = nextOn ? mine.filter((p) => p.on === nextOn.on) : [];
    const k = `${on.map((p) => p.id)}|${nx.map((p) => p.id)}`;
    if (k !== lastKey.current) { lastKey.current = k; setCur({ ids: on.map((p) => p.id), next: nx.map((p) => p.id) }); }
    if (performance.now() - lastLive.current > 70) { lastLive.current = performance.now(); const v = c?.live; lately.current = v && v.cents !== null ? [...lately.current, v.cents].slice(-3) : []; setLive(v ? { midi: v.midi, cents: v.cents } : null); }
  });

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,.modal')) return;
      if (e.code === 'Space') { e.preventDefault(); state === 'quieto' ? void start() : stop(); }
      if (e.key === 'Home') restart();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });

  const saveCuts = (c: number[]) => { cutsBySong.value = { ...cutsBySong.value, [id]: c }; };
  /** Elige el tramo que se practica. `null` es toda la canción. */
  function choose(r: [number, number] | null, repeat = again) {
    stop(); setRange(r); setAgain(repeat); setLap(null);
    const q = r ? rangeOf(line, r[0], r[1])[0] : 0;
    player.seek(q); view.current?.cursor(q);
  }
  function openParts() {
    if (!cutsBySong.value[id] && last > 2) saveCuts(suggest(score));
    setParts(true);
  }
  /** Mueve el comienzo de una parte sin pasar por encima de sus vecinas. */
  function moveCut(i: number, bar: number) {
    const c = [...cuts], b = Math.max(c[i - 1] + 1, Math.min((c[i + 1] ?? last + 1) - 1, bar));
    if (b === c[i]) return;
    const k = partsOf(c, last + 1).findIndex((p) => range && p[0] === range[0] && p[1] === range[1]);
    c[i] = b; saveCuts(c);
    if (k >= 0) choose(partsOf(c, last + 1)[k]);
  }
  function tapNote(n: NoteEv) {
    if (state !== 'quieto' && state !== 'espera') return;
    setNote(n);
    const p = line.plays.find((x) => x.id === n.id);
    if (p) void playNote(ins.sound, p.midi, { dur: 1, a4: s.a4 });
  }

  const byId = useMemo(() => new Map(line.plays.map((p) => [p.id, p])), [line]);
  const marks: Mark[] = [], keys: KeyMark[] = [];
  for (const [ids, kind] of [[cur.next, 'sigue'], [cur.ids, 'ahora']] as const) for (const i of ids) {
    const p = byId.get(i), f = fingers.get(i);
    if (!p) continue;
    const label = nameOf(p.note.written, { system: s.names, acc: s.acc, fifths });
    if (f && f.string >= 0) marks.push({ string: f.string, fret: f.fret, finger: f.finger, kind, label });
    keys.push({ midi: p.midi, finger: f?.finger, kind, label });
  }
  const main = cur.ids.length ? byId.get(cur.ids[cur.ids.length - 1]) : undefined, mf = main && fingers.get(main.id);
  const frets = Math.max(ins.family === 'arco' ? 7 : 5, ...[...fingers.values()].map((f) => f.fret + 1));
  const lo = Math.min(...mine.map((p) => p.midi)), hi = Math.max(...mine.map((p) => p.midi));
  // con las tres últimas lecturas, y con algo de holgura para dejar de estar afinado: así la tarjeta no parpadea en el borde
  const off = live && live.cents !== null && lately.current.length ? median(lately.current) : null;
  const tone = off === null ? '' : Math.abs(off) <= s.tolerance + (toneRef.current === 'bien' ? 4 : 0) ? 'bien' : off > 0 ? 'alto' : 'bajo';
  toneRef.current = tone;
  const how = off === null ? '' : Math.abs(off) > 100 ? `${off > 0 ? '↑' : '↓'} Suena ${nameOf(spell(Math.round(live!.midi), fifths, s.spelling), { system: s.names })}` : tone === 'bien' ? 'Afinado' : `${off > 0 ? '↑ Alto' : '↓ Bajo'} ${Math.round(Math.abs(off))}`;
  const say = tone ? { c: Math.abs(off!) > 100 ? 'miss' : tone === 'bien' ? 'ok' : tone === 'alto' ? 'high' : 'low', t: how + (tone !== 'bien' && Math.abs(off!) <= 100 ? ' cents' : '') } : null;
  const liveMark = off !== null && Math.abs(off) < 150 && mf && mf.string >= 0 && ins.family === 'arco' && main ? { string: mf.string, fret: mf.fret + off / 100, state: tone as 'bien' | 'alto' | 'bajo' } : null;
  const running = state !== 'quieto';
  const saveFinger = (n: NoteEv, f: Finger) => { const x = { ...fixed, [n.id]: f }; setFixed(x); if (piece) void savePiece({ ...piece, fingers: x }); };

  return <div class={`practice ${mic ? 'hears' : ''}`}>
    <div class="phead"><header class="ptop">
      <BackIcon to="tocar" />
      <div class="grow" style="min-width:0"><h2>{score.title}</h2><p class="sm dim hide-sm">{[score.composer, keyName(fifths, s.names, score.measures[0]?.mode), `${score.measures[0]?.beats}/${score.measures[0]?.beatType}`, `${Math.round(score.tempo * speed)} negras por minuto`].filter(Boolean).join(', ')}</p></div>
      {piece && <a class="btn small" href={`#/editar/${piece.id}`}><Icon n="editar" /><span class="hide-sm">Corregir</span></a>}
      <button class="btn small" onClick={() => setPanel(true)}><Icon n="ajustes" /><span class="hide-sm">Opciones</span></button>
    </header>
    {lesson && <div class="ctx"><span class="one">Lección: <b>{rich(lesson.title)}</b></span><button class="btn main small" onClick={leave}>Seguir con la lección<Icon n="sigue" /></button></div>}
    {parts && <Parts cuts={cuts} labels={score.measures.map((m) => m.label)} range={range} again={again} join={join} lap={running ? lap : null} onRange={(r) => choose(r, r ? true : again)} onAgain={(v) => { setAgain(v); }} onJoin={setJoin} onSplit={(k) => { saveCuts(suggest(score, k)); choose(null); }} onClose={() => { setParts(false); choose(null, false); }} />}</div>
    <div class="pscore" ref={scroller}><ScoreView ref={view} score={score} line={line} ins={ins} fingers={fingers} names={s.labels} scale={s.scoreScale} range={range} cuts={cuts} onRange={parts ? (r) => choose(r, true) : undefined} onCut={parts ? moveCut : undefined} onPart={(i) => choose(partsOf(cuts, last + 1)[i], true)} selected={note?.id} onNote={tapNote} scroller={scroller} /></div>
    <div class="plower">
      <div class="lane"><PitchLane plays={mine} pos={() => player.pos()} trace={trace} results={results} fifths={fifths} quarterSeconds={() => 60 / (score.tempo * speed)} />
        {mic ? <div class={`live ${say?.c ?? 'dim'}`} aria-live="off">{say?.t ?? (running ? 'Te escucho…' : 'Pulsa tocar y sigue la partitura')}</div> : <div class="live dim" style="font-weight:500">Activa el micrófono para ver tu afinación</div>}</div>
      <div class={`board ${tone}`}>
        <div class="now">{main ? <><b class="big">{nameOf(main.note.written, { system: s.names, acc: s.acc, fifths })}</b>{mf && mf.string >= 0 && <><span class={`dot f${mf.finger}`}>{mf.finger}</span><span class="where">{mf.finger ? <>dedo {mf.finger}<span class="hide-sm"> ({FINGER_NAMES[mf.finger]}), {ins.family === 'arco' ? 'semitono' : 'traste'} {mf.fret}</span></> : 'al aire'}, cuerda {nameOf(spell(ins.strings[mf.string]), { system: s.names })}{ins.family === 'arco' && mf.pos > 1 ? `, ${mf.pos}.ª posición` : ''}</span></>}{mf?.hand && <span>dedo {mf.finger}, mano {mf.hand === 'der' ? 'derecha' : 'izquierda'}</span>}</> : <span class="dim">Silencio</span>}{tone && <b class="tone num" aria-live="off">{how}</b>}</div>
        {ins.strings.length ? <Fingerboard ins={ins} marks={marks} frets={Math.min(frets, ins.frets)} fifths={fifths} live={liveMark} /> : <Piano from={Math.min(lo, 60) - 1} to={Math.max(hi, 72) + 1} marks={keys} fifths={fifths} height={110} />}
        <div class="hide-sm"><FingerLegend ins={ins} /></div>
      </div>
    </div>
    <footer class="ptransport">
      <button class="btn icon" onClick={restart} aria-label="Volver al comienzo"><Icon n="atras" /></button>
      <button class="btn main" style="min-width:118px" onClick={() => (running ? stop() : void start())}><Icon n={running ? 'pausa' : 'play'} />{running ? 'Pausar' : 'Tocar'}</button>
      <button class={`btn ${mic ? 'on' : ''}`} aria-pressed={mic} onClick={() => { if (running) stop(); setMic(!mic); }}><Icon n="mic" /><span>Escucharme</span></button>
      <label class="speed" title="Velocidad"><input type="range" min="30" max="130" step="5" value={speed * 100} aria-label="Velocidad" onInput={(e) => { const v = Number(e.currentTarget.value) / 100; if (running) stop(); setSpeed(v); }} /><output>{Math.round(speed * 100)} %</output></label>
      <button class={`btn icon ${metro ? 'on' : ''}`} aria-pressed={metro} aria-label="Metrónomo" title="Metrónomo" onClick={() => setMetro(!metro)}><Icon n="metronomo" /></button>
      <button class={`btn icon ${guide ? 'on' : ''}`} aria-pressed={guide > 0} aria-label="La app toca la melodía" title="La app toca la melodía" onClick={() => setGuide(guide ? 0 : 1)}><Icon n="oir" /></button>
      <button class={`btn icon ${parts || range ? 'on' : ''}`} aria-pressed={parts} aria-label="Practicar por partes" title="Practicar por partes: inicio, final y repetición" onClick={() => (parts ? setParts(false) : openParts())}><Icon n="bucle" /></button>
    </footer>

    {panel && <Modal title="Opciones de práctica" onClose={() => setPanel(false)}>
      {chords && <div class="field"><span>¿Vas a cantarla?</span><div><button class="btn" onClick={() => { stop(); const m = single.notes.filter((n) => n.staff === 1).map((n) => n.midi); fitting.value = { title: original.title, text: chords, span: { lo: Math.min(...m), hi: Math.max(...m) } }; location.hash = '#/herramientas/tono'; }}><Icon n="mic" />Buscar el tono para mi voz</button></div><small>Usa los acordes y el alcance de esta partitura.</small></div>}
      {original.parts.length > 1 && <Field label="Parte que vas a tocar"><select value={part} onChange={(e) => { stop(); setPart(Number(e.currentTarget.value)); }}>{original.parts.map((p, i) => <option value={i}>{p.name}</option>)}</select></Field>}
      <Field label="Octava" hint={`${mine.filter((p) => p.midi < ins.range[0] || p.midi > ins.range[1]).length} notas quedan fuera del alcance de ${ins.name.toLowerCase()}.`}><select value={shift} onChange={(e) => { stop(); const v = Number(e.currentTarget.value); setOctave(v); if (piece) void savePiece({ ...piece, octave: v }); }}>{[-24, -12, 0, 12, 24].map((d) => <option value={d}>{d === 0 ? 'Como está escrita' : `${Math.abs(d / 12)} octava${Math.abs(d) > 12 ? 's' : ''} ${d > 0 ? 'arriba' : 'abajo'}`}</option>)}</select></Field>
      <Field label="Volumen de la guía"><Seg label="Volumen de la guía" value={guide} options={[[0, 'Sin guía'], [1, 'Suave'], [2, 'Fuerte']]} onChange={setGuide} /></Field>
      <Switch on={waitMode} onChange={(v) => { stop(); setWaitMode(v); if (v) setMic(true); }}>Esperarme en cada nota <span class="sm dim">(la canción avanza cuando aciertas)</span></Switch>
      <Switch on={countIn} onChange={setCountIn}>Contar un compás antes de empezar</Switch>
      <Field label={`Margen para contar como afinado: ${s.tolerance} cents`}><input type="range" min="5" max="40" step="1" value={s.tolerance} onInput={(e) => set({ tolerance: Number(e.currentTarget.value) })} /></Field>
      <Switch on={s.labels} onChange={(v) => set({ labels: v })}>Mostrar el nombre de las notas</Switch>
      <Field label="Sostenidos y bemoles en los nombres"><Seg label="Alteraciones" value={s.acc} options={[['siempre', 'Marcar siempre'], ['fuera', 'Solo fuera de la tonalidad'], ['nunca', 'No marcar']]} onChange={(acc) => set({ acc })} /></Field>
      <Field label="Nombre de las notas"><Seg label="Nombres" value={s.names} options={[['letras', 'C D E'], ['solfeo', 'Do Re Mi']]} onChange={(names) => set({ names })} /></Field>
      <Field label="Dentro del punto del diapasón"><Seg label="Dentro del punto" value={s.dot} options={[['dedo', 'Dedo'], ['nota', 'Nombre de la nota']]} onChange={(dot) => set({ dot })} /></Field>
      <Field label="Número bajo las notas de la partitura"><Seg label="Número bajo las notas" value={s.under} options={[['dedo', 'Dedo'], ['traste', 'Traste']]} onChange={(under) => set({ under })} /></Field>
      <Field label="Tamaño de la partitura"><input type="range" min="28" max="80" value={s.scoreScale} onChange={(e) => set({ scoreScale: Number(e.currentTarget.value) })} /></Field>
    </Modal>}

    {note && (() => {
      const p = byId.get(note.id), f = fingers.get(note.id), m = p?.midi ?? note.midi;
      const alts = options(ins, m, note.written).filter((o) => ins.family !== 'traste' || o.finger === Math.min(4, Math.max(1, o.fret - Math.max(1, o.fret - 3) + 1)) || o.fret === 0 || o.string === f?.string).slice(0, 12);
      return <Modal title={`${nameOf(note.written, { system: s.names, octave: true })}, ${accWord(note.written.alter)}`} onClose={() => setNote(null)}>
        <p>{Math.round(note.dur * 100) / 100} {note.dur === 1 ? 'tiempo' : 'tiempos'} de negra, compás {score.measures[note.measure]?.label}. {f && f.string >= 0 ? `Cuerda ${nameOf(spell(ins.strings[f.string]), { system: s.names })}, ${f.finger ? `dedo ${f.finger}, ${ins.family === 'arco' ? 'semitono' : 'traste'} ${f.fret}` : 'al aire'}.` : ''}</p>
        <div class="stack"><b class="sm">Practicar por partes</b><div class="row">
          <button class="btn small" onClick={() => { setNote(null); openParts(); choose([note.measure, Math.max(note.measure, range?.[1] ?? last)], true); }}>Inicio en este compás</button>
          <button class="btn small" onClick={() => { setNote(null); openParts(); choose([Math.min(note.measure, range?.[0] ?? 0), note.measure], true); }}>Final en este compás</button>
          {note.measure > 0 && !cuts.includes(note.measure) && Math.max(1, cuts.length) < 4 && <button class="btn small" onClick={() => { const c = [...new Set([0, ...cuts, note.measure])].sort((a, b) => a - b); setNote(null); saveCuts(c); setParts(true); toast(`Aquí empieza la parte ${PARTS[c.indexOf(note.measure)]}.`); }}>Cortar una parte aquí</button>}</div></div>
        <div class="row end"><button class="btn" onClick={() => void playNote(ins.sound, m, { dur: 1.2, a4: s.a4 })}><Icon n="oir" />Oír</button><button class="btn main" onClick={() => { const q = p?.on ?? 0; setNote(null); player.seek(q); view.current?.cursor(q); void start(q); }}><Icon n="play" />Empezar aquí</button></div>
        {alts.length > 1 && <div class="stack"><b class="sm">Tocarla de otra forma</b><div class="row">{alts.map((o) => <button class={`btn small ${f && f.string === o.string && f.finger === o.finger ? 'on' : ''}`} onClick={() => saveFinger(note, o)}><span class={`dot f${o.finger}`}>{o.finger}</span>cuerda {nameOf(spell(ins.strings[o.string]), { system: s.names })}, {o.fret ? `${ins.family === 'arco' ? 'semitono' : 'traste'} ${o.fret}` : 'al aire'}</button>)}</div></div>}
      </Modal>;
    })()}
    {ended && <Modal title="Terminaste la partitura" onClose={() => setEnded(false)}><p class="dim">Sigue con la lección o tócala otra vez. Con «Escucharme» activo, la app te dice qué notas salieron afinadas.</p>
      <div class="row end"><button class="btn" onClick={() => { setEnded(false); restart(); void start(player.bounds[0]); }}>Repetir</button><button class="btn main" onClick={leave}>{exit.text}</button></div></Modal>}
    {report && <Report exit={exit} family={ins.family} results={report} plays={line.plays} onClose={() => setReport(null)} onAgain={() => { setReport(null); restart(); void start(player.bounds[0]); }} onHard={(a, b) => { setReport(null); setParts(true); setSpeed(Math.max(0.5, Math.round((speed - 0.15) * 20) / 20)); choose([Math.min(a, b), Math.max(a, b)], true); }} bars={line.bars} />}
  </div>;
}

function Report({ exit, family, results, plays, bars, onClose, onAgain, onHard }: { exit: { text: string; main: boolean; run: () => void }; family: string; results: NoteResult[]; plays: { key: string; on: number; midi: number }[]; bars: { on: number; len: number; info: { label: string; index: number } }[]; onClose: () => void; onAgain: () => void; onHard: (a: number, b: number) => void }) {
  const s = settings.value, r = summary(results), at = new Map(plays.map((p) => [p.key, p]));
  const byPitch = new Map<number, NoteResult[]>();
  results.forEach((n) => byPitch.set(n.midi, [...(byPitch.get(n.midi) ?? []), n]));
  const rows = [...byPitch].map(([m, l]) => ({ m, n: l.length, ok: l.filter((x) => x.verdict === 'bien').length, c: summary(l).tendency })).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n).filter((x) => x.ok < x.n).slice(0, 6);
  const bad = bars.map((b) => { const l = results.filter((n) => { const p = at.get(n.id); return p && p.on >= b.on - 1e-6 && p.on < b.on + b.len - 1e-6; }); return { b, miss: l.filter((x) => x.verdict !== 'bien').length }; });
  const worst = bad.reduce((a, x) => (x.miss > a.miss ? x : a), bad[0]);
  const i = bad.indexOf(worst), a = bad[Math.max(0, i - 1)].b, z = bad[Math.min(bad.length - 1, i + 1)].b;
  const late = results.map((x) => x.late).filter((x): x is number => x !== undefined && Math.abs(x) < 0.5);
  const avg = late.length ? late.reduce((p, x) => p + x, 0) / late.length : 0;
  return <Modal title={r.score >= 90 ? 'Muy afinado' : r.score >= 65 ? 'Buen avance' : 'Vamos por partes'} onClose={onClose}>
    <div class="row" style="align-items:baseline"><span class="bpm" style="font-size:4rem">{r.score} %</span><span class="dim">{r.bien} de {r.total} notas afinadas</span></div>
    <div class="row sm" style="gap:18px"><span class="high">↑ {r.alto} altas</span><span class="low">↓ {r.bajo} bajas</span><span class="miss">✕ {r.otra} con otra nota</span><span class="miss">{r.falta} sin sonar</span></div>
    {Math.abs(r.tendency) >= 4 && family !== 'teclado' && <p>En general tocas {Math.abs(r.tendency)} cents por {r.tendency > 0 ? 'encima' : 'debajo'}{family === 'arco' ? (r.tendency > 0 ? ': acerca los dedos a la cejuela' : ': acerca los dedos al puente') : ''}. Revisa antes que el instrumento esté afinado.</p>}
    {Math.abs(avg) > 0.09 && <p>Entras {avg > 0 ? 'un poco tarde' : 'un poco antes'}, unos {Math.round(Math.abs(avg) * 1000)} milisegundos.</p>}
    {rows.length > 0 && <table><thead><tr><th>Nota</th><th>Afinadas</th><th>Tendencia</th></tr></thead><tbody>{rows.map((x) => <tr><td><b>{nameOf(spell(x.m, 0, s.spelling), { system: s.names, octave: true })}</b></td><td class="num">{x.ok} de {x.n}</td><td class={x.c > 0 ? 'high' : x.c < 0 ? 'low' : 'dim'}>{x.c > 0 ? `↑ ${x.c}` : x.c < 0 ? `↓ ${-x.c}` : '0'} cents</td></tr>)}</tbody></table>}
    <div class="row end">{worst?.miss > 0 && bars.length > 3 && <button class="btn" onClick={() => onHard(a.info.index, z.info.index)}>Repasar compases {a.info.label} a {z.info.label}</button>}<button class={`btn ${exit.main ? '' : 'main'}`} onClick={onAgain}>Repetir</button><button class={`btn ${exit.main ? 'main' : ''}`} onClick={exit.run}>{exit.text}</button></div>
  </Modal>;
}

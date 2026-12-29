import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Fingerboard, FingerLegend, FINGER_NAMES, type Mark } from '../components/Fingerboard';
import { Piano, type KeyMark } from '../components/Piano';
import { Parts } from '../components/Parts';
import { PitchLane } from '../components/PitchLane';
import { ScoreView, type ScoreHandle } from '../components/ScoreView';
import { STEPS, TourCard, type Aim } from '../components/Tour';
import { BackIcon, Field, Icon, Modal, Opening, Seg, Switch, toast, useAsync, useFrame } from '../components/ui';
import { ALL } from '../content/lessons';
import { backText, goBack, origin } from '../core/nav';
import { advance, rich } from './Lesson';
import { adapt, bestShift } from '../core/adapt';
import { now, playNote } from '../core/audio';
import { Coach } from '../core/practice';
import { songXml } from '../core/dsl';
import { fingerScore, options, type Finger } from '../core/fingering';
import { instrument } from '../core/instruments';
import { Steady, summary, type NoteResult } from '../core/judge';
import { accWord, keyName, nameOf, spell } from '../core/music';
import { keepAwake } from '../core/platform';
import { Player, timeline, type State } from '../core/player';
import { openMxl } from '../core/files';
import { chordText, onlyPart, readScore, tidy, type NoteEv, type Score } from '../core/score';
import { PARTS, partsOf, rangeOf, suggest } from '../core/sections';
import { placesIn, tuned, tuningIn, type Sheet } from '../core/tabview';
import { addTake, addTime, cutsBySong, progress, getPiece, savePiece, set, settings, type Piece } from '../core/store';
import { SCORES, SONGS } from '../content/songs';
import { exercise, fitting } from './exercise';
import { low, pct, tr } from '../i18n';

const PART_NAME: Record<string, RegExp> = { violin: /viol[ií]n(?!c)/i, viola: /\bviola\b/i, violonchelo: /cello|violonc/i, contrabajo: /contrab|double ?bass|kontrab/i, guitarra: /guit/i, bajo: /\bbass\b|\bbajo\b/i, ukelele: /ukel|ukul/i, mandolina: /mandol/i, piano: /piano/i, voz: /voice|voz|voc|canto|soprano|tenor/i };
const SHEETS: [Sheet, string][] = [['partitura', tr('Partitura')], ['tablatura', tr('Tablatura')], ['ambas', tr('Las dos')]];
interface Loaded { score: Score; piece?: Piece }
interface Lap { n: number; score: number | null }

async function load(ref: string): Promise<Loaded> {
  const [kind, id] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
  if (kind === 'pieza') {
    const piece = await getPiece(id);
    if (!piece) throw new Error(tr('Esa partitura ya no está en la biblioteca.'));
    if (!piece.xml) throw new Error(tr('Esta tablatura aún no se ha pasado a partitura.'));
    return { score: readScore(piece.xml), piece };
  }
  if (kind === 'obra') {
    const r = await fetch(`partituras/${id}.mxl`);
    if (!r.ok || !SCORES.some((x) => x.id === id)) throw new Error(tr('No encontré esa partitura.'));
    return { score: openMxl(new Uint8Array(await r.arrayBuffer())) };
  }
  const def = kind === 'ejercicio' ? exercise.value : SONGS.find((s) => s.id === id);
  if (!def) throw new Error(tr('No encontré esa canción.'));
  const score = readScore(songXml(def));
  tidy(score.doc);
  return { score };
}

export function Practice({ id, tour }: { id: string; tour?: boolean }) {
  const [error, setError] = useState(''), data = useAsync(() => load(id), [id], (e) => setError(e.message));
  if (!data) return <Opening error={error} />;
  return <Studio {...data} id={id} tour={tour} />;
}

const LEVELS = [0, 0.35, 0.8];

function Studio({ score: original, piece, id, tour }: Loaded & { id: string; tour?: boolean }) {
  const s = settings.value, base = instrument(s.instrument), { guide, metro, countIn } = s;
  // de un cuarteto se abre la parte del instrumento de quien toca
  const [part, setPart] = useState(() => Math.max(0, original.parts.findIndex((p) => PART_NAME[s.instrument]?.test(p.name))));
  const [octave, setOctave] = useState<number | null>(piece?.octave ?? null);
  const [speed, setSpeed] = useState(1), [mic, setMic] = useState(false), [waitMode, setWaitMode] = useState(false);
  const [range, setRange] = useState<[number, number] | null>(null), [again, setAgain] = useState(false), [parts, setParts] = useState(false), [lap, setLap] = useState<Lap | null>(null);
  const [state, setState] = useState<State>('quieto'), [panel, setPanel] = useState(false), [report, setReport] = useState<NoteResult[] | null>(null);
  const [note, setNote] = useState<NoteEv | null>(null), [detail, setDetail] = useState(false), [fixed, setFixed] = useState<Record<string, Finger>>(piece?.fingers ?? {});
  const [cur, setCur] = useState<{ ids: string[]; next: string[] }>({ ids: [], next: [] });
  const [live, setLive] = useState<{ midi: number; cents: number | null } | null>(null);
  const view = useRef<ScoreHandle>(null), scroller = useRef<HTMLDivElement>(null);

  const single = useMemo(() => (original.parts.length > 1 ? readScore(onlyPart(original, part)) : original), [original, part]);
  // una tablatura puede traer otra afinación o cejilla: el diapasón y los trastes se acomodan a ella
  const tuning = useMemo(() => tuningIn(single, base), [single, base]), ins = useMemo(() => tuned(base, tuning), [base, tuning]);
  const shift = useMemo(() => octave ?? (tuning ? 0 : bestShift(single, ins)), [single, ins, octave, tuning]);
  const score = useMemo(() => adapt(single, ins, shift), [single, ins, shift]);
  const given = useMemo(() => placesIn(score, ins), [score, ins]), tabs = ins.family === 'traste' || !!tuning, sheet = tabs ? s.sheet : 'partitura';
  const line = useMemo(() => timeline(score, score === single ? shift : 0), [score]);
  const mine = useMemo(() => (ins.family === 'teclado' ? line.plays : line.plays.filter((p) => p.note.staff === 1)), [line, ins.family]);
  const fingers = useMemo(() => fingerScore(ins, score.notes.filter((n) => ins.family === 'teclado' || n.staff === 1).map((n) => ({ id: n.id, midi: n.midi + (score === single ? shift : 0), sp: n.written, on: n.on, staff: n.staff })), fixed, given), [score, ins, fixed, given]);
  const last = score.measures.length - 1, cuts = (cutsBySong.value[id] ?? []).filter((c) => c <= last);
  const loop = useMemo(() => (range ? rangeOf(line, range[0], Math.min(range[1], last)) : null), [line, range]);
  const fifths = score.measures[0]?.fifths ?? 0, chords = useMemo(() => chordText(single), [single]);

  // abierta desde una lección, Herramientas o el Diario: al terminar se sigue allí
  const [from] = useState(() => origin('tocar')), [ended, setEnded] = useState(false);
  const lesson = from.page === 'leccion' ? ALL.find((x) => x.lesson.id === from.h.slice(8))?.lesson : undefined;
  const leave = () => { stop(); if (lesson) advance(lesson.id); goBack('tocar'); };
  const exit = { text: lesson ? tr('Seguir con la lección') : from.h === 'tocar' ? tr('Elegir otra canción') : backText(from.name), main: !!lesson, run: leave };

  const player = useMemo(() => new Player(line, { tempo: score.tempo, speed: 1, sound: ins.sound, a4: s.a4, melody: 0.8, metronome: 0.5, countIn: true, loop: null }), [line, ins.sound]);
  const coach = useRef<Coach | null>(null), steady = useRef(new Steady());
  const trace = useRef<{ q: number; m: number }[]>([]), results = useRef(new Map<string, NoteResult>());
  const started = useRef(0), quick = useRef(false), turn = useRef(0), heardAt = useRef(0);

  Object.assign(player.o, { speed, a4: s.a4, melody: LEVELS[guide] * (mic && s.ignore ? 0.7 : 1), metronome: metro ? 0.55 : 0, countIn: countIn && !quick.current, hears: mic && s.ignore, loop, repeat: again });
  useEffect(() => { player.onState = setState; player.onEnd = finish; player.onLoop = () => { const c = coach.current; c?.flush(); setLap({ n: player.pass, score: c?.all.length ? summary(c.all).score : null }); view.current?.clear(); c?.arm(...player.bounds); results.current.clear(); }; });
  useEffect(() => () => { clearTimeout(resume.current.t); turn.current++; player.dispose(); coach.current?.stop(); void keepAwake(false); flushTime(); }, [player]);
  const flushTime = () => { if (started.current) { addTime('tocar', now() - started.current); started.current = 0; } };

  function finish() {
    flushTime(); void keepAwake(false);
    const c = coach.current;
    if (tour) { c?.stop(); coach.current = null; setLive(null); return; }
    if (!c) { if (lesson) setEnded(true); return; }
    c.flush(); c.stop(); coach.current = null; setLive(null);
    if (c.all.length) {
      const r = summary(c.all);
      addTake({ at: Date.now(), song: location.hash, title: score.title, instrument: ins.id, score: r.score, tendency: r.tendency, speed, notes: c.all.map((n) => ({ midi: n.midi, cents: n.cents, verdict: n.verdict })) });
      setReport(c.all);
    }
  }
  /** `soon` se salta la cuenta previa. */
  async function start(from?: number, soon = false) {
    clearTimeout(resume.current.t); resume.current.on = false;
    const mine_ = ++turn.current, stale = () => mine_ !== turn.current;
    setLap(null); setNote(null);
    quick.current = soon; player.o.countIn = countIn && !soon;
    try {
      view.current?.clear(); results.current.clear(); trace.current = [];
      const [a, b] = player.bounds;
      const at = from ?? (player.pos() >= b - 0.01 || player.pos() < a ? a : player.pos());
      if (mic) {
        const c = new Coach(player, ins, mine);
        c.onResult = (p, r) => view.current?.mark(p.ids, r.verdict, r.cents);
        c.onDone = () => { player.pause(); finish(); };
        await c.start();
        if (stale()) { c.stop(); return; }
        coach.current?.stop(); coach.current = c;
        results.current = c.results;
        if (waitMode) { c.armWait(at, b); trace.current = c.trace; started.current = now(); void keepAwake(true); return; }
        await player.play(at);
        if (stale()) return;
        c.arm(at, b); trace.current = c.trace;
      } else await player.play(at);
      if (stale()) return;
      started.current = now();
      void keepAwake(true);
    } catch (e) { toast((e as Error).message); coach.current?.stop(); coach.current = null; }
  }
  function stop() { turn.current++; player.pause(); coach.current?.endWait(); coach.current?.stop(); coach.current = null; setLive(null); flushTime(); void keepAwake(false); }
  const pause = () => { clearTimeout(resume.current.t); resume.current.on = false; stop(); };

  // Cambiar algo mientras suena no obliga a volver a pulsar Tocar: se detiene, cambia y sigue sola.
  const resume = useRef<{ on: boolean; t?: ReturnType<typeof setTimeout> }>({ on: false }), go = useRef(start);
  go.current = start;
  function change(fn: () => void, ms = 80) {
    const on = resume.current.on || player.state !== 'quieto';
    clearTimeout(resume.current.t); stop(); fn();
    resume.current.on = on;
    if (on) resume.current.t = setTimeout(() => void go.current(), ms);
  }
  /** Va a un punto de la canción. Si está sonando, sigue desde ahí. */
  function jump(q: number, soon = !mic) {
    const on = resume.current.on || player.state !== 'quieto';
    stop(); player.seek(q); view.current?.cursor(q);
    if (on) void start(q, soon);
  }
  function restart() { view.current?.clear(); results.current.clear(); trace.current = []; setNote(null); jump(player.bounds[0], false); did('reinicia'); }
  /** Avanza o regresa un compás. Regresar a mitad de un compás lleva primero a su comienzo. */
  function skip(d: 1 | -1) {
    const [a, b] = player.bounds, q = Math.max(a, player.here), bars = line.bars.filter((x) => x.on >= a - 1e-6 && x.on < b - 1e-6);
    let i = 0;
    bars.forEach((x, k) => { if (x.on <= q + 1e-6) i = k; });
    const into = q - bars[i].on, to = d > 0 ? bars[i + 1] : into > (player.state === 'quieto' ? 0.01 : bars[i].len * 0.35) ? bars[i] : bars[i - 1] ?? bars[i];
    setNote(null); did('mueve');
    if (to) jump(to.on);
  }

  // Tutorial: cada paso termina al usar el control que explica
  const [at, setAt] = useState(0), [good, setGood] = useState(false), step = tour ? STEPS[at] : undefined, tick = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const aim = (a: Aim) => (step && !good && (step.aim === a || (a === 'parts' && step.when === 'parte')) && !(a === 'loop' && step.when === 'parte' && parts) ? 'aim' : '');
  const nextStep = () => { clearTimeout(tick.current); setGood(false); setAt((i) => i + 1); };
  function did(w: string) { if (step?.when === w && !good) { setGood(true); tick.current = setTimeout(nextStep, 900); } }
  useEffect(() => {
    if (state === 'sonando') did('suena');
    if (state === 'quieto' && !resume.current.on) did('pausa');
    if (range) did('parte'); else did('todo');
    if (speed < 1) did('lento');
  }, [state, range, speed, at]);
  useEffect(() => { if (tour) set({ toured: true }); return () => clearTimeout(tick.current); }, []);
  useEffect(() => { if (tour && at >= STEPS.length) pause(); }, [at]);
  const leaveTour = () => { pause(); if (from.page === '' || from.page === 'tutorial') location.hash = '#/'; else goBack('tocar'); };

  const lastKey = useRef(''), lastLive = useRef(0);
  useFrame(() => {
    const q = player.pos(), c = coach.current;
    if (state !== 'quieto' && c) trace.current = c.trace;
    view.current?.cursor(Math.max(player.bounds[0], q));
    const on = mine.filter((p) => p.on <= q + 0.02 && p.on + p.dur > q + 0.02), nextOn = mine.find((p) => p.on > q + 0.02);
    const nx = nextOn ? mine.filter((p) => p.on === nextOn.on) : [];
    const k = `${on.map((p) => p.id)}|${nx.map((p) => p.id)}`;
    if (k !== lastKey.current) { lastKey.current = k; setCur({ ids: on.map((p) => p.id), next: nx.map((p) => p.id) }); }
    const v = c?.live;
    steady.current.add(performance.now() / 1000, v?.cents ?? null, v?.target ? `${v.target.midi}|${v.target.on}` : '', s.tolerance);
    if (performance.now() - lastLive.current > 70) { lastLive.current = performance.now(); setLive(v ? { midi: v.midi, cents: v.cents } : null); }
  });

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,.modal')) return;
      if (e.code === 'Space') { e.preventDefault(); if ((e.target as HTMLElement).closest('.ptransport')) (e.target as HTMLElement).blur(); state === 'quieto' ? void start() : pause(); }
      if (e.key === 'Home') { e.preventDefault(); restart(); }
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target as HTMLElement).closest('.grip,.letter')) { e.preventDefault(); skip(e.key === 'ArrowRight' ? 1 : -1); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });

  const saveCuts = (c: number[]) => { cutsBySong.value = { ...cutsBySong.value, [id]: c }; };
  /** Elige el tramo que se practica. `null` es toda la canción. */
  function choose(r: [number, number] | null, repeat = again) {
    change(() => {
      setRange(r); setAgain(repeat); setLap(null); setNote(null);
      const q = r ? rangeOf(line, r[0], r[1])[0] : 0;
      player.seek(q); view.current?.cursor(q);
    }, 350);
  }
  const closeParts = () => { setParts(false); if (range || again) choose(null, false); };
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
    const [a, b] = player.bounds, all = line.plays.filter((x) => x.id === n.id), p = all.find((x) => x.on >= a - 1e-6 && x.on < b - 1e-6), on = player.state !== 'quieto';
    did('nota');
    if (p) jump(p.on);
    if (on) return;
    setNote(n);
    if (all[0]) void playNote(ins.sound, all[0].midi, { dur: 1, a4: s.a4 });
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
  const off = live ? steady.current.off : null, tone = off === null ? '' : steady.current.tone;
  const how = off === null ? '' : Math.abs(off) > 100 ? tr`${off > 0 ? '↑' : '↓'} Suena ${nameOf(spell(Math.round(live!.midi), fifths, s.spelling), { system: s.names })}` : tone === 'bien' ? tr('Afinado') : `${off > 0 ? tr('↑ Alto') : tr('↓ Bajo')} ${Math.round(Math.abs(off))}`;
  const say = tone ? { c: Math.abs(off!) > 100 ? 'miss' : tone === 'bien' ? 'ok' : tone === 'alto' ? 'high' : 'low', t: how + (tone !== 'bien' && Math.abs(off!) <= 100 ? ' cents' : '') } : null;
  const liveMark = off !== null && Math.abs(off) < 150 && mf && mf.string >= 0 && ins.family === 'arco' && main ? { string: mf.string, fret: mf.fret + off / 100, state: tone as 'bien' | 'alto' | 'bajo' } : null;
  const running = state !== 'quieto';
  // tras ocho segundos de canción sin una sola nota, algo pasa con el micrófono
  if (live || !running || !heardAt.current) heardAt.current = now();
  const deaf = mic && state === 'sonando' && now() - heardAt.current > 8;
  const saveFinger = (n: NoteEv, f: Finger) => { const x = { ...fixed, [n.id]: f }; setFixed(x); if (piece) void savePiece({ ...piece, fingers: x }); };

  return <div class={`practice ${mic ? 'hears' : ''}`}>
    <div class="phead"><header class="ptop">
      <BackIcon to="tocar" />
      <div class="grow" style="min-width:0"><h2>{score.title}</h2><p class="sm dim hide-sm">{[score.composer, keyName(fifths, s.names, score.measures[0]?.mode), `${score.measures[0]?.beats}/${score.measures[0]?.beatType}`, tr`${Math.round(score.tempo * speed)} negras por minuto`].filter(Boolean).join(', ')}</p></div>
      {tabs && !tour && <button class={`btn small ${sheet !== 'partitura' ? 'on' : ''}`} title={tr('Cambiar entre partitura y tablatura')} aria-label={tr`Se ve como: ${SHEETS.find(([k]) => k === sheet)![1]}. Cambiar`} onClick={() => { const [k, t] = SHEETS[(SHEETS.findIndex((x) => x[0] === sheet) + 1) % 3]; set({ sheet: k }); toast(t); }}><b>TAB</b></button>}
      {piece && <a class="btn small" href={`#/editar/${piece.id}`}><Icon n="editar" /><span class="hide-sm">{tr('Corregir')}</span></a>}
      <button class="btn small" onClick={() => setPanel(true)}><Icon n="ajustes" /><span class="hide-sm">{tr('Opciones')}</span></button>
    </header>
    {lesson && <div class="ctx"><span class="one">{tr('Lección: ')}<b>{rich(lesson.title)}</b></span><button class="btn main small" onClick={leave}>{tr('Seguir con la lección')}<Icon n="sigue" /></button></div>}
    {!tour && !lesson && !s.toured && <div class="ctx"><span class="one">{tr('¿Primera vez aquí?')}</span><a class="btn main small" href="#/tutorial" onClick={pause}>{tr('Ver el tutorial')}</a><button class="btn icon ghost small" aria-label={tr('No mostrar más')} onClick={() => set({ toured: true })}><Icon n="cerrar" /></button></div>}
    {tuning && (tuning.odd || tuning.capo > 0) && <p class="tuned sm">{tuning.odd && <>{tr('Afina así, de grave a aguda: ')}<b>{tuning.strings.map((m) => nameOf(spell(m - tuning.capo), { system: s.names })).join(' ')}</b>. </>}{tuning.capo > 0 && <>{tr('Pon la cejilla en el traste ')}<b>{tuning.capo}</b>.</>}</p>}
    {parts && <Parts cuts={cuts} labels={score.measures.map((m) => m.label)} range={range} again={again} lap={running ? lap : null} aim={!!aim('parts')} onRange={(r) => choose(r, r ? true : again)} onAgain={setAgain} onSplit={(k) => { saveCuts(suggest(score, k)); choose(null); }} onClose={closeParts} />}</div>
    <div class={`pscore ${aim('score')}`} ref={scroller}><ScoreView ref={view} score={score} line={line} ins={ins} fingers={fingers} sheet={sheet} names={s.labels} scale={s.scoreScale} range={range} cuts={cuts} onRange={parts ? (r) => choose(r, true) : undefined} onCut={parts ? moveCut : undefined} onPart={(i) => choose(partsOf(cuts, last + 1)[i], true)} selected={note?.id} onNote={tapNote} scroller={scroller} /></div>
    {note && !tour && <div class="pnote" role="group" aria-label={tr('Nota elegida')}><span class="one">{tr('Compás ')}{score.measures[note.measure]?.label}</span>
      <button class="btn small" onClick={() => { const n = note; if (!parts) openParts(); choose([n.measure, Math.max(n.measure, range?.[1] ?? last)], true); }}>{tr('Repetir desde aquí')}</button>
      <button class="btn small ghost" onClick={() => setDetail(true)}>{tr('Más')}</button><button class="btn icon ghost small hide-sm" aria-label={tr('Cerrar')} onClick={() => setNote(null)}><Icon n="cerrar" /></button></div>}
    <div class={`plower ${step ? 'touring' : ''}`}>
      {step ? <TourCard at={at} good={good} parts={parts} onNext={nextStep} onSkip={leaveTour} /> : <div class="lane"><PitchLane plays={mine} pos={() => player.pos()} trace={trace} results={results} fifths={fifths} quarterSeconds={() => 60 / (score.tempo * speed)} />
        {mic ? <div class={`live ${say?.c ?? 'dim'}`} aria-live="off">{say?.t ?? (running ? deaf ? tr('No te oigo: revisa el micrófono en Herramientas') : tr('Te escucho…') : tr('Pulsa tocar y sigue la partitura'))}</div> : <div class="live dim" style="font-weight:500">{tr('Activa el micrófono para ver tu afinación')}</div>}</div>}
      <div class={`board ${tone}`}>
        <div class="now">{main ? <><b class="big">{nameOf(main.note.written, { system: s.names, acc: s.acc, fifths })}</b>{mf && mf.string >= 0 && <><span class={`dot f${mf.finger}`}>{mf.finger}</span><span class="where">{mf.finger ? <>{tr('dedo ')}{mf.finger}<span class="hide-sm"> ({FINGER_NAMES[mf.finger]}), {ins.family === 'arco' ? tr('semitono') : tr('traste')} {mf.fret}</span></> : tr('al aire')}{tr(', cuerda ')}{nameOf(spell(ins.strings[mf.string]), { system: s.names })}{ins.family === 'arco' && mf.pos > 1 ? tr`, ${mf.pos}.ª posición` : ''}</span></>}{mf?.hand && <span>{tr`dedo ${mf.finger}, mano `}{mf.hand === 'der' ? tr('derecha') : tr('izquierda')}</span>}</> : <span class="dim">{tr('Silencio')}</span>}{tone && <b class="tone num" aria-live="off">{how}</b>}</div>
        {ins.strings.length ? <Fingerboard ins={ins} marks={marks} frets={Math.min(frets, Math.max(ins.frets, ...[...given.values()].map((p) => p.fret)))} fifths={fifths} live={liveMark} /> : <Piano from={Math.min(lo, 60) - 1} to={Math.max(hi, 72) + 1} marks={keys} fifths={fifths} height={110} />}
        <div class="hide-sm"><FingerLegend ins={ins} /></div>
      </div>
    </div>
    <footer class="ptransport">
      <div class="keys5">
        <button class={`tk ${aim('restart')}`} title={tr('Volver al comienzo (Inicio)')} onClick={restart}><Icon n="reinicio" />{tr('Reiniciar')}</button>
        <button class={`tk ${aim('move')}`} title={tr('Un compás atrás (←)')} onClick={() => skip(-1)}><Icon n="atrasa" />{tr('Atrás')}</button>
        <button class={`btn main go ${aim('play')}`} title={tr('Barra espaciadora')} onClick={() => (running ? pause() : void start())}><Icon n={running ? 'pausa' : 'play'} />{running ? tr('Pausar') : tr('Tocar')}</button>
        <button class={`tk ${aim('move')}`} title={tr('Un compás adelante (→)')} onClick={() => skip(1)}><Icon n="avanza" />{tr('Adelante')}</button>
        <button class={`tk ${parts || range ? 'on' : ''} ${aim('loop')}`} aria-pressed={parts} title={tr('Repetir una parte')} onClick={() => (parts ? closeParts() : openParts())}><Icon n="bucle" />{tr('Repetir')}</button>
      </div>
      <div class="keys2">
        <button class={`btn ${mic ? 'on' : ''} ${aim('mic')}`} aria-pressed={mic} onClick={() => change(() => setMic(!mic))}><Icon n="mic" /><span>{tr('Escucharme')}</span></button>
        <label class={`speed ${aim('speed')}`} title={tr('Velocidad')}><input type="range" min="30" max="130" step="5" value={speed * 100} aria-label={tr('Velocidad')} onInput={(e) => { const v = Number(e.currentTarget.value) / 100; change(() => setSpeed(v), 400); }} /><output>{pct(Math.round(speed * 100))}</output></label>
      </div>
    </footer>

    {panel && <Modal title={tr('Opciones de práctica')} onClose={() => setPanel(false)}>
      {tabs && <Field label={tr('Ver la música como')}><Seg label={tr('Ver la música como')} value={sheet} options={SHEETS} onChange={(v) => set({ sheet: v })} /></Field>}
      <Switch on={metro} onChange={(v) => set({ metro: v })}>{tr('Metrónomo')}</Switch>
      <Field label={tr('La app toca la melodía')}><Seg label={tr('La app toca la melodía')} value={guide} options={[[0, tr('No')], [1, tr('Suave')], [2, tr('Fuerte')]]} onChange={(v) => set({ guide: v })} /></Field>
      <Switch on={countIn} onChange={(v) => set({ countIn: v })}>{tr('Contar un compás antes de empezar')}</Switch>
      <Switch on={waitMode} onChange={(v) => { stop(); setWaitMode(v); if (v) setMic(true); }}>{tr('Esperarme en cada nota ')}<span class="sm dim">{tr('(la canción avanza cuando aciertas)')}</span></Switch>
      {original.parts.length > 1 && <Field label={tr('Parte que vas a tocar')}><select value={part} onChange={(e) => { stop(); setPart(Number(e.currentTarget.value)); }}>{original.parts.map((p, i) => <option value={i}>{p.name}</option>)}</select></Field>}
      {chords && <div class="field"><span>{tr('¿Vas a cantarla?')}</span><div><button class="btn" onClick={() => { stop(); const m = single.notes.filter((n) => n.staff === 1).map((n) => n.midi); fitting.value = { title: original.title, text: chords, span: { lo: Math.min(...m), hi: Math.max(...m) } }; location.hash = '#/herramientas/tono'; }}><Icon n="mic" />{tr('Buscar el tono para mi voz')}</button></div><small>{tr('Usa los acordes y el alcance de esta partitura.')}</small></div>}
      <details class="fold"><summary>{tr('Más opciones')}</summary><div class="stack">
      <Field label={tr('Octava')} hint={tr`${mine.filter((p) => p.midi < ins.range[0] || p.midi > ins.range[1]).length} notas quedan fuera del alcance de ${low(ins.name)}.`}><select value={shift} onChange={(e) => { stop(); const v = Number(e.currentTarget.value); setOctave(v); if (piece) void savePiece({ ...piece, octave: v }); }}>{[-24, -12, 0, 12, 24].map((d) => <option value={d}>{d === 0 ? tr('Como está escrita') : tr`${Math.abs(d / 12)} octava${Math.abs(d) > 12 ? 's' : ''} ${d > 0 ? tr('arriba') : tr('abajo')}`}</option>)}</select></Field>
      <Switch on={s.labels} onChange={(v) => set({ labels: v })}>{tr('Mostrar el nombre de las notas')}</Switch>
      <Field label={tr('Nombre de las notas')}><Seg label={tr('Nombres')} value={s.names} options={[['letras', 'C D E'], ['solfeo', tr('Do Re Mi')]]} onChange={(names) => set({ names })} /></Field>
      <Field label={tr('Sostenidos y bemoles en los nombres')}><Seg label={tr('Alteraciones')} value={s.acc} options={[['siempre', tr('Marcar siempre')], ['fuera', tr('Solo fuera de la tonalidad')], ['nunca', tr('No marcar')]]} onChange={(acc) => set({ acc })} /></Field>
      <Field label={tr('Dentro del punto del diapasón')}><Seg label={tr('Dentro del punto')} value={s.dot} options={[['dedo', tr('Dedo')], ['nota', tr('Nombre de la nota')]]} onChange={(dot) => set({ dot })} /></Field>
      <Field label={tr('Número bajo las notas de la partitura')}><Seg label={tr('Número bajo las notas')} value={s.under} options={[['dedo', tr('Dedo')], ['traste', tr('Traste')]]} onChange={(under) => set({ under })} /></Field>
      <Field label={tr`Margen para contar como afinado: ${s.tolerance} cents`}><input type="range" min="5" max="40" step="1" value={s.tolerance} onInput={(e) => set({ tolerance: Number(e.currentTarget.value) })} /></Field>
      <Field label={tr('Tamaño de la partitura')}><input type="range" min="28" max="80" value={s.scoreScale} onChange={(e) => set({ scoreScale: Number(e.currentTarget.value) })} /></Field>
      </div></details>
      {piece?.credit && <p class="sm dim">{piece.credit}</p>}
      {piece?.text && <div><a class="btn small" href={`#/leer/${piece.id}`}><Icon n="leer" />{tr('Ver el texto original')}</a></div>}
      {!tour && <div><a class="btn small" href="#/tutorial"><Icon n="tocar" />{tr('Ver el tutorial')}</a></div>}
    </Modal>}

    {note && detail && (() => {
      const p = byId.get(note.id), f = fingers.get(note.id), m = p?.midi ?? note.midi;
      const alts = options(ins, m, note.written).filter((o) => ins.family !== 'traste' || o.finger === Math.min(4, Math.max(1, o.fret - Math.max(1, o.fret - 3) + 1)) || o.fret === 0 || o.string === f?.string).slice(0, 12);
      return <Modal title={`${nameOf(note.written, { system: s.names, octave: true })}, ${accWord(note.written.alter)}`} onClose={() => setDetail(false)}>
        <p>{Math.round(note.dur * 100) / 100}{tr` ${note.dur === 1 ? tr('tiempo') : tr('tiempos')} de negra, compás ${score.measures[note.measure]?.label}. `}{f && f.string >= 0 ? tr`Cuerda ${nameOf(spell(ins.strings[f.string]), { system: s.names })}, ${f.finger ? tr`dedo ${f.finger}, ${ins.family === 'arco' ? tr('semitono') : tr('traste')} ${f.fret}` : tr('al aire')}.` : ''}</p>
        <div class="stack"><b class="sm">{tr('Repetir una parte')}</b><div class="row">
          <button class="btn small" onClick={() => { setDetail(false); openParts(); choose([note.measure, Math.max(note.measure, range?.[1] ?? last)], true); }}>{tr('Inicio en este compás')}</button>
          <button class="btn small" onClick={() => { setDetail(false); openParts(); choose([Math.min(note.measure, range?.[0] ?? 0), note.measure], true); }}>{tr('Final en este compás')}</button>
          {note.measure > 0 && !cuts.includes(note.measure) && Math.max(1, cuts.length) < 4 && <button class="btn small" onClick={() => { const c = [...new Set([0, ...cuts, note.measure])].sort((a, b) => a - b); setDetail(false); setNote(null); saveCuts(c); setParts(true); toast(tr`Aquí empieza la parte ${PARTS[c.indexOf(note.measure)]}.`); }}>{tr('Cortar una parte aquí')}</button>}</div></div>
        <div class="row end"><button class="btn" onClick={() => void playNote(ins.sound, m, { dur: 1.2, a4: s.a4 })}><Icon n="oir" />{tr('Oír')}</button></div>
        {alts.length > 1 && <div class="stack"><b class="sm">{tr('Tocarla de otra forma')}</b><div class="row">{alts.map((o) => <button class={`btn small ${f && f.string === o.string && f.finger === o.finger ? 'on' : ''}`} onClick={() => saveFinger(note, o)}><span class={`dot f${o.finger}`}>{o.finger}</span>{tr`cuerda ${nameOf(spell(ins.strings[o.string]), { system: s.names })}, `}{o.fret ? `${ins.family === 'arco' ? tr('semitono') : tr('traste')} ${o.fret}` : tr('al aire')}</button>)}</div></div>}
      </Modal>;
    })()}
    {tour && at >= STEPS.length && <Modal title={tr('Ya sabes manejar una partitura')} onClose={leaveTour}><p>{tr('Si se te olvida algo, el tutorial está en Opciones y en Ajustes.')}</p>
      <div class="row end">{from.page === '' || from.page === 'tutorial' ? <><button class="btn" onClick={leaveTour}>{tr('Ir al inicio')}</button>{!progress.value.tests[ins.id] && <a class="btn main" href="#/prueba">{tr('Hacer el test de nivel')}</a>}</> : <button class="btn main" onClick={leaveTour}>{backText(from.name)}</button>}</div></Modal>}
    {ended && <Modal title={tr('Terminaste la partitura')} onClose={() => setEnded(false)}><p class="dim">{tr('Sigue con la lección o tócala otra vez. Con «Escucharme» activo, la app te dice qué notas salieron afinadas.')}</p>
      <div class="row end"><button class="btn" onClick={() => { setEnded(false); restart(); void start(player.bounds[0]); }}>{tr('Repetir')}</button><button class="btn main" onClick={leave}>{exit.text}</button></div></Modal>}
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
  return <Modal title={r.score >= 90 ? tr('Muy afinado') : r.score >= 65 ? tr('Buen avance') : tr('Vamos por partes')} onClose={onClose}>
    <div class="row" style="align-items:baseline"><span class="bpm" style="font-size:4rem">{pct(r.score)}</span><span class="dim">{r.bien}{tr` de ${r.total} notas afinadas`}</span></div>
    <div class="row sm" style="gap:18px"><span class="high">{tr`↑ ${r.alto} altas`}</span><span class="low">{tr`↓ ${r.bajo} bajas`}</span><span class="miss">{tr`✕ ${r.otra} con otra nota`}</span><span class="miss">{r.falta}{tr(' sin sonar')}</span></div>
    {Math.abs(r.tendency) >= 4 && family !== 'teclado' && <p>{tr`En general tocas ${Math.abs(r.tendency)} cents por ${r.tendency > 0 ? tr('encima') : tr('debajo')}${family === 'arco' ? (r.tendency > 0 ? tr(': acerca los dedos a la cejuela') : tr(': acerca los dedos al puente')) : ''}. Revisa antes que el instrumento esté afinado.`}</p>}
    {Math.abs(avg) > 0.09 && <p>{tr`Entras ${avg > 0 ? tr('un poco tarde') : tr('un poco antes')}, unos ${Math.round(Math.abs(avg) * 1000)} milisegundos.`}</p>}
    {rows.length > 0 && <table><thead><tr><th>{tr('Nota')}</th><th>{tr('Afinadas')}</th><th>{tr('Tendencia')}</th></tr></thead><tbody>{rows.map((x) => <tr><td><b>{nameOf(spell(x.m, 0, s.spelling), { system: s.names, octave: true })}</b></td><td class="num">{x.ok}{tr(' de ')}{x.n}</td><td class={x.c > 0 ? 'high' : x.c < 0 ? 'low' : 'dim'}>{x.c > 0 ? `↑ ${x.c}` : x.c < 0 ? `↓ ${-x.c}` : '0'}{tr(' cents')}</td></tr>)}</tbody></table>}
    <div class="row end">{worst?.miss > 0 && bars.length > 3 && <button class="btn" onClick={() => onHard(a.info.index, z.info.index)}>{tr`Repasar compases ${a.info.label} a `}{z.info.label}</button>}<button class={`btn ${exit.main ? '' : 'main'}`} onClick={onAgain}>{tr('Repetir')}</button><button class={`btn ${exit.main ? 'main' : ''}`} onClick={exit.run}>{exit.text}</button></div>
  </Modal>;
}

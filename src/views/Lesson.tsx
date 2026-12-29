import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { FIGURES } from '../components/Figures';
import { ChordDiagram } from '../components/ChordDiagram';
import { Fingerboard, FingerLegend } from '../components/Fingerboard';
import { ChordCheck, LongNote, NoteCheck } from '../components/Listen';
import { FindTonic, Harmonize, Jam, KeyChords } from '../components/Accompany';
import { KeyFit, KeyResult } from '../components/KeyFit';
import { MiniScore } from '../components/MiniScore';
import { Strum } from '../components/Strum';
import { RangeFinder } from '../components/Voice';
import { BackIcon, Head, Icon } from '../components/ui';
import { ALL, type Step } from '../content/lessons';
import { SONGS } from '../content/songs';
import { playSequence } from '../core/audio';
import { parseChord, shapes } from '../core/chords';
import { parseTokens, type SongDef } from '../core/dsl';
import { instrument } from '../core/instruments';
import { midiOf, nameOf, parsePitch } from '../core/music';
import { addTime, finishLesson, progress, set, settings } from '../core/store';
import { openExercise } from './exercise';
import { Tuner } from './Tuner';
import { low, tr } from '../i18n';

/** Texto con **negrita** y {notas} según el sistema de nombres elegido. */
export function rich(t: string): ComponentChildren {
  return t.split(/(\*\*[^*]+\*\*|\{[A-G][#b]?\d!?\})/g).filter(Boolean).map((p) => p.startsWith('**') ? <strong>{p.slice(2, -2)}</strong> : p.startsWith('{') ? nameOf(parsePitch(p.slice(1, -1).replace('!', '')), { system: settings.value.names, octave: p.includes('!') }) : p);
}
const Body = ({ text }: { text: string }) => <div class="body">{text.split('\n\n').map((b) => { const l = b.split('\n'); return l[0].startsWith('- ') ? <ul>{l.map((x) => <li>{rich(x.slice(2))}</li>)}</ul> : <p>{rich(b)}</p>; })}</div>;
const full = (d: Partial<SongDef> & { notes: string }, id = 'm'): SongDef => ({ id, title: '', fifths: 0, beats: 4, beatType: 4, tempo: 84, ...d });

export function Lesson({ id }: { id: string }) {
  const i = ALL.findIndex((x) => x.lesson.id === id), it = ALL[i];
  if (!it) return <div class="view"><Head title={tr('Lección')} back="#/lecciones">{tr('Esa lección no existe.')}</Head></div>;
  if (it.course.id !== 'teoria' && it.course.id !== settings.value.instrument) return <div class="view"><Head title={tr('Lección')} back="#/lecciones">{tr`Esta lección es de ${low(instrument(it.course.id).name)}. Para verla, cambia de instrumento en `}<a href="#/">{tr('Inicio')}</a>.</Head></div>;
  return <Runner {...it} next={ALL[i + 1]?.course === it.course ? ALL[i + 1].lesson.id : null} />;
}
/** Paso en el que quedó cada lección y pasos ya resueltos, mientras la app está abierta. */
const saved: Record<string, number> = {}, solved: Record<string, Set<number>> = {};
/** Al terminar la partitura de un paso: lo da por hecho y deja la lección en el siguiente. */
export function advance(id: string) {
  const n = saved[id] ?? 0;
  (solved[id] ??= new Set()).add(n); saved[id] = n + 1;
}
function Runner({ course, lesson, next }: (typeof ALL)[number] & { next: string | null }) {
  const [n, setN] = useState(saved[lesson.id] ?? 0), [ok, setOk] = useState<Set<number>>(solved[lesson.id] ?? new Set()), t0 = useRef(performance.now()), end = n >= lesson.steps.length;
  // las lecciones de violín, guitarra y piano se tocan con su propio instrumento
  const mine = settings.value.instrument, ins = instrument(course.id === 'teoria' ? mine : course.id);
  useEffect(() => () => addTime('lecciones', Math.min(3600, (performance.now() - t0.current) / 1000)), []);
  useEffect(() => { saved[lesson.id] = end ? 0 : n; scrollTo(0, 0); if (end) finishLesson(lesson.id); }, [n]);
  useEffect(() => { solved[lesson.id] = ok; }, [ok]);
  const go = (k: number) => setN(Math.max(0, Math.min(lesson.steps.length, k)));
  const s = lesson.steps[n], checks = s && ['tocar', 'larga', 'acorde', 'pregunta', 'tonica', 'armoniza'].includes(s.t), pass = !checks || ok.has(n);
  return <div class="view"><div class="lesson">
    <div class="row"><BackIcon to="lecciones" /><div class="grow"><span class="sm dim">{course.title}</span><div><b>{rich(lesson.title)}</b></div></div><span class="sm dim num">{Math.min(n + 1, lesson.steps.length)}{tr(' de ')}{lesson.steps.length}</span></div>
    <div class="steps">{lesson.steps.map((_, k) => <i class={k < n ? 'done' : k === n ? 'cur' : ''} />)}</div>
    {end ? <div class="stack" style="padding:26px 0"><h1>{tr('Lección terminada')}</h1><p class="big dim">{rich(lesson.goal)}</p><div class="row">{next ? <a class="btn main" href={`#/leccion/${next}`}>{tr('Siguiente lección')}</a> : <a class="btn main" href="#/tocar">{tr('Ir al repertorio')}</a>}<button class="btn" onClick={() => go(0)}>{tr('Repetir')}</button><a class="btn" href="#/lecciones">{tr('Ver todas')}</a></div></div>
      : <><StepView key={n} s={s} ins={ins.id} solved={ok.has(n)} onDone={() => setOk((o) => new Set([...o, n]))} lesson={lesson.id} />
        <div class="row" style="justify-content:space-between"><button class="btn" disabled={!n} onClick={() => go(n - 1)}>{tr('Anterior')}</button><button class={`btn ${pass ? 'main' : ''}`} onClick={() => go(n + 1)}>{pass ? (n === lesson.steps.length - 1 ? tr('Terminar') : tr('Continuar')) : tr('Saltar por ahora')}</button></div></>}
    {progress.value.lessons[lesson.id] && !end && n === 0 && <p class="sm dim">{tr('Ya terminaste esta lección. Puedes repasarla.')}</p>}
  </div></div>;
}

function Transposer({ text, pattern, bpm }: { text: string; pattern: string; bpm: number }) { const [n, setN] = useState(0); return <div class="card"><KeyResult text={text} semis={n} onSemis={setN} pattern={pattern} bpm={bpm} copy={false} /></div>; }
function StepView({ s, ins: id, solved, onDone, lesson }: { s: Step; ins: string; solved: boolean; onDone: () => void; lesson: string }) {
  const ins = instrument(id), [pick, setPick] = useState<number | null>(null), [ticks, setTicks] = useState<Set<number>>(new Set()), v = settings.value;
  const chords = useMemo(() => ('chords' in s ? (s.chords ?? []).map((name) => { const c = parseChord(name); return { name, shape: shapes(ins, c.root, c.chord)[0] }; }) : []), [s]);
  const notes = useMemo(() => (s.t === 'tocar' ? s.notes.split(' ').map(parsePitch) : []), [s]);
  const Fig = 'fig' in s && s.fig ? FIGURES[s.fig] : null;
  const open = openExercise;
  const song = s.t === 'cancion' ? SONGS.find((x) => x.id === s.song)! : null;
  return <div class="stack" style="gap:18px">
    {s.title && <h2 style="font-size:1.9rem">{rich(s.title)}</h2>}
    {Fig && <div class="figure"><Fig /></div>}
    {s.t === 'texto' && chords.length > 0 && <div class="card" style="display:flex;justify-content:center">{chords.map((c) => <ChordDiagram ins={ins} shape={c.shape} title={c.name} size={210} />)}</div>}
    {s.text && <Body text={s.text} />}
    {'tab' in s && s.tab && <pre class="sheet" role="img" aria-label={tr('Tablatura de ejemplo')}>{s.tab}</pre>}
    {s.t === 'lista' && <div class="list">{s.items.map((x, k) => <label class="item" style="cursor:pointer"><input type="checkbox" style="width:22px;height:22px;accent-color:var(--ok);flex:none" checked={ticks.has(k)} onChange={() => { const t = new Set(ticks); if (!t.delete(k)) t.add(k); setTicks(t); }} /><span>{rich(x)}</span></label>)}</div>}
    {s.t === 'pregunta' && <div class="card stack"><b class="big">{rich(s.q)}</b>{s.score && <MiniScore def={full(s.score)} scale={56} />}<div class="answers">{s.options.map((o, k) => <button class={`btn ${pick !== null && k === s.ok ? 'right' : pick === k ? 'wrong' : ''}`} disabled={pick !== null} onClick={() => { setPick(k); onDone(); }}>{rich(o)}</button>)}</div>{pick !== null && <p role="status"><b class={pick === s.ok ? 'ok' : 'warn'}>{pick === s.ok ? tr('Correcto. ') : tr('No. ')}</b>{rich(s.why)}</p>}</div>}
    {s.t === 'tocar' && <><NoteCheck ins={ins} notes={notes} fifths={s.fifths ?? 0} onDone={onDone} /><FingerLegend ins={ins} /></>}
    {s.t === 'larga' && <LongNote ins={ins} note={parsePitch(s.note)} seconds={s.seconds} onDone={onDone} />}
    {s.t === 'partitura' && <div class="card stack"><MiniScore def={full(s.def)} scale={50} /><div><button class="btn" onClick={() => { let t = 0; const sh = s.def.octaveDown ? -12 : 0; void playSequence(ins.sound, parseTokens(s.def.notes).flat().flatMap((k) => { const d = (k.dur / 24) * 0.7, at = t; t += d; return k.pitches.length ? [{ midi: k.pitches.map((p) => midiOf(p) + sh), at, dur: d * 0.95 }] : []; }), v.a4); }}><Icon n="oir" />{tr('Escuchar')}</button></div></div>}
    {s.t === 'ejercicio' && <div class="card stack"><MiniScore def={full(s.def)} scale={40} /><div class="row"><button class="btn main" onClick={() => open(full(s.def, `${lesson}-${s.def.title}`))}><Icon n="play" />{tr('Practicar con la partitura')}</button><span class="sm dim">{tr('Tócala cuando quieras: al terminar sigues con la lección.')}</span></div></div>}
    {song && <div class="card stack"><MiniScore def={{ ...song, notes: song.notes.split('|').slice(0, 4).join('|') + '|', left: undefined }} scale={40} /><div class="row"><button class="btn main" onClick={() => { location.hash = `#/practicar/incluida:${song.id}`; }}><Icon n="play" />{tr('Tocar ')}{song.title}</button></div></div>}
    {s.t === 'acorde' && <ChordCheck ins={ins} chords={chords} onDone={onDone} />}
    {s.t === 'rasgueo' && <Strum ins={ins} chords={chords} pattern={s.pattern} bpm={s.bpm} />}
    {s.t === 'familia' && <KeyChords ins={ins} start={s.key} />}
    {s.t === 'tonica' && <FindTonic ins={ins} need={s.need} onDone={onDone} />}
    {s.t === 'armoniza' && <Harmonize ins={ins} song={SONGS.find((x) => x.id === s.song)!} options={s.options} solution={s.solution} onDone={onDone} />}
    {s.t === 'improvisa' && <Jam ins={ins} chords={s.base} root={s.root} scale={s.scale} frets={s.frets} pattern={s.pattern} bpm={s.bpm} bars={s.bars} />}
    {s.t === 'voz' && <div class="card"><RangeFinder value={v.voices[0] ?? null} onChange={(x) => { set({ voices: v.voices.length ? v.voices.map((y, i) => (i ? y : { ...y, ...x })) : [{ name: tr('Mi voz'), ...x }] }); onDone(); }} /></div>}
    {s.t === 'transporta' && <Transposer text={s.song} pattern={s.pattern} bpm={s.bpm} />}
    {s.t === 'tono' && <KeyFit fixedText song={{ text: s.song, span: { lo: s.span[0], hi: s.span[1] }, pattern: s.pattern, bpm: s.bpm }} />}
    {s.t === 'afinar' && <div class="embed"><Tuner /></div>}
    {s.t === 'texto' && lesson === 'v7' && s.title === tr('Las cintas guía') && <div class="card"><Fingerboard ins={ins} frets={7} fifths={2} marks={[1, 2, 3, 4].map((f) => ({ string: 1, fret: [0, 2, 4, 5, 7][f], finger: f, kind: 'escala' as const }))} /></div>}
    {solved && s.t !== 'pregunta' && <p class="ok"><b>{tr('Paso completado.')}</b></p>}
  </div>;
}

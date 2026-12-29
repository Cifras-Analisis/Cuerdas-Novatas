import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from '../components/ChordDiagram';
import { KeyFit } from '../components/KeyFit';
import { Fingerboard, type Mark } from '../components/Fingerboard';
import { useEar } from '../components/Listen';
import { MicCheck } from '../components/MicCheck';
import { MiniScore } from '../components/MiniScore';
import { Piano, type KeyMark } from '../components/Piano';
import { Field, Head, Icon, Med, Seg, Switch, toast, useFrame } from '../components/ui';
import { click, drone, now, playNote, playSequence, type Voice } from '../core/audio';
import { shapeNotes, shapes } from '../core/chords';
import type { SongDef } from '../core/dsl';
import { options } from '../core/fingering';
import { instrument, strums, type Instrument } from '../core/instruments';
import { centsTo } from '../core/judge';
import { closeMic, listen, micStream } from '../core/mic';
import { CHORDS, keyName, LETTERS, majorFifths, midiOf, mod, nameOf, SCALES, spell, type Spelled } from '../core/music';
import { keepAwake } from '../core/platform';
import { addTime, newId, recordings, refreshRecordings, saveRecording, set, settings } from '../core/store';
import { Rec } from './Diary';
import { fitting, openExercise } from './exercise';
import { lang, low, tr } from '../i18n';

const LIST: [string, string, string, string][] = [
  ['afinador', tr('Afinador'), 'afinar', tr('Reconoce la cuerda y te dice cuánto falta.')], ['metronomo', tr('Metrónomo'), 'metronomo', tr('Acentos, subdivisiones y aceleración gradual.')], ['pedal', tr('Nota pedal'), 'pedal', tr('Una nota de fondo para afinar escalas contra ella.')],
  ['tono', tr('Tono para la voz'), 'mic', tr('Cambia los acordes de una canción al tono de quien canta, con capo.')],
  ['escalas', tr('Escalas y arpegios'), 'escala', tr('Quince tipos en cualquier tono, con dedos y partitura.')], ['acordes', tr('Diccionario de acordes'), 'acorde', tr('Posiciones para tu instrumento o el piano.')], ['circulo', tr('Círculo de quintas'), 'circulo', tr('Armaduras, relativas y acordes de cada tonalidad.')],
  ['microfono', tr('Revisar el micrófono'), 'mic', tr('Te dice en siete segundos si la app puede oírte bien.')], ['lectura', tr('Lectura de notas'), 'leer', tr('Lee en el pentagrama y responde tocando.')], ['diapason', tr('Conoce el diapasón'), 'diapason', tr('Encuentra las notas en tu instrumento.')], ['grabadora', tr('Grabadora'), 'grabar', tr('Grábate y escucha tu avance.')],
];
/** Qué herramientas tienen sentido con cada instrumento. */
const fits = (id: string, ins: Instrument) => id === 'afinador' ? ins.family !== 'teclado' : id === 'acordes' ? strums(ins) || ins.family === 'teclado' : id === 'tono' ? ins.family !== 'arco' && ins.id !== 'bajo' : id === 'diapason' ? ins.family !== 'voz' : true;
const named = (id: string, t: string, ins: Instrument) => id === 'diapason' && ins.family === 'teclado' ? tr('Conoce el teclado') : id === 'afinador' && ins.family === 'voz' ? tr('Mira tu nota') : t;
export function Tools() {
  const ins = ins0();
  return <div class="view"><Head title={tr('Herramientas')}>{tr`Para ${low(ins.name)}. El instrumento se cambia en Inicio.`}</Head><div class="grid">{LIST.filter(([id]) => fits(id, ins)).map(([id, t0, i, d]) => [id, named(id, t0, ins), i, d]).map(([id, t, i, d]) => <a class="tile" href={id === 'afinador' ? '#/afinador' : `#/herramientas/${id}`}><Med n={i} /><h3>{t}</h3><p>{d}</p></a>)}</div></div>;
}
export function Tool({ id }: { id: string }) {
  const it = LIST.find((x) => x[0] === id), t0 = useRef(performance.now());
  useEffect(() => () => addTime('herramientas', Math.min(3600, (performance.now() - t0.current) / 1000)), []);
  if (!it) return <Tools />;
  const V = { metronomo: Metronome, pedal: Pedal, escalas: Scales, acordes: Chords, circulo: Circle, lectura: Reading, diapason: Finder, grabadora: Recorder, tono: VoiceKey, microfono: Mic }[id]!;
  return <div class="view" style="max-width:960px"><Head title={named(id, it[1], ins0())} back="#/herramientas">{it[3]}</Head><V /></div>;
}
const Mic = () => <section class="card"><MicCheck /></section>;
const VoiceKey = () => { const [song] = useState(fitting.value); useEffect(() => () => { fitting.value = null; }, []); return <>{song?.title && <p class="big" style="margin-bottom:14px">{tr('Para ')}<b>{song.title}</b></p>}<KeyFit song={song ?? undefined} /></>; };
const ins0 = () => instrument(settings.value.instrument);
const Root = ({ value, onChange }: { value: number; onChange: (n: number) => void }) => <div class="answers" style="grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px" role="group" aria-label={tr('Nota principal')}>{Array.from({ length: 12 }, (_, i) => <button class={`btn small ${value === i ? 'on' : ''}`} style="padding:4px;min-height:44px" aria-pressed={value === i} onClick={() => onChange(i)}>{nameOf(spell(60 + i, majorFifths(i)), { system: settings.value.names })}</button>)}</div>;

const TEMPO: [number, string][] = [[60, 'Largo'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [999, 'Presto']];
function Metronome() {
  const [bpm, setBpm] = useState(80), [on, setOn] = useState(false), [beats, setBeats] = useState<(0 | 1 | 2 | 3)[]>([2, 1, 1, 1]), [sub, setSub] = useState(1), [hit, setHit] = useState(-1), [ramp, setRamp] = useState(false), [by, setBy] = useState(4), [every, setEvery] = useState(4), [mute, setMute] = useState(false);
  const r = useRef({ bpm, beats, sub, ramp, by, every, mute, next: 0, i: 0, log: [] as [number, number][] }), taps = useRef<number[]>([]);
  Object.assign(r.current, { bpm, beats, sub, ramp, by, every, mute });
  useEffect(() => {
    if (!on) return;
    const s = r.current;
    s.next = now() + 0.1; s.i = 0; s.log = []; void keepAwake(true);
    const id = setInterval(() => {
      while (s.next < now() + 0.15) {
        const n = s.beats.length * s.sub, k = s.i % n, bar = Math.floor(s.i / n), b = Math.floor(k / s.sub), main = k % s.sub === 0, lv = s.beats[b];
        // 3 = tiempo en silencio; el acento 2 suena más fuerte
        if (lv !== 3 && !(s.mute && bar % 4 >= 2)) { if (main) click(s.next, lv === 2 ? 2 : lv === 1 ? 1 : 0, settings.value.click, 0.8); else click(s.next, 0, settings.value.click, 0.45); }
        if (main) { s.log.push([s.next, b]); if (s.log.length > 16) s.log.shift(); }
        if (s.ramp && k === 0 && bar > 0 && bar % s.every === 0) { const v = Math.min(260, s.bpm + s.by); s.bpm = v; setBpm(v); }
        s.next += 60 / s.bpm / s.sub; s.i++;
      }
    }, 25);
    return () => { clearInterval(id); setHit(-1); void keepAwake(false); };
  }, [on]);
  useFrame(() => { const t = now(); let b = -1; for (const [w, k] of r.current.log) if (w <= t && t - w < 0.18) b = k; if (b !== hit) setHit(b); }, on);
  const tap = () => { const t = performance.now(); taps.current = [...taps.current.filter((x) => t - x < 2500), t].slice(-6); const a = taps.current; if (a.length > 1) setBpm(Math.max(20, Math.min(260, Math.round((60000 * (a.length - 1)) / (a[a.length - 1] - a[0]))))); };
  const put = (v: number) => setBpm(Math.max(20, Math.min(260, v))), H = ['25%', '55%', '100%', '0%'];
  return <div class="card stack" style="gap:20px">
    <div><div class="bpm num">{bpm}</div><p class="dim" style="text-align:center;margin:0 auto">{TEMPO.find(([m]) => bpm < m)![1]}</p></div>
    <div class="row" style="flex-wrap:nowrap"><button class="btn icon" aria-label={tr('Bajar uno')} onClick={() => put(bpm - 1)}><Icon n="menos" /></button><input type="range" min="20" max="260" value={bpm} aria-label={tr('Pulsos por minuto')} onInput={(e) => put(Number(e.currentTarget.value))} /><button class="btn icon" aria-label={tr('Subir uno')} onClick={() => put(bpm + 1)}><Icon n="mas" /></button></div>
    <div class="beats" role="group" aria-label={tr('Acento de cada tiempo')}>{beats.map((b, i) => <button class={hit === i ? 'hit' : ''} style={`--h:${H[b]}`} aria-label={tr`Tiempo ${i + 1}: ${[tr('suave'), tr('normal'), tr('acentuado'), tr('silencio')][b]}`} onClick={() => setBeats(beats.map((x, k) => (k === i ? ((x + 1) % 4) as 0 | 1 | 2 | 3 : x)))} />)}</div>
    <p class="sm dim" style="text-align:center;margin:0 auto">{tr('Toca una barra para cambiar su acento.')}</p>
    <div class="row" style="justify-content:center"><button class="btn main" style="min-width:140px" onClick={() => setOn(!on)}><Icon n={on ? 'stop' : 'play'} />{on ? tr('Parar') : tr('Empezar')}</button><button class="btn" onPointerDown={tap}>{tr('Marcar el pulso')}</button></div>
    <div class="split"><Field label={tr('Tiempos por compás')}><Seg label={tr('Tiempos')} value={beats.length} options={[2, 3, 4, 5, 6, 7].map((n) => [n, String(n)] as [number, string])} onChange={(n) => setBeats(Array.from({ length: n }, (_, i) => (i ? 1 : 2)))} /></Field><Field label={tr('Subdivisión')}><Seg label={tr('Subdivisión')} value={sub} options={[[1, tr('Negra')], [2, tr('Corcheas')], [3, tr('Tresillo')], [4, tr('Semicorcheas')]]} onChange={setSub} /></Field></div>
    <Field label={tr('Sonido')}><Seg label={tr('Sonido')} value={settings.value.click} options={[['madera', tr('Madera')], ['clic', tr('Clic')], ['campana', tr('Campana')]]} onChange={(c) => set({ click: c })} /></Field>
    <Switch on={ramp} onChange={setRamp}>{tr('Subir la velocidad poco a poco')}</Switch>
    {ramp && <div class="row"><span>{tr('Sube')}</span><input type="number" min="1" max="20" style="width:84px" value={by} aria-label={tr('Pulsos que sube')} onInput={(e) => setBy(Math.max(1, Number(e.currentTarget.value) || 1))} /><span>{tr('cada')}</span><input type="number" min="1" max="32" style="width:84px" value={every} aria-label={tr('Cada cuántos compases')} onInput={(e) => setEvery(Math.max(1, Number(e.currentTarget.value) || 1))} /><span>{tr('compases')}</span></div>}
    <Switch on={mute} onChange={setMute}>{tr('Callar dos compases de cada cuatro ')}<span class="sm dim">{tr('(para comprobar tu pulso interno)')}</span></Switch>
  </div>;
}
function Pedal() {
  const s = settings.value, ins = ins0(), [on, setOn] = useState<Set<number>>(new Set()), [oct, setOct] = useState(ins.range[0] < 45 ? 2 : 3), [vol, setVol] = useState(50), v = useRef<Voice | null>(null);
  useEffect(() => { v.current?.stop(); v.current = on.size ? drone([...on].map((p) => (oct + 1) * 12 + p), s.a4, (vol / 100) * 0.5) : null; return () => { v.current?.stop(); v.current = null; }; }, [on, oct, vol, s.a4]);
  const flip = (p: number, fifth = false) => { const n = new Set(on); if (n.has(p)) { n.delete(p); if (fifth) n.delete(p + 7); } else { n.add(p); if (fifth) n.add(p + 7); } setOn(n); };
  return <div class="card stack"><p class="dim">{tr('Elige la tónica de tu escala y toca encima despacio. Cuando una nota está afinada, el batido entre las dos desaparece.')}</p>
    <div class="answers" style="grid-template-columns:repeat(auto-fill,minmax(78px,1fr))">{Array.from({ length: 12 }, (_, i) => <button class={`btn ${on.has(i) ? 'on' : ''}`} aria-pressed={on.has(i)} style="min-height:64px;font:600 1.3rem var(--display)" onClick={() => flip(i)}>{nameOf(spell(60 + i, 0, s.spelling), { system: s.names })}</button>)}</div>
    <div class="split"><Field label={tr('Octava')}><Seg label={tr('Octava')} value={oct} options={[[2, tr('Grave')], [3, tr('Media')], [4, tr('Aguda')]]} onChange={setOct} /></Field><Field label={tr('Volumen')}><input type="range" min="5" max="100" value={vol} onChange={(e) => setVol(Number(e.currentTarget.value))} /></Field></div>
    <div class="row"><button class="btn" disabled={on.size !== 1} onClick={() => { const p = [...on][0]; setOn(new Set([p, p + 7])); }}>{tr('Añadir la quinta')}</button><button class="btn" disabled={!on.size} onClick={() => setOn(new Set())}><Icon n="stop" />{tr('Callar')}</button></div></div>;
}

/** Escala como ejercicio de partitura para el instrumento. */
export function scaleDef(ins: Instrument, root: number, id: string, octs: number): SongDef {
  const sc = SCALES.find((x) => x.id === id)!, f0 = majorFifths(root) + sc.shift, fifths = f0 < -7 ? f0 + 12 : f0 > 7 ? f0 - 12 : f0;
  const low = ins.strings.length ? Math.min(...ins.strings) : ins.id === 'voz' ? 48 : 60;
  let base = low + mod(root - low, 12);
  if (ins.family === 'teclado') base = 60 + (root > 7 ? root - 12 : root);
  while (base + octs * 12 > ins.range[1] && octs > 1) octs--;
  const up: number[] = [];
  for (let o = 0; o < octs; o++) sc.steps.forEach((s) => up.push(base + o * 12 + s));
  up.push(base + octs * 12);
  const all = [...up, ...up.slice(0, -1).reverse()], tr = -ins.transpose;
  const nm = (m: number) => { const s = spell(m + tr, fifths); return `${LETTERS[s.step]}${s.alter === 1 ? '#' : s.alter === -1 ? 'b' : s.alter === 2 ? '##' : s.alter === -2 ? 'bb' : ''}${s.octave}`; };
  const toks = all.map((m) => `${nm(m)}q`), last = 4 - ((toks.length - 1) % 4);
  toks[toks.length - 1] = nm(all[all.length - 1]) + ['', 'q', 'h', 'h.', 'w'][last];
  const bars: string[] = [];
  for (let i = 0; i < toks.length; i += 4) bars.push(toks.slice(i, i + 4).join(' '));
  const name = `${nameOf(spell(60 + root, majorFifths(root)), { system: settings.value.names })} ${sc.name.toLowerCase()}`;
  return { id: `escala-${root}-${id}-${octs}`, title: name, fifths, beats: 4, beatType: 4, tempo: 72, notes: bars.join(' | ') + ' |', clef: ins.clef, octaveDown: ins.transpose === -12 && ins.clef === 'G' };
}
function Scales() {
  const s = settings.value, ins = ins0(), [root, setRoot] = useState(ins.id === 'violin' ? 2 : 0), [id, setId] = useState('mayor'), [octs, setOcts] = useState(1);
  const sc = SCALES.find((x) => x.id === id)!, def = useMemo(() => scaleDef(ins, root, id, octs), [ins.id, root, id, octs, s.names]), pcs = sc.steps.map((x) => mod(root + x, 12)), frets = ins.family === 'arco' ? 7 : Math.min(12, ins.frets);
  const marks: Mark[] = ins.strings.flatMap((o, string) => Array.from({ length: frets + 1 }, (_, fret) => ({ string, fret, m: o + fret })).filter((x) => pcs.includes(mod(x.m, 12))).map((x) => ({ string, fret: x.fret, kind: mod(x.m, 12) === root ? 'raiz' as const : 'escala' as const, finger: ins.family === 'arco' ? options(ins, x.m, spell(x.m, def.fifths)).find((y) => y.string === string && y.pos <= (ins.id === 'violonchelo' || ins.id === 'contrabajo' ? 2 : 1))?.finger : undefined })));
  const base = 60 + (root > 7 ? root - 12 : root), keys: KeyMark[] = [...sc.steps, 12].map((x) => ({ midi: base + x, kind: x % 12 ? 'escala' : 'raiz', label: nameOf(spell(base + x, def.fifths), { system: s.names }) }));
  const names = sc.steps.map((x) => nameOf(spell(60 + root + x, def.fifths), { system: s.names })).join(', ');
  return <div class="stack"><div class="card stack"><Root value={root} onChange={setRoot} /><div class="split"><Field label={tr('Tipo')}><select value={id} onChange={(e) => setId(e.currentTarget.value)}>{SCALES.map((x) => <option value={x.id}>{x.name}</option>)}</select></Field><Field label={tr('Octavas')}><Seg label={tr('Octavas')} value={octs} options={[[1, tr('Una')], [2, tr('Dos')], [3, tr('Tres')]]} onChange={setOcts} /></Field></div></div>
    <div class="card stack"><h2>{def.title}</h2><p>{names}</p>{ins.strings.length ? <Fingerboard ins={ins} marks={marks} frets={frets} fifths={def.fifths} /> : <Piano from={base - 1} to={base + 13} marks={keys} fifths={def.fifths} />}<MiniScore def={def} scale={42} />
      <div class="row"><button class="btn main" onClick={() => openExercise(def)}><Icon n="play" />{tr('Practicar con micrófono')}</button><button class="btn" onClick={() => void playSequence(ins.sound, [...sc.steps, 12].map((x, i) => ({ midi: base + ins.transpose * (ins.range[0] < 50 ? 1 : 0) + x, at: i * 0.38, dur: 0.42 })), s.a4)}><Icon n="oir" />{tr('Escuchar')}</button></div></div></div>;
}
function Chords() {
  const s = settings.value, mine = ins0(), fret = mine.family === 'traste' && mine.strings.length >= 4, [root, setRoot] = useState(0), [id, setId] = useState('M'), where = fret ? 'mio' : 'piano';
  const c = CHORDS.find((x) => x.id === id)!, ins = mine, list = where === 'piano' ? [] : shapes(ins, root, id), fifths = majorFifths(root) + (['m', 'm7', 'dim'].includes(id) ? -3 : 0);
  const sp = c.steps.map((x) => { const f = fifths < -7 ? fifths + 12 : fifths; return nameOf(spell(60 + root + x, f), { system: s.names }); }), sym = nameOf(spell(60 + root, majorFifths(root)), { system: 'letras' }) + c.suffix;
  const strum = (m: number[], sound: string) => void playSequence(sound, m.map((x, i) => ({ midi: x, at: i * 0.045, dur: 2, gain: 0.5 })), s.a4);
  return <div class="stack"><div class="card stack"><Root value={root} onChange={setRoot} /><div class="answers" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:6px">{CHORDS.map((x) => <button class={`btn small ${x.id === id ? 'on' : ''}`} aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.name}</button>)}</div></div>
    <div class="card stack"><div class="row" style="align-items:baseline"><h2 style="font-size:2.2rem">{sym}</h2><span class="dim">{sp.join(', ')}</span></div>
      {where === 'piano' ? <><Piano from={59} to={84} marks={c.steps.map((x, i) => ({ midi: 60 + root + x, kind: i ? 'escala' : 'raiz', label: sp[i] }))} fifths={fifths} /><div><button class="btn" onClick={() => strum(c.steps.map((x) => 60 + root + x), 'acoustic_grand_piano')}><Icon n="oir" />{tr('Escuchar')}</button></div></>
        : <><div class="row" style="gap:18px;align-items:flex-start">{list.map((x) => <button class="btn ghost" style="padding:4px;border-radius:12px;display:block" aria-label={tr`Oír ${sym}`} onClick={() => strum(shapeNotes(ins, x), ins.sound)}><ChordDiagram ins={ins} shape={x} size={148} fifths={fifths} /></button>)}</div><p class="sm dim">{list.length ? tr('Toca un diagrama para oírlo. El número del círculo es el dedo.') : tr('No encontré una posición cómoda para este acorde.')}</p></>}</div></div>;
}
function Circle() {
  const s = settings.value, [f, setF] = useState(0), ring = Array.from({ length: 12 }, (_, i) => (i > 6 ? i - 12 : i)), R = 190;
  const P = (i: number, r: number) => { const a = (i * Math.PI) / 6 - Math.PI / 2; return [220 + Math.cos(a) * r, 220 + Math.sin(a) * r]; };
  const arc = (i: number, a: number, b: number) => { const [x1, y1] = P(i - 0.5, b), [x2, y2] = P(i + 0.5, b), [x3, y3] = P(i + 0.5, a), [x4, y4] = P(i - 0.5, a); return `M${x1} ${y1}A${b} ${b} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${a} ${a} 0 0 0 ${x4} ${y4}Z`; };
  const tonic = mod(f * 7, 12), short = (k: number, minor = false) => keyName(k, s.names, minor).replace(/ m.*/, '');
  const chords = [0, 2, 4, 5, 7, 9, 11].map((x, i) => { const n = nameOf(spell(60 + tonic + x, f), { system: 'letras' }), t = ['', 'm', 'm', '', '', 'm', 'dim'][i]; return { n: n + t, r: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'][i], m: [0, i === 0 || i === 3 || i === 4 ? 4 : 3, i === 6 ? 6 : 7].map((k) => 48 + mod(tonic + x, 12) + k) }; });
  const near = (i: number) => { const d = mod(i - mod(f, 12), 12); return d <= 1 || d === 11; };
  return <div class="split"><div class="card"><svg viewBox="0 0 440 440" role="img" aria-label={tr('Círculo de quintas')} style="width:100%;display:block">{ring.map((k, i) => <g style="cursor:pointer" onClick={() => setF(k)}>
    <path d={arc(i, 122, R + 14)} fill={k === f ? 'var(--primary)' : near(i) ? 'var(--resin-soft)' : 'var(--raised)'} stroke="var(--surface)" stroke-width="3" /><path d={arc(i, 66, 120)} fill={k === f ? 'color-mix(in srgb,var(--primary) 78%,var(--surface))' : near(i) ? 'var(--resin-soft)' : 'var(--raised)'} stroke="var(--surface)" stroke-width="3" />
    <text x={P(i, 164)[0]} y={P(i, 164)[1] + 9} text-anchor="middle" font-size="25" style="font-family:var(--display);font-weight:600" fill={k === f ? 'var(--on-primary)' : 'var(--ink)'}>{short(k)}</text><text x={P(i, 94)[0]} y={P(i, 94)[1] + 5} text-anchor="middle" font-size="14" font-weight="650" fill={k === f ? 'var(--on-primary)' : 'var(--dim)'}>{short(k, true)}{s.names === 'letras' ? 'm' : ' m'}</text></g>)}</svg></div>
    <div class="card stack"><h2>{keyName(f, s.names)}</h2><p>{f === 0 ? tr('Sin alteraciones') : `${Math.abs(f)} ${f > 0 ? (f === 1 ? tr('sostenido') : tr('sostenidos')) : f === -1 ? tr('bemol') : tr('bemoles')}`}{tr`. Su relativa menor es ${keyName(f, s.names, true)}.`}</p><MiniScore def={{ id: 'k', title: '', fifths: f, beats: 4, beatType: 4, tempo: 80, notes: 'rw |' }} scale={56} />
      <b>{tr('Acordes de la tonalidad')}</b><div class="row">{chords.map((c) => <button class="btn small" onClick={() => void playSequence('acoustic_grand_piano', [{ midi: c.m, at: 0, dur: 1.4 }], s.a4)}>{c.n} <span class="dim">{c.r}</span></button>)}</div><p class="sm dim">{tr('Las tonalidades vecinas comparten casi todas las notas. Por eso las canciones suelen moverse hacia ellas.')}</p></div></div>;
}

const CLEF_LOW = { G: [4, 0], F: [2, 2], C: [3, 1] } as const; // octava y grado de una línea por debajo del pentagrama
function Reading() {
  const s = settings.value, ins = ins0(), [clef, setClef] = useState<'G' | 'F' | 'C'>(ins.clef), [mode, setMode] = useState<'botones' | 'tocar'>('botones'), [lv, setLv] = useState(0), [n, setN] = useState({ ok: 0, no: 0 }), [bad, setBad] = useState<number | null>(null);
  const make = (last?: Spelled): Spelled => { const [o, st] = CLEF_LOW[clef], span = [9, 11, 15][lv], lo = lv === 2 ? -2 : lv === 1 ? 0 : 1; for (let k = 0; k < 60; k++) { const i = o * 7 + st + lo + Math.floor(Math.random() * span), p = { step: mod(i, 7), octave: Math.floor(i / 7), alter: 0 }, m = midiOf(p) + ins.transpose; if ((!last || midiOf(last) !== midiOf(p)) && (mode === 'botones' || (m >= ins.range[0] && m <= ins.range[1]))) return p; } return { step: 0, octave: 4, alter: 0 }; };
  const [q, setQ] = useState(make), held = useRef(0), lock = useRef(0), oct = ins.transpose === -12 && clef === 'G';
  useEffect(() => { setQ(make()); setBad(null); }, [clef, mode, lv]);
  const right = () => { setN((x) => ({ ...x, ok: x.ok + 1 })); setBad(null); setQ((p) => make(p)); };
  useEar(mode === 'tocar', ins, (m, _r, t, low) => { if (m === null || t < lock.current) { held.current = 0; return; } const c = Math.abs(centsTo(m, midiOf(q) + ins.transpose, low)); held.current = c < 45 ? held.current + 1 : 0; if (held.current > 9) { held.current = 0; lock.current = t + 0.45; right(); } });
  const def = useMemo<SongDef>(() => ({ id: 'l', title: '', fifths: 0, beats: 4, beatType: 4, tempo: 80, clef, octaveDown: oct, notes: `${LETTERS[q.step]}${q.octave}w |` }), [q, clef, oct]);
  return <div class="card stack"><div class="row"><Seg label={tr('Clave')} value={clef} options={[['G', tr('Clave de sol')], ['F', tr('De fa')], ['C', tr('De do')]]} onChange={setClef} /><Seg label={tr('Respuesta')} value={mode} options={[['botones', tr('Con botones')], ['tocar', tr('Tocando')]]} onChange={setMode} /><Seg label={tr('Alcance')} value={lv} options={[[0, tr('Pentagrama')], [1, tr('Un poco más')], [2, tr('Líneas adicionales')]]} onChange={setLv} /></div>
    <div style="max-width:420px;width:100%;margin:0 auto"><MiniScore def={def} scale={84} /></div>
    {mode === 'botones' ? <div class="answers" style="grid-template-columns:repeat(7,minmax(0,1fr));gap:6px">{LETTERS.map((_, i) => <button class={`btn ${bad === i ? 'wrong' : ''}`} style="padding:4px" onClick={() => { if (i === q.step) { void playNote(ins.sound, midiOf(q) + (oct ? -12 : 0), { dur: 0.5, a4: s.a4, gain: 0.5 }); right(); } else { setBad(i); setN({ ...n, no: n.no + 1 }); } }}>{nameOf({ step: i, alter: 0, octave: 4 }, { system: s.names })}</button>)}</div>
      : <p class="say dim" style="text-align:center;margin:0 auto">{tr('Tócala en tu ')}{low(ins.name)}</p>}
    <div class="row" style="justify-content:space-between"><span class="num dim">{n.ok} {n.ok === 1 ? tr('acierto') : tr('aciertos')}{n.no ? `, ${n.no} ${n.no === 1 ? tr('error') : tr('errores')}` : ''}</span>{mode === 'tocar' && <button class="btn small" onClick={() => { toast(tr`Era ${nameOf(q, { system: s.names })}.`); setQ(make(q)); }}>{tr('No la sé')}</button>}</div></div>;
}
function Finder() {
  const s = settings.value, ins = ins0(), piano = !ins.strings.length, frets = ins.family === 'arco' ? 7 : 12, make = () => Math.floor(Math.random() * 12);
  const [pc, setPc] = useState(make), [found, setFound] = useState<Set<string>>(new Set()), [bad, setBad] = useState<Mark | null>(null), [badKey, setBadKey] = useState<number | null>(null), [n, setN] = useState(0);
  const total = piano ? 2 : ins.strings.reduce((a, o) => a + Array.from({ length: frets + 1 }, (_, f) => o + f).filter((m) => mod(m, 12) === pc).length, 0), done = found.size >= total;
  const tap = (m: number, key: string, mark?: Mark) => { void playNote(ins.sound, m, { dur: 0.7, a4: s.a4 }); if (done) return; if (mod(m, 12) === pc) { setBad(null); setBadKey(null); const f = new Set([...found, key]); setFound(f); if (f.size >= total) setN(n + 1); } else { setBad(mark ?? null); setBadKey(m); } };
  const sp = spell(60 + pc, 0, s.spelling), marks: Mark[] = [...[...found].map((k) => { const [a, b] = k.split(':').map(Number); return { string: a, fret: b, kind: 'bien' as const }; }), ...(bad ? [bad] : [])];
  return <div class="card stack"><div class="row" style="justify-content:space-between"><div><span class="dim">{tr('Encuentra todas las notas')}</span><h2 style="font-size:2.6rem">{nameOf(sp, { system: s.names })}</h2></div><span class="num dim">{found.size}{tr(' de ')}{total}</span></div>
    {piano ? <Piano from={60} to={83} marks={[...[...found].map((k) => ({ midi: Number(k), kind: 'bien' as const })), ...(badKey !== null ? [{ midi: badKey, kind: 'mal' as const }] : [])]} onTap={(m) => tap(m, String(m))} /> : <Fingerboard ins={ins} frets={frets} marks={marks} names onTap={(st, f) => tap(ins.strings[st] + f, `${st}:${f}`, { string: st, fret: f, kind: 'mal' })} />}
    <div class="row" style="justify-content:space-between"><p class={done ? 'ok' : badKey !== null ? 'warn' : 'dim'} role="status">{done ? tr('Las encontraste todas.') : badKey !== null ? tr`Esa es ${nameOf(spell(badKey, 0, s.spelling), { system: s.names })}.` : n ? tr`${n} completadas` : tr('Toca el dibujo.')}</p><button class={`btn ${done ? 'main' : ''}`} onClick={() => { let p = make(); while (p === pc) p = make(); setPc(p); setFound(new Set()); setBad(null); setBadKey(null); }}>{tr('Otra nota')}</button></div></div>;
}
function Recorder() {
  const [on, setOn] = useState(false), [sec, setSec] = useState(0), [lv, setLv] = useState(0), rec = useRef<{ r: MediaRecorder; off: () => void; t: number } | null>(null);
  useEffect(() => { void refreshRecordings(); return () => { if (rec.current?.r.state === 'recording') rec.current.r.stop(); }; }, []);
  useEffect(() => { if (!on) return; const id = setInterval(() => setSec((performance.now() - rec.current!.t) / 1000), 200); return () => clearInterval(id); }, [on]);
  async function start() {
    try {
      let v = 0;
      const off = await listen((f) => { v = Math.max(f.rms, v * 0.9); setLv(v); }, [60, 3000]), st = micStream()!, type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(st, { mimeType: type, audioBitsPerSecond: 128000 }), parts: Blob[] = [], t = performance.now();
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { off(); closeMic(); setOn(false); void keepAwake(false); const seconds = (performance.now() - t) / 1000; if (seconds > 0.8) void saveRecording({ id: newId(), at: Date.now(), seconds, blob: new Blob(parts, { type: r.mimeType }), name: tr`Toma del ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long' })}` }).then(() => toast(tr('Grabación guardada.'))); };
      rec.current = { r, off, t }; r.start(1000); setSec(0); setOn(true); void keepAwake(true);
    } catch (e) { toast((e as Error).message); }
  }
  return <div class="stack"><div class="card stack" style="text-align:center"><div class="bpm num" style="font-size:3.6rem">{Math.floor(sec / 60)}:{String(Math.floor(sec % 60)).padStart(2, '0')}</div><div class="bar"><i style={`width:${on ? Math.min(100, Math.sqrt(lv / 0.3) * 100) : 0}%`} /></div><div class="row" style="justify-content:center"><button class={`btn ${on ? 'danger' : 'main'}`} onClick={() => (on ? rec.current?.r.stop() : void start())}><Icon n={on ? 'stop' : 'grabar'} />{on ? tr('Terminar') : tr('Grabar')}</button></div></div>
    {recordings.value.length > 0 && <div class="list">{recordings.value.map((r) => <Rec r={r} key={r.id} />)}</div>}</div>;
}

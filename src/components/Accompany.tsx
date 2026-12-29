// Ejercicios para acompañar de oído: familia de acordes, buscar el tono, armonizar una melodía e improvisar sobre una base.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from './ChordDiagram';
import { Fingerboard, type Mark } from './Fingerboard';
import { useEar } from './Listen';
import { MiniScore } from './MiniScore';
import { Strum, strokeNotes, useBacking } from './Strum';
import { Icon, Seg, toast } from './ui';
import { playNote, playSequence } from '../core/audio';
import { shapeNotes } from '../core/chords';
import { parseTokens, type SongDef } from '../core/dsl';
import { degree, family, fifthsOf, guessKey, keyText, kindOf, moveChord, readChord, shapeOf, writeChord, type Chord, type Key } from '../core/harmony';
import type { Instrument } from '../core/instruments';
import { CHORDS, majorFifths, midiOf, mod, nameOf, SCALES, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export const readKey = (t: string): Key => { const c = readChord(t)!; return { root: c.root, minor: c.suffix === 'm' }; };
const named = (ins: Instrument, c: Chord, k: Key) => ({ name: writeChord(c, k, settings.value.names), shape: shapeOf(ins, c) });
const strum = (ins: Instrument, c: Chord) => void playSequence(ins.sound, shapeNotes(ins, shapeOf(ins, c)).map((m, i) => ({ midi: m, at: i * 0.03, dur: 1.7, gain: 0.5 })), settings.value.a4);

const PROG: { minor: boolean; name: string; steps: number[] }[] = [
  { minor: false, name: 'I – V – vi – IV', steps: [0, 4, 5, 3] }, { minor: false, name: 'I – IV – V – IV', steps: [0, 3, 4, 3] }, { minor: false, name: 'I – vi – IV – V', steps: [0, 5, 3, 4] }, { minor: false, name: 'vi – IV – I – V', steps: [5, 3, 0, 4] }, { minor: false, name: 'ii – V – I – I', steps: [1, 4, 0, 0] },
  { minor: true, name: 'i – VI – III – VII', steps: [0, 5, 2, 6] }, { minor: true, name: 'i – VII – VI – V', steps: [0, 6, 5, 4] }, { minor: true, name: 'i – iv – V – i', steps: [0, 3, 4, 0] }, { minor: true, name: 'i – VII – i – V', steps: [0, 6, 0, 4] },
];
/** Los siete acordes de una tonalidad y las series que más se usan con ellos. */
export function KeyChords({ ins, start = 'G' }: { ins: Instrument; start?: string }) {
  const s = settings.value, [k, setK] = useState<Key>(() => readKey(start)), [prog, setProg] = useState(0), fam = family(k), list = PROG.filter((x) => x.minor === k.minor), p = list[prog] ?? list[0];
  return <div class="card stack">
    <div class="answers" style="grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px" role="group" aria-label={tr('Tonalidad')}>{Array.from({ length: 12 }, (_, r) => <button class={`btn small ${k.root === r ? 'on' : ''}`} style="padding:4px;min-height:44px" aria-pressed={k.root === r} onClick={() => setK({ ...k, root: r })}>{nameOf(spell(60 + r, fifthsOf({ ...k, root: r })), { system: s.names })}</button>)}</div>
    <Seg label={tr('Modo')} value={k.minor ? 'menor' : 'mayor'} options={[['mayor', tr('Mayor')], ['menor', tr('Menor')]]} onChange={(v) => { setK({ ...k, minor: v === 'menor' }); setProg(0); }} />
    <h3>{tr('Los acordes de ')}{keyText(k, s.names)}</h3>
    <div class="row" style="gap:10px;align-items:flex-start">{fam.map((f, i) => <button class="btn ghost" style={`padding:4px;border-radius:12px;display:grid;justify-items:center;${[0, 3, 4].includes(i) ? 'border-color:var(--resin)' : ''}`} aria-label={tr`Oír ${writeChord(f.chord, k, s.names)}, grado ${f.degree}`} onClick={() => strum(ins, f.chord)}><b class="resin">{f.degree}</b><ChordDiagram ins={ins} shape={shapeOf(ins, f.chord)} title={writeChord(f.chord, k, s.names)} size={104} fifths={fifthsOf(k)} /></button>)}</div>
    <p class="sm dim">{tr`Los tres con borde dorado, ${fam[0].degree}, ${fam[3].degree} y ${fam[4].degree}, bastan para miles de canciones. Toca uno para oírlo.`}</p>
    <h3>{tr('Prueba una serie')}</h3>
    <div class="row">{list.map((x, i) => <button class={`btn small ${x === p ? 'on' : ''}`} aria-pressed={x === p} onClick={() => setProg(i)}>{x.name}</button>)}</div>
    <Strum key={`${k.root}${k.minor}${p.name}`} ins={ins} small chords={p.steps.map((i) => named(ins, fam[i].chord, k))} pattern="D-DU-UDU" bpm={84} />
  </div>;
}

const LOOPS = ['G D Em C', 'C Am F G', 'Em C G D', 'A D E D', 'Am G F E', 'D A Bm G', 'Am F C G', 'E A B7 A'];
/** Suena una serie de acordes en un tono al azar y hay que encontrar la nota en la que descansa. */
export function FindTonic({ ins, need = 3, onDone }: { ins: Instrument; need?: number; onDone: () => void }) {
  const make = () => { const t = LOOPS[Math.floor(Math.random() * LOOPS.length)].split(' ').map((x) => readChord(x)!), k = guessKey(t), d = [-2, 0, 0, 2, 3, 5][Math.floor(Math.random() * 6)]; return { key: { ...k, root: mod(k.root + d, 12) }, list: t.map((c) => moveChord(c, d)) }; };
  const [q, setQ] = useState(make), [good, setGood] = useState(0), [say, setSay] = useState<{ t: string; c: string } | null>(null), [mic, setMic] = useState(false), held = useRef({ n: -1, since: 0 }), s = settings.value;
  const chords = useMemo(() => q.list.map((c) => named(ins, c, q.key)), [q]), b = useBacking({ ins, chords, pattern: 'D-DU-UDU', bpm: 88 });
  const found = say?.c === 'ok', base = ins.strings[0];
  function answer(m: number, play = true) {
    if (found) return;
    const d = mod(m - q.key.root, 12), n = nameOf(spell(m, fifthsOf(q.key)), { system: s.names });
    if (play) void playNote(ins.sound, m, { dur: 1, a4: s.a4 });
    if (d === 0) { b.stop(); setSay({ t: tr`${n}: aquí descansa. Está en ${keyText(q.key, s.names)}: ${chords.map((c) => c.name).join(', ')}.`, c: 'ok' }); if (good + 1 === need) onDone(); setGood(good + 1); }
    else setSay({ t: d === 7 ? tr`${n} es la quinta: combina con todo, pero deja la frase abierta.` : d === (q.key.minor ? 3 : 4) ? tr`${n} es la tercera: suena bien, pero no es la casa.` : d === 9 && !q.key.minor ? tr`${n} es el centro del relativo menor. Cerca. Busca la que suena a final.` : d === 3 && q.key.minor ? tr`${n} es el relativo mayor. Cerca.` : tr`${n} no descansa. Tararea la última nota y búscala.`, c: 'warn' });
  }
  useEar(mic && !found, ins, (m, _r, t) => { const h = held.current; if (m === null) return; const n = Math.round(m); if (n !== h.n) { h.n = n; h.since = t; } else if (t - h.since > 0.45) { h.since = t + 2; answer(n, false); } });
  const next = () => { setQ(make()); setSay(null); };
  return <div class="card stack">
    <div class="row between"><b>{tr`Encontradas: ${Math.min(good, need)} de `}{need}</b>{b.on && <span class="sm dim">{tr('Suena… tararea la nota donde sientes el final')}</span>}</div>
    <div class="row"><button class={`btn ${b.on || found ? '' : 'main'}`} onClick={() => void b.start()}><Icon n={b.on ? 'stop' : 'play'} />{b.on ? tr('Parar') : tr('Oír la canción')}</button><button class={`btn ${mic ? 'on' : ''}`} aria-pressed={mic} onClick={() => { if (!mic) b.stop(); setMic(!mic); }}><Icon n="mic" />{tr('Responder con la guitarra')}</button><button class={`btn ${found ? 'main' : ''}`} onClick={next}>{tr('Otra canción')}</button></div>
    <Fingerboard ins={ins} frets={7} fifths={fifthsOf(q.key)} marks={found ? Array.from({ length: 8 }, (_, f) => f).filter((f) => mod(base + f, 12) === q.key.root).map((f) => ({ string: 0, fret: f, kind: 'bien' as const })) : []} onTap={(st, f) => answer(ins.strings[st] + f)} />
    <div class={`say ${say?.c ?? 'dim'}`} aria-live="polite">{say?.t ?? tr('Busca la nota en la sexta cuerda, traste por traste, o tócala en tu guitarra.')}</div>
  </div>;
}

const tones = (c: Chord) => CHORDS.find((x) => x.id === kindOf(c))!.steps.map((x) => mod(c.root + x, 12));
interface BarNotes { midi: number; at: number; dur: number }
/** Notas de cada compás de una canción, en negras. */
export const barsOf = (d: SongDef): BarNotes[][] => parseTokens(d.notes).filter((b) => b.length).map((b) => { let t = 0; return b.flatMap((k) => { const at = t / 24; t += k.dur; return k.pitches.length ? [{ midi: midiOf(k.pitches[k.pitches.length - 1]), at, dur: k.dur / 24 }] : []; }); });
/** Cuánto de la melodía de un compás pertenece al acorde (0 a 1). Pesan más las notas largas y la del primer tiempo. */
export function agree(bar: BarNotes[], c: Chord): number { const t = tones(c); let a = 0, all = 0; for (const n of bar) { const w = n.dur * (n.at === 0 ? 1.8 : n.at % 2 === 0 ? 1.2 : 1); all += w; if (t.includes(mod(n.midi, 12))) a += w; } return all ? a / all : 1; }

/** Poner acordes a una melodía conocida, compás a compás. */
export function Harmonize({ ins, song, options, solution, onDone }: { ins: Instrument; song: SongDef; options: string[]; solution: string[]; onDone: () => void }) {
  const s = settings.value, n = solution.length, bars = useMemo(() => barsOf(song).slice(0, n), [song]), beats = (song.beats * 4) / song.beatType, key: Key = { root: mod(song.fifths * 7 + (song.mode === 'menor' ? 9 : 0), 12), minor: song.mode === 'menor' };
  const [pick, setPick] = useState<(string | null)[]>(() => solution.map(() => null)), [checked, setChecked] = useState(false), [playing, setPlaying] = useState(-1), stop = useRef<(() => void) | null>(null);
  const def = useMemo(() => ({ ...song, title: '', composer: '', left: undefined, notes: song.notes.split('|').filter((x) => x.trim()).slice(0, n).join('|') + '|' }), [song]);
  const ok = (i: number) => { const c = pick[i]; if (!c) return false; if (c === solution[i]) return true; const best = Math.max(...options.map((o) => agree(bars[i], readChord(o)!))); return agree(bars[i], readChord(c)!) >= Math.max(0.5, best - 0.12); };
  const all = pick.every(Boolean), right = checked && pick.every((_, i) => ok(i));
  const halt = () => { stop.current?.(); stop.current = null; setPlaying(-1); };
  useEffect(() => () => { stop.current?.(); }, []);
  async function play(list: (string | null)[]) {
    if (stop.current) { halt(); return; }
    const q = 60 / song.tempo, seconds = beats * q;
    try {
      const mel = await playSequence('violin', bars.flatMap((b, i) => b.map((x) => ({ midi: x.midi + (x.midi < 60 ? 12 : 0), at: i * seconds + x.at * q, dur: x.dur * q * 0.96, gain: 0.55 }))), s.a4);
      const beat = beats === 3 ? ['B', 'd', 'd'] : ['B', 'd', 'b', 'd'];
      const acc = await playSequence(ins.sound, list.flatMap((c, i) => (c ? beat.flatMap((k, j) => strokeNotes(ins, shapeOf(ins, readChord(c)!), k).map((m, z) => ({ midi: m, at: i * seconds + j * q + z * 0.012, dur: q * 1.1, gain: k === 'd' ? 0.3 : 0.5 }))) : [])), s.a4);
      const ids = bars.map((_, i) => setTimeout(() => setPlaying(i), i * seconds * 1000 + 60)), last = setTimeout(halt, n * seconds * 1000 + 300);
      stop.current = () => { mel.stop(); acc.stop(); ids.forEach(clearTimeout); clearTimeout(last); };
      setPlaying(0);
    } catch { toast(tr('No pude cargar el sonido.')); }
  }
  return <div class="card stack">
    <MiniScore def={def} scale={40} />
    <div class="harm">{solution.map((_, i) => <div class={`${playing === i ? 'now' : ''} ${checked ? (ok(i) ? 'good' : 'bad') : ''}`}><span class="sm dim">{tr('Compás ')}{i + 1}</span>{options.map((o) => <button class={`btn small ${pick[i] === o ? 'on' : ''}`} aria-pressed={pick[i] === o} onClick={() => { setPick((l) => l.map((x, j) => (j === i ? o : x))); setChecked(false); strum(ins, readChord(o)!); }}>{writeChord(readChord(o)!, key, s.names)}</button>)}</div>)}</div>
    <div class="row"><button class="btn" onClick={() => void play(solution.map(() => null))}><Icon n={playing >= 0 ? 'stop' : 'oir'} />{playing >= 0 ? tr('Parar') : tr('Solo la melodía')}</button><button class="btn" disabled={!pick.some(Boolean)} onClick={() => void play(pick)}><Icon n="play" />{tr('Con mis acordes')}</button><button class={`btn ${all && !right ? 'main' : ''}`} disabled={!all} onClick={() => { setChecked(true); if (pick.every((_, i) => ok(i))) onDone(); }}>{tr('Comprobar')}</button><button class="btn" onClick={() => { setPick([...solution]); setChecked(true); }}>{tr('Ver una solución')}</button></div>
    <div class={`say ${!checked ? 'dim' : right ? 'ok' : 'warn'}`} aria-live="polite">{!checked ? tr('Elige un acorde por compás. Prueba cada uno mientras tarareas la melodía.') : right ? tr('Funciona. Hay más de una respuesta buena: cambia alguno y compara.') : tr('En los compases marcados la melodía se apoya en notas que ese acorde no tiene. Prueba otro.')}</div>
    <p class="sm dim">{tr('Grados: ')}{options.map((o) => tr`${writeChord(readChord(o)!, key, s.names)} es ${degree(readChord(o)!, key)}`).join(', ')}.</p>
  </div>;
}

/** Base en bucle para improvisar encima, con la escala dibujada y las notas del acorde que suena resaltadas. */
export function Jam({ ins, chords: text, scale = 'pentamenor', root, pattern = 'D-DU-UDU', bpm = 80, frets = [0, 5], bars = 1, onDone }: { ins: Instrument; chords: string; scale?: string; root: string; pattern?: string; bpm?: number; frets?: [number, number]; bars?: number; onDone?: () => void }) {
  const s = settings.value, list = useMemo(() => text.split(' ').map((x) => readChord(x)!), [text]), key = useMemo(() => guessKey(list), [list]), home = readChord(root)!.root, sc = SCALES.find((x) => x.id === scale)!, fifths = majorFifths(home) + sc.shift;
  const chords = useMemo(() => list.map((c) => named(ins, c, key)), [list, s.names]), [tempo, setTempo] = useState(bpm), [guide, setGuide] = useState(true), [mic, setMic] = useState(false), [heard, setHeard] = useState<{ t: string; c: string } | null>(null), [count, setCount] = useState({ good: 0, all: 0 });
  const b = useBacking({ ins, chords, pattern, bpm: tempo, bars }, guide), cur = tones(list[b.at]), pcs = sc.steps.map((x) => mod(home + x, 12)), last = useRef(-1), lit = useRef(cur); lit.current = cur;
  useEffect(() => { if (b.bar >= chords.length * bars * 2) onDone?.(); }, [b.bar]);
  useEar(mic, ins, (m) => {
    if (m === null) { last.current = -1; return; }
    const n = Math.round(m); if (n === last.current) return; last.current = n;
    const pc = mod(n, 12), name = nameOf(spell(n, Math.max(-7, Math.min(7, fifths))), { system: s.names }), ch = lit.current.includes(pc), inside = pcs.includes(pc);
    setHeard(ch ? { t: tr`${name}: nota del acorde. Buen lugar para quedarte.`, c: 'ok' } : inside ? { t: tr`${name}: está en la escala. Úsala de paso.`, c: 'info' } : { t: tr`${name}: fuera de la escala. Muévete un traste y se arregla.`, c: 'warn' });
    setCount((c) => ({ good: c.good + (ch || inside ? 1 : 0), all: c.all + 1 }));
  });
  const marks: Mark[] = ins.strings.flatMap((o, string) => Array.from({ length: frets[1] - frets[0] + 1 }, (_, i) => frets[0] + i).filter((f) => pcs.includes(mod(o + f, 12))).map((fret) => { const pc = mod(o + fret, 12); return { string, fret, kind: b.on && cur.includes(pc) ? 'bien' as const : pc === home ? 'raiz' as const : 'escala' as const }; }));
  return <div class="card stack">
    <div class="chips big">{chords.map((c, k) => <span class={b.on && !b.counting && k === b.at ? 'on' : ''}>{c.name}</span>)}</div>
    <Fingerboard ins={ins} frets={Math.max(5, frets[1])} fifths={Math.max(-7, Math.min(7, fifths))} marks={marks} names={false} />
    <p class="sm dim">{tr`Dorado: ${nameOf(spell(60 + home, Math.max(-7, Math.min(7, fifths))), { system: s.names })}, la nota de reposo. `}{b.on ? tr('Verde: notas del acorde que suena ahora.') : tr('Al sonar la base, las notas del acorde se ponen verdes.')}</p>
    <div class="row"><button class="btn main" onClick={() => void b.start()}><Icon n={b.on ? 'stop' : 'play'} />{b.on ? tr('Parar') : tr('Poner la base')}</button><button class={`btn ${guide ? 'on' : ''}`} aria-pressed={guide} onClick={() => setGuide(!guide)}><Icon n="oir" />{tr('Acordes')}</button><button class={`btn ${mic ? 'on' : ''}`} aria-pressed={mic} onClick={() => { setMic(!mic); setHeard(null); setCount({ good: 0, all: 0 }); }}><Icon n="mic" />{tr('Escucharme')}</button>
      <label class="speed grow"><input type="range" min="50" max="150" value={tempo} aria-label={tr('Velocidad')} onInput={(e) => setTempo(Number(e.currentTarget.value))} /><output>{tempo}</output></label></div>
    {mic && <div class={`say ${heard?.c ?? 'dim'}`} aria-live="off">{heard?.t ?? tr('Te escucho… Usa audífonos para que no se mezcle con la base.')}</div>}
    {mic && count.all > 5 && <p class="sm dim">{Math.round((count.good / count.all) * 100)}{tr(' % de tus notas están en la escala.')}</p>}
  </div>;
}

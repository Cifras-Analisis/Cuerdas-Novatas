// Cambia los acordes de una canción al tono que le queda bien a quien la canta.
import { useMemo, useState } from 'preact/hooks';
import { ChordDiagram } from './ChordDiagram';
import { Strum } from './Strum';
import { Icon, Seg, toast } from './ui';
import { noteText, RangeBars, RangeFinder } from './Voice';
import { capos, chordsIn, degree, distance, fitVoice, guessKey, keyText, moveChord, moveText, shapeOf, unique, writeChord, type Key, type Span } from '../core/harmony';
import { instrument } from '../core/instruments';
import { mod } from '../core/music';
import { set, settings } from '../core/store';
import { tr } from '../i18n';

const VOICES: [string, Span][] = [[tr('Voz grave de hombre'), { lo: 41, hi: 60 }], [tr('Voz media de hombre'), { lo: 45, hi: 65 }], [tr('Voz aguda de hombre'), { lo: 48, hi: 69 }], [tr('Voz grave de mujer'), { lo: 53, hi: 72 }], [tr('Voz media de mujer'), { lo: 57, hi: 76 }], [tr('Voz aguda de mujer'), { lo: 60, hi: 81 }]];
export interface SongChords { title?: string; text: string; /** alcance de la melodía, si se conoce */ span?: Span | null; pattern?: string; bpm?: number }
const semisText = (n: number) => (n === 0 ? tr('Tono original') : `${n > 0 ? tr('Subir') : tr('Bajar')} ${distance(n)}`);

/** Lista de cantantes guardados, para no medir cada vez. */
function Singer({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const list = settings.value.voices, v = list[value], [adding, setAdding] = useState(false), [name, setName] = useState('');
  const put = (span: Span) => set({ voices: list.map((x, i) => (i === value ? { ...x, ...span } : x)) });
  const add = (span: Span | null, n = name.trim() || (list.length ? tr`Voz ${list.length + 1}` : tr('Mi voz'))) => { set({ voices: [...list, { name: n, ...(span ?? { lo: 50, hi: 69 }) }] }); onChange(list.length); setAdding(false); setName(''); };
  if (!list.length || adding) return <div class="stack">
    <label class="field"><span>{tr('¿Quién canta?')}</span><input type="text" placeholder={list.length ? tr('Nombre de quien canta') : tr('Mi voz')} value={name} onInput={(e) => setName(e.currentTarget.value)} /></label>
    <RangeFinder value={null} name={name.trim() || tr('Voz')} onChange={(s) => add(s)} />
    <details><summary class="sm">{tr('Sin micrófono: elegir una voz parecida')}</summary><div class="answers" style="margin-top:10px">{VOICES.map(([t, s]) => <button class="btn small" onClick={() => add(s, name.trim() || t)}>{t}</button>)}</div></details>
    {adding && <div><button class="btn small" onClick={() => setAdding(false)}>{tr('Cancelar')}</button></div>}
  </div>;
  return <div class="stack">
    <div class="row">{list.length > 1 || v ? <Seg label={tr('Quién canta')} value={String(value)} options={list.map((x, i) => [String(i), x.name] as [string, string])} onChange={(i) => onChange(Number(i))} /> : null}<button class="btn small" onClick={() => setAdding(true)}><Icon n="mas" />{tr('Otra persona')}</button>{list.length > 1 && <button class="btn small icon" aria-label={tr`Quitar a ${v?.name}`} onClick={() => { set({ voices: list.filter((_, i) => i !== value) }); onChange(0); }}><Icon n="borrar" /></button>}</div>
    {v && <RangeFinder key={value} value={v} name={v.name} onChange={put} />}
  </div>;
}

/** Acordes en el tono elegido: nombres, diagramas, capo y acompañamiento para probar. */
export function KeyResult({ text, semis, onSemis, pattern = 'D-DU-UDU', bpm = 80, copy = true }: { text: string; semis: number; onSemis: (n: number) => void; pattern?: string; bpm?: number; copy?: boolean }) {
  const s = settings.value, mine = instrument(s.instrument), ins = mine.family === 'traste' && mine.strings.length >= 4 ? mine : instrument('guitarra');
  const list = useMemo(() => chordsIn(text), [text]), key = useMemo(() => guessKey(list), [list]), now: Key = { ...key, root: mod(key.root + semis, 12) };
  const target = list.map((c) => moveChord(c, semis)), options = capos(target, ins), open = options.find((x) => x.fret === 0)!, best = options[0].fret && options[0].cost < open.cost - 0.35 ? options[0] : null;
  const [capo, setCapo] = useState<number | null>(null), fret = capo ?? best?.fret ?? 0, played = unique(target).map((c) => moveChord(c, -fret)), shapeKey: Key = { ...now, root: mod(now.root - fret, 12) };
  const seq = target.map((c) => moveChord(c, -fret)).filter((c, i, a) => !i || c.root !== a[i - 1].root || c.suffix !== a[i - 1].suffix).slice(0, 8);
  const out = moveText(text, semis - fret, key, s.names);
  return <div class="stack" style="gap:18px">
    <div class="row between"><div><span class="sm dim">{semisText(semis)}</span><h3 style="font-size:1.6rem">{keyText(now, s.names)}</h3></div><div class="row tight"><button class="btn icon" aria-label={tr('Bajar un semitono')} disabled={semis <= -6} onClick={() => onSemis(semis - 1)}><Icon n="menos" /></button><b class="num" style="min-width:2.4em;text-align:center">{semis > 0 ? `+${semis}` : semis}</b><button class="btn icon" aria-label={tr('Subir un semitono')} disabled={semis >= 6} onClick={() => onSemis(semis + 1)}><Icon n="mas" /></button></div></div>
    <div class="table"><table class="chords"><thead><tr><th>{tr('Original')}</th>{unique(list).map((c) => <td>{writeChord(c, key, s.names)}</td>)}</tr></thead><tbody><tr><th>{tr('Nuevo')}</th>{unique(target).map((c) => <td><b>{writeChord(c, now, s.names)}</b></td>)}</tr>{fret > 0 && <tr><th>{tr`Con capo en ${fret}, toca`}</th>{played.map((c) => <td><b class="ok">{writeChord(c, shapeKey, s.names)}</b></td>)}</tr>}<tr class="dim"><th>{tr('Grado')}</th>{unique(list).map((c) => <td>{degree(c, key)}</td>)}</tr></tbody></table></div>
    <div class="field"><span>{tr('Capo')}</span><div class="row">{[...options].sort((a, b) => a.fret - b.fret).map((o) => <button class={`btn small ${o.fret === fret ? 'on' : ''}`} aria-pressed={o.fret === fret} onClick={() => setCapo(o.fret)}>{o.fret ? tr`Traste ${o.fret}` : tr('Sin capo')}{o.fret === options[0].fret ? tr(' · más fácil') : ''}</button>)}</div></div>
    <div class="row" style="gap:14px;align-items:flex-start">{played.map((c) => <ChordDiagram ins={ins} shape={shapeOf(ins, c)} title={writeChord(c, shapeKey, s.names)} size={118} />)}</div>
    {seq.length > 0 && <><Strum key={`${semis}/${fret}/${text.length}`} ins={ins} capo={fret} chords={seq.map((c) => ({ name: writeChord(c, shapeKey, s.names), shape: shapeOf(ins, c) }))} pattern={pattern} bpm={bpm} small /><p class="sm dim">{tr`Suena en el tono nuevo${fret ? tr`, como si pusieras el capo en el traste ${fret}` : ''}. Canta encima para comprobarlo.`}</p></>}
    {copy && /\n|\S{2,}.*\S{2,}/.test(text) && <><b>{fret ? tr`Con las posiciones para el capo en el traste ${fret}` : tr('En el tono nuevo')}</b><pre class="sheet">{out}</pre><div class="row"><button class="btn" onClick={() => void navigator.clipboard.writeText(`${keyText(now, s.names)}${fret ? tr`, capo en ${fret}` : ''}\n\n${out}`).then(() => toast(tr('Copiado.')), () => toast(tr('No pude copiarlo. Selecciona el texto y cópialo.')))}><Icon n="bajar" />{tr('Copiar en el tono nuevo')}</button></div></>}
  </div>;
}

export function KeyFit({ song, fixedText = false }: { song?: SongChords; /** los acordes no se editan */ fixedText?: boolean }) {
  const [text, setText] = useState(song?.text ?? ''), [span, setSpan] = useState<Span | null>(song?.span ?? null), [who, setWho] = useState(0), [semis, setSemis] = useState(0), [touched, setTouched] = useState(false);
  const voice = settings.value.voices[who], list = useMemo(() => chordsIn(text), [text]);
  const fits = useMemo(() => (span && voice ? fitVoice(span, voice) : []), [span, voice?.lo, voice?.hi]), best = fits[0];
  const home = useMemo(() => guessKey(list), [list]);
  const shown = touched || !best ? semis : best.semis, cur = fits.find((f) => f.semis === shown);
  const pick = (n: number) => { setSemis(n); setTouched(true); };
  const word = (f: (typeof fits)[number]) => f.above < 0 && f.below < 0 ? tr('La canción abarca más que esta voz.') : f.above < 0 ? tr`Arriba faltan ${distance(f.above)}.` : f.below < 0 ? tr`Abajo faltan ${distance(f.below)}.` : f.above < 2 ? tr('Cabe, pero justo arriba: puede cansar.') : tr('Cabe con holgura.');
  return <div class="stack lg">
    <section class="card stack"><h2>{tr('1. Quién canta')}</h2><Singer value={Math.min(who, Math.max(0, settings.value.voices.length - 1))} onChange={(i) => { setWho(i); setTouched(false); }} /></section>
    <section class="card stack"><h2>{tr('2. La canción')}</h2>
      {fixedText ? <p class="big"><b>{text}</b></p> : <label class="field"><span>{tr('Acordes, con o sin letra')}</span><textarea rows={6} spellcheck={false} placeholder={tr('G   D   Em   C\n\nPuedes pegar la letra con los acordes encima.\nTambién valen Do, Rem, Sol7…')} value={text} onInput={(e) => { setText(e.currentTarget.value); setTouched(false); setSemis(0); }} /><small>{list.length ? tr`Encontré ${unique(list).length} acordes. Parece estar en ${keyText(guessKey(list), settings.value.names)}.` : tr('Escribe los acordes que ya sabes.')}</small></label>}
      <div class="stack"><b>{tr('¿Entre qué notas se mueve la melodía?')}</b><p class="sm dim">{tr('Canta o toca la parte más grave y la más aguda de la canción, en el tono de esos acordes. Suele bastar el comienzo de la estrofa y lo más alto del coro.')}</p><RangeFinder value={span} name={tr('Canción')} hint={tr('Canta el punto más bajo y el más alto de la canción.')} onChange={(s) => { setSpan(s); setTouched(false); }} /></div></section>
    {list.length > 0 && <section class="card stack"><h2>{tr('3. Tu tono')}</h2>
      {best && span && voice ? <><p class="big">{best.above < 0 || best.below < 0 ? tr`Ningún tono la hace caber entera para ${voice.name}. El más cercano: ` : ''}<b>{best.semis === 0 ? tr('Está bien en el tono original') : `${semisText(best.semis)}`}</b>{best.octave ? tr`, cantando la melodía una octava ${best.octave < 0 ? tr('más abajo') : tr('más arriba')}` : ''}.</p>
        <RangeBars rows={[{ name: voice.name, span: voice, kind: 'voz' }, { name: 'Original', span, kind: 'cancion' }, { name: 'Nuevo', span: cur ? { lo: span.lo + cur.semis + cur.octave, hi: span.hi + cur.semis + cur.octave } : span, kind: 'nueva' }]} />
        {cur && <p class={cur.above < 0 || cur.below < 0 ? 'warn' : 'ok'}><b>{word(cur)}</b>{tr` Lo más agudo queda en ${noteText(span.hi + cur.semis + cur.octave)}.`}</p>}
        <div class="field"><span>{tr('Tonos que le quedan bien')}</span><div class="row">{fits.filter((f) => f.above >= 0 && f.below >= 0).concat(best.above < 0 || best.below < 0 ? [best] : []).slice(0, 5).map((f) => <button class={`btn small ${f.semis === shown ? 'on' : ''}`} aria-pressed={f.semis === shown} onClick={() => pick(f.semis)}>{keyText({ ...home, root: mod(home.root + f.semis, 12) }, settings.value.names)}{f.semis ? ` (${f.semis > 0 ? '+' : ''}${f.semis})` : tr(' (original)')}</button>)}</div></div>
        {touched && shown !== best.semis && <div><button class="btn small" onClick={() => setTouched(false)}>{tr('Volver al recomendado')}</button></div>}</>
        : <p class="dim">{tr('Con la voz y el alcance de la canción te digo cuánto moverla. Mientras tanto puedes probar tonos a mano.')}</p>}
      <KeyResult text={text} semis={shown} onSemis={pick} pattern={song?.pattern} bpm={song?.bpm} copy={!fixedText} /></section>}
  </div>;
}

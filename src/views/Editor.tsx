import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ScoreView } from '../components/ScoreView';
import { BackIcon, Field, Icon, Modal, Opening, toast, useAsync } from '../components/ui';
import { playNote } from '../core/audio';
import { instrument } from '../core/instruments';
import { keyName, nameOf } from '../core/music';
import { timeline } from '../core/player';
import { insertAfter, movePitch, readScore, removeNote, setDuration, setComposer, setKey, setTempo, setTime, setTitle, toRest, transpose, xmlOf, type NoteEv, type Score } from '../core/score';
import { getPiece, photosOf, savePiece, settings, type Piece } from '../core/store';
import { tr } from '../i18n';

const FIG: [string, string][] = [['whole', tr('Redonda')], ['half', tr('Blanca')], ['quarter', tr('Negra')], ['eighth', tr('Corchea')], ['16th', tr('Semicorchea')], ['32nd', tr('Fusa')]];
const Q: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125 };

export function Editor({ id }: { id: string }) {
  const [error, setError] = useState(''), piece = useAsync(async () => { const p = await getPiece(id); if (!p) throw new Error(tr('Esa partitura ya no está en la biblioteca.')); return p; }, [id], (e) => setError(e.message));
  return piece ? <Desk piece={piece} /> : <Opening error={error} />;
}

function Desk({ piece }: { piece: Piece }) {
  const [score, setScore] = useState<Score>(() => readScore(piece.xml));
  const [sel, setSel] = useState<string | null>(null), [more, setMore] = useState(false);
  const undo = useRef<string[]>([]), scroller = useRef<HTMLDivElement>(null), photoBox = useRef<HTMLDivElement>(null);
  const s = settings.value, ins = instrument(s.instrument);
  const line = useMemo(() => timeline(score), [score]);
  const photos = photosOf(piece), [sheet, setSheet] = useState(0);
  const url = useMemo(() => (photos[sheet] ? URL.createObjectURL(photos[sheet]) : null), [piece, sheet]);
  const [size, setSize] = useState<[number, number] | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const note = sel ? score.notes.find((n) => n.ids.includes(sel)) : undefined;
  const odd = score.measures.filter((m) => m.odd);
  const save = (x: Score, review = piece.review) => { Object.assign(piece, { xml: xmlOf(x), title: x.title, composer: x.composer, review }); return savePiece(piece); };

  function change(fn: (x: Score) => string | void) {
    undo.current.push(xmlOf(score)); if (undo.current.length > 60) undo.current.shift();
    const next = fn(score);
    const x = readScore(xmlOf(score));
    setScore(x); void save(x);
    if (typeof next === 'string') setSel(next);
  }
  const back = () => { const x = undo.current.pop(); if (x) { const r = readScore(x); setScore(r); void save(r); } };
  const step = (d: number) => { const i = score.notes.findIndex((n) => n.id === note?.id); const n = score.notes[Math.max(0, Math.min(score.notes.length - 1, i + d))]; if (n) pick(n); };
  function pick(n: NoteEv) {
    setSel(n.id); void playNote(ins.sound, n.midi, { dur: 0.7, a4: s.a4, gain: 0.6 });
    if (n.photo) { if (n.photo[2] !== sheet && photos[n.photo[2]]) { setSize(null); setSheet(n.photo[2]); } else follow(n); }
  }
  /** Lleva la foto al mismo punto. */
  function follow(n?: NoteEv) {
    const b = photoBox.current;
    if (b && n?.photo && n.photo[2] === sheet && size) { const k = b.scrollWidth / size[0]; b.scrollTo({ left: n.photo[0] * k - b.clientWidth / 2, top: n.photo[1] * k - b.clientHeight / 2, behavior: 'smooth' }); }
  }
  useEffect(() => { follow(note); }, [size]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,select,textarea,.modal')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); back(); return; }
      if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
      else if (note && e.key === 'ArrowUp') { e.preventDefault(); change((x) => movePitch(x, note.id, 1, 'paso')); }
      else if (note && e.key === 'ArrowDown') { e.preventDefault(); change((x) => movePitch(x, note.id, -1, 'paso')); }
      else if (note && e.key === 'Delete') change((x) => toRest(x, note.id));
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  });
  const type = note && (FIG.map(([t]) => t).find((t) => Math.abs(Q[t] - note.dur) < 0.01 || Math.abs(Q[t] * 1.5 - note.dur) < 0.01) ?? ''), dotted = !!(type && note && Math.abs(Q[type] * 1.5 - note.dur) < 0.01);
  return <div class="practice" style="grid-template-rows:auto minmax(0,1fr) auto">
    <header class="ptop"><BackIcon to="tocar" /><div class="grow" style="min-width:0"><h2>{score.title}</h2><p class="sm dim one">{odd.length ? <span class="warn">{tr`Revisa ${odd.length === 1 ? tr('el compás') : tr('los compases')} `}{odd.slice(0, 8).map((m) => m.label).join(', ')}{odd.length > 8 ? '…' : ''}{tr`: no ${odd.length === 1 ? tr('suma') : tr('suman')} lo que marca el compás.`}</span> : tr('Todos los compases suman bien.')}</p></div>
      <button class="btn icon" onClick={back} disabled={!undo.current.length} aria-label={tr('Deshacer')} title={tr('Deshacer')}><Icon n="bucle" /></button><button class="btn small" onClick={() => setMore(true)}><Icon n="ajustes" /><span class="hide-sm">{tr('Partitura')}</span></button>
      <button class="btn main small" onClick={() => { void save(score, false).then(() => { location.hash = `#/practicar/pieza:${piece.id}`; }); }}><Icon n="play" />{tr('Tocar')}</button></header>
    <div style={`display:grid;min-height:0;${url ? (innerWidth > 900 ? 'grid-template-columns:1fr 1.25fr' : 'grid-template-rows:minmax(120px,.7fr) 1fr') : ''}`}>
      {url && <div style="position:relative;min-height:0;min-width:0;display:grid"><div ref={photoBox} style="overflow:auto;background:#1b1710;position:relative"><div style="position:relative;width:max(100%,900px)"><img src={url} alt={tr('Foto original')} style="width:100%;display:block" onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />{note?.photo && note.photo[2] === sheet && size && <span style={`position:absolute;left:${(note.photo[0] / size[0]) * 100}%;top:${(note.photo[1] / size[1]) * 100}%;width:34px;height:34px;margin:-17px;border:3px solid #d8741a;border-radius:50%;pointer-events:none`} />}</div></div>{photos.length > 1 && <div class="sheets"><button class="btn small icon" disabled={sheet === 0} aria-label={tr('Hoja anterior')} onClick={() => { setSize(null); setSheet(sheet - 1); }}><Icon n="atras" /></button><span>{tr`Hoja ${sheet + 1} de `}{photos.length}</span><button class="btn small icon" disabled={sheet === photos.length - 1} aria-label={tr('Hoja siguiente')} onClick={() => { setSize(null); setSheet(sheet + 1); }}><Icon n="sigue" /></button></div>}</div>}
      <div class="pscore" ref={scroller}><ScoreView score={score} line={line} ins={ins} fingers={new Map()} names={s.labels} scale={s.scoreScale} selected={sel} onNote={pick} scroller={scroller} /></div>
    </div>
    <footer class="ptransport">{note ? <>
      <b class="big" style="min-width:3.2em">{nameOf(note.written, { system: s.names, octave: true })}</b>
      <div class="row tight"><button class="btn small" onClick={() => change((x) => movePitch(x, note.id, 1, 'paso'))} aria-label={tr('Subir una línea o espacio')}>↑</button><button class="btn small" onClick={() => change((x) => movePitch(x, note.id, -1, 'paso'))} aria-label={tr('Bajar una línea o espacio')}>↓</button><button class="btn small" onClick={() => change((x) => movePitch(x, note.id, -1, 'semitono'))} aria-label={tr('Bajar un semitono')}>♭</button><button class="btn small" onClick={() => change((x) => movePitch(x, note.id, 1, 'semitono'))} aria-label={tr('Subir un semitono')}>♯</button></div>
      <select aria-label={tr('Figura')} style="width:auto" value={type} onChange={(e) => { const v = e.currentTarget.value; change((x) => setDuration(x, note.id, v, dotted ? 1 : 0)); }}>{!type && <option value="">{tr('Otra')}</option>}{FIG.map(([v, t]) => <option value={v}>{t}</option>)}</select>
      <button class={`btn small ${dotted ? 'on' : ''}`} aria-pressed={dotted} disabled={!type} onClick={() => change((x) => setDuration(x, note.id, type!, dotted ? 0 : 1))}>{tr('Puntillo')}</button>
      <button class="btn small" onClick={() => change((x) => insertAfter(x, note.ids[note.ids.length - 1]))}><Icon n="mas" />{tr('Nota')}</button><button class="btn small" onClick={() => change((x) => toRest(x, note.id))}>{tr('Silencio')}</button><button class="btn small danger" onClick={() => { change((x) => removeNote(x, note.id)); setSel(null); }}><Icon n="borrar" />{tr('Quitar')}</button>
    </> : <p class="dim">{piece.review ? tr('Compara con la foto. Toca una nota para ver dónde se leyó y corregirla.') : tr('Toca una nota para corregirla.')}</p>}</footer>
    {more && <Modal title={tr('Datos de la partitura')} onClose={() => setMore(false)}>
      <Field label={tr('Título')}><input type="text" value={score.title} onChange={(e) => { const v = e.currentTarget.value.trim(); if (v) change((x) => setTitle(x, v)); }} /></Field>
      <Field label={tr('Autor')}><input type="text" value={score.composer} onChange={(e) => { const v = e.currentTarget.value.trim(); change((x) => setComposer(x, v)); }} /></Field>
      <Field label={tr('Armadura')} hint={tr('Cambia las notas que no llevan alteración escrita.')}><select value={score.measures[0]?.fifths ?? 0} onChange={(e) => { const v = Number(e.currentTarget.value); change((x) => setKey(x, v)); }}>{Array.from({ length: 15 }, (_, i) => i - 7).map((f) => <option value={f}>{f === 0 ? tr('Sin alteraciones') : `${Math.abs(f)} ${f > 0 ? (f === 1 ? tr('sostenido') : tr('sostenidos')) : f === -1 ? tr('bemol') : tr('bemoles')}`} ({keyName(f, s.names)} o {keyName(f, s.names, true)})</option>)}</select></Field>
      <Field label={tr('Compás¦tipo')}><select value={`${score.measures[0]?.beats}/${score.measures[0]?.beatType}`} onChange={(e) => { const [a, b] = e.currentTarget.value.split('/').map(Number); change((x) => setTime(x, a, b)); }}>{[...new Set([`${score.measures[0]?.beats}/${score.measures[0]?.beatType}`, '2/4', '3/4', '4/4', '2/2', '5/4', '3/8', '6/8', '9/8', '12/8'])].map((t) => <option>{t}</option>)}</select></Field>
      <Field label={tr('Velocidad (negras por minuto)')}><input type="number" min="20" max="260" value={Math.round(score.tempo)} onChange={(e) => { const v = Number(e.currentTarget.value); if (v >= 20 && v <= 260) change((x) => setTempo(x, v)); }} /></Field>
      <div class="field"><span>{tr('Transponer')}</span><div class="row">{[[-12, tr('Octava abajo')], [-1, tr('− Semitono')], [1, tr('+ Semitono')], [12, tr('Octava arriba')]].map(([d, t]) => <button class="btn small" onClick={() => { change((x) => transpose(x, d as number)); toast(tr('Partitura transpuesta.')); }}>{t}</button>)}</div></div>
      <div class="field"><span>{tr('Más hojas')}</span><div><a class="btn small" href={`#/foto/${piece.id}`}><Icon n="mas" />{tr('Agregar otra hoja al final')}</a></div></div>
    </Modal>}
  </div>;
}

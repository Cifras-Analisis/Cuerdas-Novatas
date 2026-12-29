import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from '../components/ChordDiagram';
import { BackIcon, Field, Head, Icon, Opening, Seg, toast, useAsync } from '../components/ui';
import { abcToXml, isAbc } from '../core/abc';
import { cleanXml, importFile, openTab, type TabSource } from '../core/files';
import { gpXml } from '../core/gp';
import { chordsIn, guessKey, keyText, moveText, shapeOf, unique, writeChord, type Chord } from '../core/harmony';
import { instrument, INSTRUMENTS, strums } from '../core/instruments';
import { mod } from '../core/music';
import { isAndroid, keepAwake, openLink, pickFile } from '../core/platform';
import { getPiece, newId, savePiece, set, settings } from '../core/store';
import { readTabs, tabToXml, type Tab } from '../core/tab';
import { layout } from '../core/tabtext';
import { fitting, tabSource } from './exercise';
import { low, tr } from '../i18n';

export const TAB_FILES = '.txt,.tab,.crd,.abc,.gp3,.gp4,.gp5,.gpx,.gp,text/plain';
export const TAB_SITES: [string, (q: string) => string][] = [
  ['LaCuerda', (q) => `https://acordes.lacuerda.net/busca.php?exp=${q}`],
  ['Ultimate Guitar', (q) => `https://www.ultimate-guitar.com/search.php?search_type=title&value=${q}`],
];
const TIMES = ['4/4', '3/4', '2/4', '6/8', '12/8', '5/4', '2/2'];

/** Para qué instrumento está escrita una afinación. */
function owner(strings: number[]): string {
  const up = [...strings].reverse(), near = INSTRUMENTS.filter((i) => i.strings.length === up.length && i.id !== 'contrabajo' && i.id !== 'tiple').map((i) => ({ i, d: i.strings.reduce((a, m, k) => a + Math.abs(m - up[k]), 0) })).sort((a, b) => a.d - b.d)[0];
  return near && near.d <= 14 ? (near.i.id === 'violin' ? tr('violín o mandolina') : low(near.i.name)) : tr`un instrumento de ${strings.length} cuerdas`;
}
/** Abre lo que haya elegido el usuario. Devuelve false si no es tablatura. */
export async function takeTab(f: File): Promise<boolean> {
  const t = await openTab(f);
  if (!t) return false;
  tabSource.value = t; location.hash = '#/tablatura';
  return true;
}

/** Pegar o abrir una tablatura y decidir qué hacer con ella. */
export function TabImport() {
  const src = tabSource.value, s = settings.value, ins = instrument(s.instrument);
  const [text, setText] = useState(src?.text ?? ''), [busy, setBusy] = useState(false), [q, setQ] = useState('');
  useEffect(() => { if (src?.text !== undefined) setText(src.text); }, [src]);
  async function open() {
    const f = await pickFile(TAB_FILES);
    if (!f) return;
    setBusy(true);
    try {
      const t = await openTab(f);
      if (t) { tabSource.value = t; setText(t.text ?? ''); return; }
      const r = await importFile(f), id = newId();
      await savePiece({ id, ...r, source: 'archivo', added: Date.now() }); location.hash = `#/practicar/pieza:${id}`;
    } catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }
  const go = (u: (q: string) => string) => openLink(u(encodeURIComponent(q.trim())));
  return <div class="view" style="max-width:860px"><Head title={tr('Tablaturas y acordes')} back="#/tocar">{tr('Pega una tablatura o abre un archivo. Puedes leerla tal cual o pasarla a partitura.')}</Head><div class="stack lg">
    {!src?.gp && <section class="card stack"><h3>{tr('Buscar en internet')}</h3>
      <input type="search" placeholder={tr('Canción o artista')} aria-label={tr('Canción o artista')} value={q} onInput={(e) => setQ(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) go(TAB_SITES[0][1]); }} />
      <div class="row">{TAB_SITES.map(([n, u]) => <button class="btn" disabled={!q.trim()} onClick={() => go(u)}><Icon n="web" />{n}</button>)}</div>
      <p class="sm dim">{tr`Se abre en tu navegador, no aquí. Selecciona la tablatura o los acordes, cópialos y pégalos abajo${isAndroid() ? tr(', o toca Compartir y elige Cuerdas Novatas') : ''}. No hace falta crear una cuenta ni descargar programas.`}</p></section>}
    <section class="card stack">
      {src?.gp ? <div class="row between"><h3>{src.name}</h3><button class="btn small" onClick={() => { tabSource.value = null; setText(''); }}>{tr('Abrir otra cosa')}</button></div>
        : <><Field label={tr('Pega aquí la tablatura, los acordes o la melodía en ABC')}><textarea class="mono" rows={10} spellcheck={false} maxLength={200000} placeholder={'e|-------0-------|\nB|-----1---1-----|\nG|---0-------0---|\nD|-2-------------|\nA|-3-------------|\nE|---------------|'} value={text} onInput={(e) => setText(e.currentTarget.value)} /></Field>
          <div class="row"><button class="btn" disabled={busy} onClick={() => void open()}><Icon n="abrir" />{busy ? tr('Abriendo…') : tr('Abrir un archivo')}</button><span class="sm dim">{tr('Guitar Pro, texto o ABC.')}</span></div></>}
    </section>
    {src?.gp ? <FromGp src={src} /> : text.trim() && <FromText key={src?.name} text={text} name={src?.name ?? ''} />}
    <p class="sm dim">{tr('Lo que pegas o abres se queda en tu equipo. La app lo lee como texto: no ejecuta nada de lo que traiga. Las canciones pertenecen a sus autores; úsalas para tu estudio.')}{ins.family === 'teclado' || ins.family === 'voz' ? tr` En ${low(ins.name)} se muestran como partitura.` : ''}</p>
  </div></div>;
}

function FromGp({ src }: { src: TabSource }) {
  const f = src.gp!, [at, setAt] = useState(0), t = f.tracks[at], [title, setTitle] = useState(f.title || src.name), [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try { const r = cleanXml(gpXml(f, t, title), { name: src.name, tidy: true }), id = newId(); await savePiece({ id, ...r, source: 'archivo', added: Date.now() }); set({ sheet: 'ambas' }); tabSource.value = null; location.hash = `#/practicar/pieza:${id}`; }
    catch (e) { toast((e as Error).message); setBusy(false); }
  }
  return <section class="card stack"><p>{tr('Trae el ritmo exacto. Elige qué parte quieres tocar.')}</p>
    <Field label={tr('Título')}><input type="text" value={title} maxLength={120} onInput={(e) => setTitle(e.currentTarget.value)} /></Field>
    <div class="list">{f.tracks.map((x, i) => <button class="item" aria-pressed={i === at} onClick={() => setAt(i)}><div class="t"><b>{x.name}</b><span>{[x.strings.length ? tr`Para ${owner(x.strings)}` : tr('Sin cuerdas'), tr`${x.notes} notas`, tr`${x.bars.length} compases`, x.capo ? tr`cejilla en ${x.capo}` : ''].filter(Boolean).join(', ')}</span></div>{i === at && <Icon n="ok" />}</button>)}</div>
    <div><button class="btn main" disabled={busy} onClick={() => void save()}><Icon n="tocar" />{busy ? tr('Preparando…') : tr('Abrir para tocar')}</button></div></section>;
}

function FromText({ text, name }: { text: string; name: string }) {
  const s = settings.value, ins = instrument(s.instrument), abc = isAbc(text);
  const read = useMemo(() => { try { return { tabs: abc ? [] : readTabs(text, ins), chords: abc ? [] : unique(chordsIn(text)), error: '' }; } catch (e) { return { tabs: [] as Tab[], chords: [] as Chord[], error: (e as Error).message }; } }, [text, ins, abc]);
  const [which, setWhich] = useState(0), tab = read.tabs[which] ?? read.tabs[0], [title, setTitle] = useState(''), [time, setTime] = useState(''), [tempo, setTempo] = useState(0), [busy, setBusy] = useState(false);
  const shown = title || tab?.title || name, meter = time || (tab ? `${tab.beats}/${tab.beatType}` : '4/4'), bpm = tempo || tab?.tempo || 90, notes = tab?.bars.reduce((a, b) => a + b.events.length, 0) ?? 0;
  async function save(kind: 'leer' | 'partitura') {
    setBusy(true);
    try {
      const id = newId(), [beats, beatType] = meter.split('/').map(Number);
      const r = abc ? cleanXml(abcToXml(text).xml, { tidy: true }) : kind === 'partitura' ? cleanXml(tabToXml(tab, { title: shown, beats, beatType, tempo: bpm }), { tidy: true }) : { xml: '', title: shown || (read.chords.length ? tr('Acordes') : tr('Tablatura')), composer: '' };
      await savePiece({ id, ...r, text, source: 'archivo', added: Date.now() });
      if (kind === 'partitura' && !abc) set({ sheet: 'ambas' });
      tabSource.value = null; location.hash = kind === 'leer' ? `#/leer/${id}` : `#/practicar/pieza:${id}`;
    } catch (e) { toast((e as Error).message); setBusy(false); }
  }
  if (read.error) return <p class="note">{read.error}</p>;
  if (abc) return <section class="card stack"><h3>{tr('Es una melodía en ABC')}</h3><p>{tr('Trae las notas y el ritmo, así que se abre como partitura.')}</p><div><button class="btn main" disabled={busy} onClick={() => void save('partitura')}><Icon n="tocar" />{tr('Abrir para tocar')}</button></div></section>;
  const page = /^\s*(https:\/\/\S+)\s*$/.exec(text)?.[1];
  if (page) return <div class="note stack"><p>{tr('Esto es solo el enlace de la página, no la tablatura. Ábrela en tu navegador, selecciona el texto de la tablatura y cópialo o compártelo.')}</p><div><button class="btn" onClick={() => openLink(page)}><Icon n="web" />{tr('Abrir la página')}</button></div></div>;
  if (!tab && !read.chords.length) return <p class="note">{tr('Todavía no encuentro una tablatura ni acordes en este texto. Una tablatura tiene una línea por cuerda, con guiones y números; copia también las barras del principio.')}</p>;
  return <section class="card stack"><h3>{tab ? tr`Encontré una tablatura para ${owner(tab.tuning)}` : tr('Encontré una canción con acordes')}</h3>
    <p class="dim">{[tab && `${tab.bars.length} ${tab.bars.length === 1 ? tr('compás') : tr('compases')}, ${notes} ${notes === 1 ? tr('nota o acorde') : tr('notas y acordes')}`, tab?.capo ? tr`Cejilla en el traste ${tab.capo}` : '', read.chords.length ? tr`Acordes: ${read.chords.slice(0, 8).map((c) => writeChord(c, guessKey(read.chords), s.names)).join(', ')}` : ''].filter(Boolean).join('. ')}.</p>
    {read.tabs.length > 1 && <Field label={tr('El texto trae varias')}><Seg label={tr('Tablatura')} value={which} options={read.tabs.map((t, i) => [i, tr`${t.tuning.length} cuerdas`] as [number, string])} onChange={setWhich} /></Field>}
    <Field label={tr('Título')}><input type="text" value={shown} maxLength={120} placeholder={tr('Nombre de la canción')} onInput={(e) => setTitle(e.currentTarget.value)} /></Field>
    {tab && <><div class="row" style="gap:18px;align-items:flex-end"><Field label={tr('Compás¦tipo')}><select value={meter} onChange={(e) => setTime(e.currentTarget.value)}>{[...new Set([...TIMES, meter])].map((t) => <option value={t}>{t}</option>)}</select></Field><Field label={tr('Negras por minuto')}><input type="number" min="30" max="260" value={bpm} style="width:6em" onChange={(e) => setTempo(Math.min(260, Math.max(30, Number(e.currentTarget.value) || 90)))} /></Field></div>
      <p class="note">{tab.rhythm ? tr('El texto trae las figuras escritas y se usan tal cual.') : tr('El texto no dice cuánto dura cada nota. Al pasarla a partitura lo calculo por la separación entre los números: compárala con la canción y corrige lo que haga falta.')}{tab.muted > 0 && tr(' Los golpes apagados (x) no tienen altura y no pasan a la partitura.')}</p></>}
    <div class="row"><button class={`btn ${tab ? '' : 'main'}`} disabled={busy} onClick={() => void save('leer')}><Icon n="leer" />{tab ? tr('Leer la tablatura') : tr('Leer los acordes')}</button>{tab && <button class="btn main" disabled={busy} onClick={() => void save('partitura')}><Icon n="tocar" />{busy ? tr('Pasando…') : tr('Pasar a partitura')}</button>}</div>
  </section>;
}

/** Lee el texto original: ajustado al ancho, con acordes que se pueden tocar y desplazamiento automático. */
export function TabReader({ id }: { id: string }) {
  const [error, setError] = useState(''), piece = useAsync(async () => { const p = await getPiece(id); if (!p?.text) throw new Error(tr('Ese texto ya no está en la biblioteca.')); return p; }, [id], (e: Error) => setError(e.message));
  if (!piece) return <Opening error={error} />;
  return <Reader id={id} title={piece.title} text={piece.text!} scored={!!piece.xml} />;
}
function Reader({ id, title, text, scored }: { id: string; title: string; text: string; scored: boolean }) {
  const s = settings.value, mine = instrument(s.instrument), ins = strums(mine) ? mine : instrument('guitarra');
  const [size, setSize] = useState(15), [cols, setCols] = useState(60), [semis, setSemis] = useState(0), [pick, setPick] = useState<Chord | null>(null), [on, setOn] = useState(false), [speed, setSpeed] = useState(3);
  const box = useRef<HTMLDivElement>(null), ruler = useRef<HTMLSpanElement>(null);
  const list = useMemo(() => chordsIn(text), [text]), key = useMemo(() => guessKey(list), [list]), now = { ...key, root: mod(key.root + semis, 12) };
  const tab = useMemo(() => { try { return readTabs(text, mine).length > 0; } catch { return false; } }, [text]);
  const blocks = useMemo(() => layout(semis ? moveText(text, semis, key, 'letras') : text, cols), [text, semis, cols, key]);
  useLayoutEffect(() => {
    const fit = () => { const w = ruler.current!.getBoundingClientRect().width / 20; if (w && box.current) setCols(Math.floor(box.current.clientWidth / w)); };
    const ro = new ResizeObserver(fit); ro.observe(box.current!); fit();
    return () => ro.disconnect();
  }, [size]);
  // la hoja sube sola; las fracciones de píxel se acumulan para que vaya pareja
  useEffect(() => {
    if (!on) return;
    void keepAwake(true);
    let last = performance.now(), rest = 0, frame = 0;
    const step = (t: number) => {
      rest += ((t - last) / 1000) * speed * size * 0.32; last = t;
      const n = Math.floor(rest);
      if (n > 0) { rest -= n; const y = scrollY; scrollBy({ top: n, behavior: 'instant' }); if (scrollY === y && y + innerHeight >= document.documentElement.scrollHeight - 2) { setOn(false); return; } }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); void keepAwake(false); };
  }, [on, speed, size]);
  return <div class="view reader"><header class="ptop"><BackIcon to="tocar" /><div class="grow" style="min-width:0"><h2>{title}</h2>{list.length > 0 && <p class="sm dim">{keyText(now, s.names)}</p>}</div>
    {scored ? <a class="btn main small" href={`#/practicar/pieza:${id}`}><Icon n="tocar" />{tr('Tocar')}</a> : tab && <button class="btn main small" onClick={() => { tabSource.value = { name: title, text }; location.hash = '#/tablatura'; }}><Icon n="leer" /><span class="hide-sm">{tr('Pasar a ')}</span>{tr('partitura')}</button>}</header>
    <div class="rtools"><button class={`btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setOn(!on)}><Icon n={on ? 'pausa' : 'play'} />{on ? tr('Parar') : tr('Desplazar')}</button>
      <label class="speed" title={tr('Velocidad')}><input type="range" min="1" max="10" value={speed} aria-label={tr('Velocidad del desplazamiento')} onInput={(e) => setSpeed(Number(e.currentTarget.value))} /></label>
      <span class="row tight"><button class="btn icon" aria-label={tr('Letra más pequeña')} disabled={size <= 10} onClick={() => setSize(size - 1)}><span class="sm">A</span></button><button class="btn icon" aria-label={tr('Letra más grande')} disabled={size >= 26} onClick={() => setSize(size + 1)}><b class="big">A</b></button></span>
      {list.length > 0 && !tab && <span class="row tight"><button class="btn icon" aria-label={tr('Bajar un semitono')} disabled={semis <= -11} onClick={() => { setSemis(semis - 1); setPick(null); }}><Icon n="menos" /></button><b class="num" style="min-width:3.6em;text-align:center">{tr('Tono ')}{semis > 0 ? `+${semis}` : semis}</b><button class="btn icon" aria-label={tr('Subir un semitono')} disabled={semis >= 11} onClick={() => { setSemis(semis + 1); setPick(null); }}><Icon n="mas" /></button></span>}</div>
    <div class="rtext" ref={box} style={`font-size:${size}px`}><span class="ruler" ref={ruler} aria-hidden="true">{'0'.repeat(20)}</span>
      {blocks.map((b) => (b.kind === 'titulo' ? <h3>{b.rows[0].text}</h3> : <pre class={b.kind}>{b.rows.map((r) => <div>{r.chords ? r.chords.reduce<{ at: number; out: preact.ComponentChildren[] }>((a, c, i, all) => ({ at: c.at + c.text.length, out: [...a.out, r.text.slice(a.at, c.at), <button class="chord" onClick={() => setPick(c.chord)}>{c.text}</button>, i === all.length - 1 ? r.text.slice(c.at + c.text.length) : ''] }), { at: 0, out: [] }).out : r.text || ' '}</div>)}</pre>))}</div>
    {pick && <div class="rchord"><ChordDiagram ins={ins} shape={shapeOf(ins, pick)} title={writeChord(pick, now, s.names)} size={132} /><span class="sm dim">{ins.name}</span><button class="btn icon ghost" aria-label={tr('Cerrar')} onClick={() => setPick(null)}><Icon n="cerrar" /></button></div>}
    {list.length > 1 && <details class="fold"><summary>{tr('Acordes de la canción')}</summary><div class="row" style="gap:14px;align-items:flex-start">{unique(list).slice(0, 24).map((c) => { const m = { ...c, root: mod(c.root + semis, 12), ...(c.bass === undefined ? {} : { bass: mod(c.bass + semis, 12) }) }; return <ChordDiagram ins={ins} shape={shapeOf(ins, m)} title={writeChord(m, now, s.names)} size={112} />; })}</div>
      <div><button class="btn" onClick={() => { fitting.value = { title, text }; location.hash = '#/herramientas/tono'; }}><Icon n="mic" />{tr('Buscar el tono para mi voz')}</button></div></details>}
  </div>;
}

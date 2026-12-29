import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Field, Head, Icon, Med, Modal, Seg, toast, useAsync } from '../components/ui';
import { songXml, type SongDef } from '../core/dsl';
import { cleanXml, importFile } from '../core/files';
import { instrument, strums } from '../core/instruments';
import { keyName } from '../core/music';
import { isPdf } from '../core/pdf';
import { openLink, pickFiles, saveFile } from '../core/platform';
import { download, searchAll, SOURCES, type Found, type Source } from '../core/sources';
import { deletePiece, library, newId, refreshLibrary, savePiece, settings, type Piece } from '../core/store';
import { PROGRESSIONS } from '../content/progressions';
import { GENRES, genreOf, SCORES, SONGS, type Genre } from '../content/songs';
import { SHOPS, WANTED } from '../content/wanted';
import { incoming } from './Scan';
import { TAB_FILES, TAB_SITES, takeTab } from './Tabs';
import { low, tr } from '../i18n';

const REMOTE = 'https://raw.githubusercontent.com/Cifras-Analisis/Cuerdas-Novatas/main/catalogo/index.json';
const SRC: Record<Piece['source'], string> = { foto: tr('Desde foto'), archivo: tr('Importada'), internet: tr('De internet'), copia: tr('Copia'), nueva: tr('Escrita aquí') };

export function Library() {
  const [tab, setTab] = useState<'mias' | 'incluidas' | 'acordes' | 'internet'>('incluidas'), [genre, setGenre] = useState<Genre | ''>(''), [others, setOthers] = useState(false);
  const [q, setQ] = useState(''), [del, setDel] = useState<Piece | null>(null), [busy, setBusy] = useState(false);
  const s = settings.value, ins = instrument(s.instrument);
  useEffect(() => { void refreshLibrary().then(() => { if (library.value.length) setTab('mias'); }); }, []);
  async function open() {
    const files = await pickFiles(`.xml,.musicxml,.mxl,.mid,.midi,.pdf,${TAB_FILES},application/vnd.recordare.musicxml+xml,audio/midi,application/pdf,image/*`), f = files[0];
    if (!f) return;
    // las fotos y los PDF pasan al lector
    if (f.type.startsWith('image/') || await isPdf(f)) { incoming.files = files; location.hash = '#/foto'; return; }
    setBusy(true);
    try { if (await takeTab(f)) return; const r = await importFile(f); const id = newId(); await savePiece({ id, ...r, source: 'archivo', added: Date.now() }); toast(tr`«${r.title}» quedó en tu biblioteca.`); setTab('mias'); }
    catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }
  async function blank() {
    const id = newId();
    const xml = songXml({ id, title: tr('Partitura nueva'), fifths: 0, beats: 4, beatType: 4, tempo: 90, notes: 'C4q D4 E4 F4 |' });
    await savePiece({ id, title: tr('Partitura nueva'), composer: '', xml, source: 'nueva', added: Date.now() });
    location.hash = `#/editar/${id}`;
  }
  const has = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').includes(q.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
  const rank = (x: { tags: string[]; level: number }) => (x.tags.includes(ins.id) ? 0 : 10) + x.level;
  const every = useMemo(() => [...SONGS.map((x) => ({ ref: `incluida:${x.id}`, title: x.title, composer: x.composer ?? '', genre: genreOf(x), level: x.level, fifths: x.fifths, mode: x.mode, tags: x.tags })),
    ...SCORES.map((x) => ({ ref: `obra:${x.id}`, title: x.title, composer: x.composer, genre: x.genre, level: x.level, fifths: x.fifths, mode: x.mode, tags: x.genre === 'piano' ? ['piano'] : ['violin', 'guitarra', 'voz'] }))], []);
  // con una búsqueda escrita se mira en todos los géneros
  // al piano le sirven todas; a los demás se les apartan las de dos manos y los estudios de guitarra
  const mine = (x: { tags: string[] }) => ins.family === 'teclado' || (x.tags.join() !== 'piano' && (x.tags.join() !== 'guitarra' || ins.family === 'traste')), shown = others ? every : every.filter(mine), rest = every.length - every.filter(mine).length;
  const songs = shown.filter((x) => (q ? has(x.title + x.composer) : !genre || x.genre === genre)).sort((a, b) => rank(a) - rank(b)), chords = PROGRESSIONS.filter((x) => has(x.title + x.artist));
  return <div class="view">
    <Head title={tr('Tocar')}>{tr('Elige una partitura. La app te muestra dónde poner los dedos y escucha si estás afinado.')}</Head>
    <div class="grid quick four" style="margin-bottom:26px">
      <a class="tile" href="#/foto"><Med n="camara" /><h3>{tr('Desde fotos o PDF')}</h3><p>{tr('Agrega todas las hojas de la canción. Se leen en tu equipo, sin internet.')}</p></a>
      <button class="tile" onClick={open} disabled={busy}><Med n="abrir" /><h3>{busy ? tr('Abriendo…') : tr('Abrir un archivo')}</h3><p>{tr('MusicXML, MIDI, Guitar Pro, PDF o imágenes.')}</p></button>
      <a class="tile" href="#/tablatura"><Med n="leer" /><h3>{tr('Tablaturas y acordes')}</h3><p>{tr('Pega una tablatura para leerla o pasarla a partitura.')}</p></a>
      <button class="tile" onClick={blank}><Med n="editar" /><h3>{tr('Escribir una nueva')}</h3><p>{tr('Empieza con un compás y añade notas.')}</p></button>
    </div>
    <div class="row" style="margin-bottom:14px"><Seg label={tr('Origen')} value={tab} options={[['mias', tr`Mías${library.value.length ? ` (${library.value.length})` : ''}`], ['incluidas', tr('Incluidas')], ...(strums(ins) || ins.family === 'voz' || ins.family === 'teclado' ? [['acordes', tr('Acordes')] as ['acordes', string]] : []), ['internet', 'Internet']]} onChange={setTab} />{tab !== 'internet' && <input type="search" class="grow" style="min-width:170px;flex:1" placeholder={tr('Buscar')} aria-label={tr('Buscar partituras')} value={q} onInput={(e) => setQ(e.currentTarget.value)} />}</div>
    {tab === 'mias' && (library.value.length ? <div class="list">{library.value.filter((p) => has(p.title + p.composer)).map((p) => <div class="item"><a class="t" href={p.xml ? `#/practicar/pieza:${p.id}` : `#/leer/${p.id}`} style="color:inherit;text-decoration:none"><b>{p.title}</b><span>{[p.composer, p.xml ? SRC[p.source] : tr('Texto para leer'), p.review ? tr('por revisar') : ''].filter(Boolean).join(', ')}</span></a>
      {p.xml ? <a class="btn icon ghost" href={`#/editar/${p.id}`} aria-label={tr`Corregir ${p.title}`}><Icon n="editar" /></a> : null}<button class="btn icon ghost" aria-label={tr`Guardar ${p.title} como archivo`} onClick={() => void saveFile(`${p.title.replace(/[\\/:*?"<>|]/g, '')}.${p.xml ? 'musicxml' : 'txt'}`, p.xml ? new Blob([p.xml], { type: 'application/vnd.recordare.musicxml+xml' }) : new Blob([p.text ?? ''], { type: 'text/plain' })).then(() => toast(tr('Archivo guardado.')))}><Icon n="bajar" /></button><button class="btn icon ghost" aria-label={tr`Borrar ${p.title}`} onClick={() => setDel(p)}><Icon n="borrar" /></button></div>)}</div>
      : <div class="card stack"><h3>{tr('Tu biblioteca está vacía')}</h3><p class="dim">{tr('Las partituras que fotografíes, importes o escribas aparecerán aquí.')}</p><div><a class="btn main" href="#/foto"><Icon n="camara" />{tr('Fotografiar una partitura')}</a></div></div>)}
    {tab === 'incluidas' && !q && <div class="genres" role="group" aria-label={tr('Género')}>{([['', tr`Todas (${shown.length})`], ...GENRES.filter(([g]) => shown.some((x) => x.genre === g))] as [Genre | '', string][]).map(([g, t]) => <button class={`btn small ${genre === g ? 'on' : ''}`} aria-pressed={genre === g} onClick={() => setGenre(g)}>{t}</button>)}</div>}
    {tab === 'incluidas' && <div class="list">{songs.map((x) => <a class="item" href={`#/practicar/${x.ref}`}><div class="t"><b>{x.title}</b><span>{x.composer}</span></div><span class="sm dim hide-sm">{keyName(x.fifths, s.names, x.mode)}</span><span class="sm dim">{['', tr('Fácil'), tr('Intermedia'), tr('Avanzada')][x.level]}</span></a>)}{!songs.length && <p class="item dim">{tr('No hay partituras con ese nombre.')}</p>}{rest > 0 && <button class="item" onClick={() => { setOthers(!others); setGenre(''); }}><span class="t"><b>{others ? tr`Ver solo las de ${low(ins.name)}` : tr`Ver también ${rest} de otros instrumentos`}</b></span><Icon n={others ? 'menos' : 'mas'} /></button>}</div>}
    {tab === 'acordes' && <div class="stack"><p class="dim">{tr('Solo los acordes, para acompañar con guitarra y cambiar el tono según la voz.')}</p>{(['español', 'internacional'] as const).map((g) => { const l = chords.filter((x) => x.group === g); return l.length > 0 && <><h3>{g === 'español' ? tr('En español') : tr('Internacional')}</h3><div class="list">{l.map((x) => <a class="item" href={`#/acordes/${x.id}`}><div class="t"><b>{x.title}</b><span>{x.artist}</span></div><span class="sm dim">{[...new Set(x.parts[0][1].split(' '))].slice(0, 5).join(' ')}</span></a>)}</div></>; })}<a class="btn" href="#/herramientas/tono"><Icon n="mic" />{tr('Usar mis propios acordes')}</a></div>}
    {tab === 'internet' && <Online q={q} onQuery={setQ} onSaved={() => setTab('mias')} />}
    {del && <Modal title={tr('Borrar partitura')} onClose={() => setDel(null)}><p>{tr`«${del.title}» se borrará de este equipo, con su foto y tus digitaciones. No se puede deshacer.`}</p><div class="row end"><button class="btn" onClick={() => setDel(null)}>{tr('Conservar')}</button><button class="btn danger" onClick={() => { void deletePiece(del.id); setDel(null); }}>{tr('Borrar')}</button></div></Modal>}
  </div>;
}

interface Remote { title: string; composer: string; url: string; note?: string; dsl?: Omit<SongDef, 'id' | 'title' | 'composer'> }
const order = (ins: { family: string }): Source[] => (ins.family === 'teclado' ? ['keyframe', 'session', 'segno'] : ins.family === 'arco' ? ['segno', 'session', 'keyframe'] : ['session', 'keyframe', 'segno']);
function Online({ q, onQuery, onSaved }: { q: string; onQuery: (q: string) => void; onSaved: () => void }) {
  const ins = instrument(settings.value.instrument), [url, setUrl] = useState(''), [busy, setBusy] = useState(''), [asked, setAsked] = useState('');
  const [found, setFound] = useState<Partial<Record<Source, Found[] | string>>>({}), turn = useRef(0);
  const list = useAsync<Remote[]>(async () => { const r = JSON.parse(new TextDecoder().decode(await download(REMOTE, 4e6))) as unknown; return (Array.isArray(r) ? r : []) as Remote[]; }, [], () => {});
  function search() {
    const t = q.trim(), n = ++turn.current;
    if (t.length < 2) { toast(tr('Escribe al menos dos letras.')); return; }
    setAsked(t); setFound({});
    for (const [k, p] of Object.entries(searchAll(t)) as [Source, Promise<Found[]>][]) p.then((r) => r, (e: Error) => e.message).then((r) => { if (turn.current === n) setFound((o) => ({ ...o, [k]: r })); });
  }
  async function take(id: string, get: () => Promise<{ xml: string; title: string; composer: string; credit?: string }>) {
    setBusy(id);
    try { const r = await get(); await savePiece({ id: newId(), title: r.title, composer: r.composer, xml: r.xml, ...(r.credit ? { credit: r.credit } : {}), source: 'internet', added: Date.now() }); toast(tr`«${r.title}» quedó en tu biblioteca.`); onSaved(); }
    catch (e) { toast((e as Error).message); } finally { setBusy(''); }
  }
  const fetchFile = async (u: string, any = false) => importFile(new File([await download(u, 40e6, any) as BlobPart], decodeURIComponent(new URL(u).pathname.split('/').pop() || 'partitura')));
  const e = encodeURIComponent(q.trim()), sites: [string, string][] = [['MuseScore', `https://musescore.com/sheetmusic?text=${e}`], ...TAB_SITES.map(([n, u]) => [n, u(e)] as [string, string]), ['IMSLP', `https://imslp.org/index.php?search=${e}`], ['Mutopia', q.trim() ? `https://www.mutopiaproject.org/cgibin/make-table.cgi?searchingfor=${e}` : 'https://www.mutopiaproject.org/'], ['ABCnotation', `https://abcnotation.com/searchTunes?q=${e}&f=c&o=a&s=0`]];
  const mine = (list ?? []).filter((x) => typeof x?.title === 'string' && (x.title + (x.composer ?? '')).toLowerCase().includes(q.trim().toLowerCase()));
  return <div class="stack lg">
    <form class="card stack" onSubmit={(ev) => { ev.preventDefault(); search(); }}><h3>{tr('Buscar partituras libres')}</h3>
      <div class="row"><input type="search" class="grow" style="flex:1;min-width:150px" placeholder={tr('Canción, obra o compositor')} aria-label={tr('Buscar partituras en internet')} maxLength={80} value={q} onInput={(ev) => onQuery(ev.currentTarget.value)} /><button class="btn main" type="submit">{tr('Buscar')}</button></div>
      <p class="sm dim">{tr('Busca en tres bibliotecas abiertas y trae la partitura directamente. No pide cuenta. Solo se envía lo que escribes aquí.')}</p></form>
    {asked && order(ins).map((k) => { const r = found[k], x = SOURCES[k]; return <div class="stack"><h3>{x.name}</h3>
      {r === undefined ? <p class="dim">{tr('Buscando…')}</p> : typeof r === 'string' ? <p class="note">{r}</p> : !r.length ? <p class="dim">{tr`Nada con «${asked}».`}</p>
        : <div class="list">{r.map((f) => <button class="item" disabled={!!busy} onClick={() => void take(f.id, f.get)}><div class="t"><b>{f.title}</b><span>{[f.by, f.info].filter(Boolean).join(', ')}</span></div>{busy === f.id ? <span class="sm dim">{tr('Trayendo…')}</span> : <Icon n="bajar" />}</button>)}</div>}
      <p class="sm dim">{x.text} <button class="link" onClick={() => openLink(x.url)}>{tr('Ver el sitio')}</button></p></div>; })}
    <div class="stack"><h3>{tr('En otras páginas')}</h3><p class="dim">{tr('Se abren en tu navegador, con lo que escribiste arriba. Descarga la partitura allí y tráela con «Abrir un archivo»: sirve MusicXML, MIDI, PDF, Guitar Pro o una imagen. Las tablaturas y los acordes se copian y se pegan.')}</p>
      <div class="row">{sites.map(([t, u]) => <button class="btn" onClick={() => openLink(u)}><Icon n="web" />{t}</button>)}</div>
      <div class="row"><a class="btn" href="#/tablatura"><Icon n="leer" />{tr('Pegar una tablatura o acordes')}</a></div>
      <p class="sm dim">{tr('MuseScore pide su propia cuenta para muchas descargas. Escribe esa contraseña solo en su página: Cuerdas Novatas nunca te la pedirá.')}</p></div>
    {mine.length > 0 && <div class="stack"><h3>{tr('Catálogo de Cuerdas Novatas')}</h3><div class="list">{mine.map((x) => <button class="item" disabled={!!busy} onClick={() => void take(x.title, async () => { const r = x.dsl ? cleanXml(songXml({ id: 'x', title: x.title, composer: x.composer, ...x.dsl })) : await fetchFile(new URL(x.url, REMOTE).href); return { ...r, title: x.title, composer: x.composer || r.composer }; })}><div class="t"><b>{x.title}</b><span>{x.composer}</span></div><Icon n="bajar" /></button>)}</div></div>}
    <Wanted q={q} />
    <div class="card stack"><Field label={tr('Traer desde un enlace')} hint={tr('Dirección directa, con https, a un archivo MusicXML, MXL o MIDI. Úsalo solo con páginas en las que confíes.')}><input type="url" placeholder="https://…" value={url} onInput={(ev) => setUrl(ev.currentTarget.value)} /></Field><div><button class="btn main" disabled={!/^https:\/\/.+/.test(url) || !!busy} onClick={() => void take(url, () => fetchFile(url, true))}>{tr('Descargar')}</button></div></div>
  </div>;
}

/** Música con derechos: se busca una edición legal y luego se abre aquí. */
function Wanted({ q }: { q: string }) {
  const [shop, setShop] = useState('musescore'), url = SHOPS.find((x) => x[0] === shop)![2];
  const list = WANTED.map(([g, l]) => [g, l.filter((t) => t.toLowerCase().includes(q.toLowerCase()))] as const).filter(([, l]) => l.length);
  return <div class="stack"><h3>{tr('Cine, videojuegos y rock')}</h3><p class="dim">{tr('Esta música tiene derechos de autor, por eso no viene con la app. Toca un título para buscar la partitura, descárgala y ábrela aquí como PDF, imagen o MusicXML.')}</p>
    <div><Seg label={tr('Dónde buscar')} value={shop} options={SHOPS.map(([id, n]) => [id, n] as [string, string])} onChange={setShop} /></div>
    {list.map(([g, l], i) => <details open={i === 0 || !!q}><summary><b>{g}</b></summary><div class="row" style="margin-top:10px">{l.map((t) => { const [a, b] = t.split('|'); return <button class="btn small" onClick={() => openLink(url(encodeURIComponent(`${b} ${a}`)))}>{a} <span class="dim">{b}</span></button>; })}</div></details>)}</div>;
}

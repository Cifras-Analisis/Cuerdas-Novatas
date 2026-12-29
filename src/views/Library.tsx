import { useEffect, useState } from 'preact/hooks';
import { Field, Head, Icon, Modal, Seg, toast, useAsync } from '../components/ui';
import { songXml, type SongDef } from '../core/dsl';
import { cleanXml, importFile } from '../core/files';
import { instrument } from '../core/instruments';
import { keyName } from '../core/music';
import { openLink, pickFile, saveFile } from '../core/platform';
import { deletePiece, library, newId, refreshLibrary, savePiece, settings, type Piece } from '../core/store';
import { SONGS } from '../content/songs';

const REMOTE = 'https://raw.githubusercontent.com/Cifras-Analisis/Cuerdas-Novatas/main/catalogo/index.json';
const SRC: Record<Piece['source'], string> = { foto: 'Desde foto', archivo: 'Importada', internet: 'De internet', copia: 'Copia', nueva: 'Escrita aquí' };

export function Library() {
  const [tab, setTab] = useState<'mias' | 'incluidas' | 'internet'>('incluidas');
  const [q, setQ] = useState(''), [del, setDel] = useState<Piece | null>(null), [busy, setBusy] = useState(false);
  const s = settings.value, ins = instrument(s.instrument);
  useEffect(() => { void refreshLibrary().then(() => { if (library.value.length) setTab('mias'); }); }, []);
  async function open() {
    const f = await pickFile('.xml,.musicxml,.mxl,.mid,.midi,application/vnd.recordare.musicxml+xml,audio/midi');
    if (!f) return;
    setBusy(true);
    try { const r = await importFile(f); const id = newId(); await savePiece({ id, ...r, source: 'archivo', added: Date.now() }); toast(`«${r.title}» quedó en tu biblioteca.`); setTab('mias'); }
    catch (e) { toast((e as Error).message); } finally { setBusy(false); }
  }
  async function blank() {
    const id = newId();
    const xml = songXml({ id, title: 'Partitura nueva', fifths: 0, beats: 4, beatType: 4, tempo: 90, notes: 'C4q D4 E4 F4 |' });
    await savePiece({ id, title: 'Partitura nueva', composer: '', xml, source: 'nueva', added: Date.now() });
    location.hash = `#/editar/${id}`;
  }
  const has = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').includes(q.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
  const rank = (x: { tags: string[]; level: number }) => (x.tags.includes(ins.id) ? 0 : 10) + x.level;
  const songs = SONGS.filter((x) => has(x.title + (x.composer ?? ''))).sort((a, b) => rank(a) - rank(b));
  return <div class="view">
    <Head title="Tocar">Elige una partitura. La app te muestra dónde poner los dedos y escucha si estás afinado.</Head>
    <div class="grid" style="margin-bottom:26px">
      <a class="tile" href="#/foto"><Icon n="camara" /><h3>Partitura desde una foto</h3><p>Fotografía una hoja y tócala. Se lee en tu equipo, sin internet.</p></a>
      <button class="tile" onClick={open} disabled={busy}><Icon n="abrir" /><h3>{busy ? 'Abriendo…' : 'Abrir un archivo'}</h3><p>MusicXML, MXL o MIDI.</p></button>
      <button class="tile" onClick={blank}><Icon n="editar" /><h3>Escribir una nueva</h3><p>Empieza con un compás y añade notas.</p></button>
    </div>
    <div class="row" style="margin-bottom:14px"><Seg label="Origen" value={tab} options={[['mias', `Mi biblioteca${library.value.length ? ` (${library.value.length})` : ''}`], ['incluidas', 'Incluidas'], ['internet', 'Internet']]} onChange={setTab} /><input type="search" class="grow" style="min-width:170px;flex:1" placeholder="Buscar" aria-label="Buscar partituras" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></div>
    {tab === 'mias' && (library.value.length ? <div class="list">{library.value.filter((p) => has(p.title + p.composer)).map((p) => <div class="item"><a class="t" href={`#/practicar/pieza:${p.id}`} style="color:inherit;text-decoration:none"><b>{p.title}</b><span>{[p.composer, SRC[p.source], p.review ? 'por revisar' : ''].filter(Boolean).join(', ')}</span></a>
      <a class="btn icon ghost" href={`#/editar/${p.id}`} aria-label={`Corregir ${p.title}`}><Icon n="editar" /></a><button class="btn icon ghost" aria-label={`Guardar ${p.title} como archivo`} onClick={() => void saveFile(`${p.title.replace(/[\\/:*?"<>|]/g, '')}.musicxml`, new Blob([p.xml], { type: 'application/vnd.recordare.musicxml+xml' })).then(() => toast('Archivo guardado.'))}><Icon n="bajar" /></button><button class="btn icon ghost" aria-label={`Borrar ${p.title}`} onClick={() => setDel(p)}><Icon n="borrar" /></button></div>)}</div>
      : <div class="card stack"><h3>Tu biblioteca está vacía</h3><p class="dim">Las partituras que fotografíes, importes o escribas aparecerán aquí.</p><div><a class="btn main" href="#/foto"><Icon n="camara" />Fotografiar una partitura</a></div></div>)}
    {tab === 'incluidas' && <div class="list">{songs.map((x) => <a class="item" href={`#/practicar/incluida:${x.id}`}><div class="t"><b>{x.title}</b><span>{x.composer}</span></div><span class="sm dim hide-sm">{keyName(x.fifths, s.names, x.mode)}</span><span class="sm dim">{['', 'Fácil', 'Intermedia', 'Avanzada'][x.level]}</span></a>)}{!songs.length && <p class="item dim">No hay partituras con ese nombre.</p>}</div>}
    {tab === 'internet' && <Online q={q} onSaved={() => setTab('mias')} />}
    {del && <Modal title="Borrar partitura" onClose={() => setDel(null)}><p>«{del.title}» se borrará de este equipo, con su foto y tus digitaciones. No se puede deshacer.</p><div class="row end"><button class="btn" onClick={() => setDel(null)}>Conservar</button><button class="btn danger" onClick={() => { void deletePiece(del.id); setDel(null); }}>Borrar</button></div></Modal>}
  </div>;
}

interface Remote { title: string; composer: string; url: string; note?: string; dsl?: Omit<SongDef, 'id' | 'title' | 'composer'> }
function Online({ q, onSaved }: { q: string; onSaved: () => void }) {
  const [err, setErr] = useState(''), [url, setUrl] = useState(''), [busy, setBusy] = useState('');
  const list = useAsync<Remote[]>(async () => { try { const r = await fetch(REMOTE); if (!r.ok) throw new Error(); return (await r.json()) as Remote[]; } catch { setErr('No pude abrir el catálogo. Revisa tu conexión; lo demás de la app funciona sin internet.'); return []; } }, []);
  async function take(title: string, composer: string, get: () => Promise<string>) {
    setBusy(title);
    try { const r = cleanXml(await get()); await savePiece({ id: newId(), title: title || r.title, composer: composer || r.composer, xml: r.xml, source: 'internet', added: Date.now() }); toast('Quedó en tu biblioteca.'); onSaved(); }
    catch (e) { toast((e as Error).message === 'Failed to fetch' ? 'No pude descargarla. Algunas páginas bloquean la descarga directa: bájala y ábrela como archivo.' : (e as Error).message); } finally { setBusy(''); }
  }
  const fetchFile = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`La página respondió con el error ${r.status}.`); const b = await r.blob(); return (await importFile(new File([b], decodeURIComponent(u.split('/').pop() ?? 'partitura')))).xml; };
  const sites = [['IMSLP, partituras de dominio público', `https://imslp.org/index.php?search=${encodeURIComponent(q)}`], ['MuseScore', `https://musescore.com/sheetmusic?text=${encodeURIComponent(q)}`], ['Mutopia', 'https://www.mutopiaproject.org/'], ['The Session, música irlandesa', `https://thesession.org/tunes/search?q=${encodeURIComponent(q)}`]];
  return <div class="stack lg">
    <div class="stack"><h3>Catálogo de Cuerdas Novatas</h3>{err ? <p class="note">{err}</p> : !list ? <p class="dim">Buscando…</p> : <div class="list">{list.filter((x) => (x.title + x.composer).toLowerCase().includes(q.toLowerCase())).map((x) => <button class="item" disabled={!!busy} onClick={() => void take(x.title, x.composer, () => (x.dsl ? Promise.resolve(songXml({ id: 'x', title: x.title, composer: x.composer, ...x.dsl })) : fetchFile(new URL(x.url, REMOTE).href)))}><div class="t"><b>{x.title}</b><span>{x.composer}</span></div><Icon n="bajar" /></button>)}</div>}</div>
    <div class="card stack"><Field label="Traer desde un enlace" hint="Dirección directa a un archivo MusicXML, MXL o MIDI."><input type="url" placeholder="https://…" value={url} onInput={(e) => setUrl(e.currentTarget.value)} /></Field><div><button class="btn main" disabled={!/^https?:\/\/.+/.test(url) || !!busy} onClick={() => void take('', '', () => fetchFile(url))}>Descargar</button></div></div>
    <div class="stack"><h3>Buscar en otras páginas</h3><p class="dim">Se abren en tu navegador. Descarga el MusicXML, el MIDI o una imagen y ábrelo aquí.</p><div class="row">{sites.map(([t, u]) => <button class="btn" onClick={() => openLink(u)}><Icon n="web" />{t}</button>)}</div></div>
  </div>;
}

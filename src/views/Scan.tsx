import { useEffect, useRef, useState } from 'preact/hooks';
import { Head, Icon, toast, useAsync } from '../components/ui';
import { cleanXml } from '../core/files';
import { joinSheets, type Sheet } from '../core/join';
import { readPhoto, type OmrJob, type Progress } from '../core/omr';
import { isPdf, openPdf, pdfPage, type Pdf } from '../core/pdf';
import { isMobile, keepAwake, pickFiles } from '../core/platform';
import { readScore } from '../core/score';
import { pdfCredits, photoCredits, type Credits } from '../core/title';
import { getPiece, newId, photosOf, savePiece } from '../core/store';
import { lang, tr } from '../i18n';

const TEXT: Record<Progress['step'], string> = { modelos: tr('Preparando el lector…'), buscando: tr('Buscando los pentagramas…'), leyendo: tr('Leyendo las notas…'), uniendo: tr('Armando la partitura…'), titulo: tr('Leyendo el título…') };
const ACCEPT = 'image/*,application/pdf';
/** Archivos elegidos en otra pantalla, que esperan a que se abra esta. */
export const incoming: { files: File[] } = { files: [] };

interface Page { id: number; name: string; turn: number; skip: boolean; thumb: string; blob?: Blob; pdf?: { doc: Pdf; n: number } }
let nextId = 1;
/** Dibuja la hoja derecha, con el lado largo de `side` píxeles como máximo. */
async function draw(p: Page, side: number): Promise<HTMLCanvasElement> {
  const img = p.pdf ? await pdfPage(p.pdf.doc, p.pdf.n, side) : await createImageBitmap(p.blob!, { imageOrientation: 'from-image' });
  const k = Math.min(1, side / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), lay = p.turn % 2;
  const c = document.createElement('canvas');
  c.width = lay ? h : w; c.height = lay ? w : h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2); x.rotate((p.turn * Math.PI) / 2); x.drawImage(img, -w / 2, -h / 2, w, h);
  if (img instanceof ImageBitmap) img.close();
  return c;
}
const jpeg = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(tr('No hay memoria suficiente para guardar la foto.')))), 'image/jpeg', 0.85));
const sheetsText = (n: number) => (n === 1 ? tr('1 hoja') : tr`${n} hojas`);

export function Scan({ to }: { to: string }) {
  const base = useAsync(async () => (to ? (await getPiece(to)) ?? null : null), [to]);
  const [pages, setPages] = useState<Page[]>([]), [at, setAt] = useState(0), [busy, setBusy] = useState(''), [err, setErr] = useState(''), [cam, setCam] = useState<MediaStream | null>(null);
  const [prog, setProg] = useState<(Progress & { page: number; pages: number }) | null>(null), [ready, setReady] = useState<{ missing: string[]; save: () => Promise<void> } | null>(null);
  const holder = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), job = useRef<OmrJob | null>(null), t0 = useRef(0), stop = useRef(false);
  // lo ya leído se conserva: si se cancela o falla una hoja, no hay que volver a empezar
  const read = useRef(new Map<string, { xml: string; photo: Blob; credits: Credits }>());
  const page = pages[Math.min(at, pages.length - 1)], use = pages.filter((p) => !p.skip);

  useEffect(() => () => { stop.current = true; job.current?.cancel(); void keepAwake(false); }, []);
  useEffect(() => { const f = incoming.files; incoming.files = []; if (f.length) void add(f); }, []);
  useEffect(() => () => cam?.getTracks().forEach((t) => t.stop()), [cam]);
  useEffect(() => { if (cam && video.current) video.current.srcObject = cam; }, [cam]);
  useEffect(() => {
    if (!page || !holder.current) return;
    let live = true;
    void draw(page, 1600).then((c) => { if (!live || !holder.current) return; c.style.cssText = 'width:100%;max-height:60vh;object-fit:contain;display:block'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', tr`Hoja ${at + 1}`); holder.current.replaceChildren(c); }, (e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [page?.id, page?.turn, !!cam, !!base]);
  // miniaturas, de una en una para no llenar la memoria
  const pending = pages.find((p) => !p.thumb);
  useEffect(() => {
    if (!pending || prog) return;
    let live = true;
    void draw(pending, 240).then((c) => c.toDataURL('image/jpeg', 0.7), () => 'data:,').then((thumb) => { if (live) setPages((all) => all.map((p) => (p.id === pending.id && p.turn === pending.turn ? { ...p, thumb } : p))); });
    return () => { live = false; };
  }, [pending?.id, pending?.turn, !!prog]);

  async function add(files: Blob[]) {
    if (!files.length) return;
    setErr(''); setBusy(tr('Abriendo…'));
    const more: Page[] = [], bad: string[] = [];
    for (const f of files) {
      const name = f instanceof File ? f.name.replace(/\.[^.]+$/, '') : '';
      try {
        // la cámara de Android reutiliza el mismo archivo: se copia antes de la siguiente foto
        const blob = new Blob([await f.arrayBuffer()], { type: f.type });
        if (await isPdf(blob)) {
          const doc = await openPdf(blob);
          for (let n = 1; n <= doc.numPages; n++) more.push({ id: nextId++, name, turn: 0, skip: doc.numPages > 12 && n > 12, thumb: '', pdf: { doc, n } });
          if (doc.numPages > 12) toast(tr`El PDF tiene ${doc.numPages} hojas. Marqué las 12 primeras: elige las de tu canción.`);
        } else { (await createImageBitmap(blob)).close(); more.push({ id: nextId++, name: '', turn: 0, skip: false, thumb: '', blob }); }
      } catch (e) { bad.push(/PDF/.test((e as Error).message) ? (e as Error).message : tr('No pude abrir una de las imágenes. Usa JPG, PNG, WebP o PDF.')); }
    }
    setPages((all) => { setAt(all.length); return [...all, ...more]; });
    setBusy(''); if (bad.length) toast(bad[0]);
  }
  const pick = () => void pickFiles(ACCEPT).then(add);
  const camera = async () => {
    if (window.Android) { void add(await pickFiles('image/*', { camera: true, multiple: false })); return; }
    try { setCam(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } } })); }
    catch { toast(tr('No pude abrir la cámara. Elige una imagen guardada.')); }
  };
  const shoot = async () => { const v = video.current!, c = new OffscreenCanvas(v.videoWidth, v.videoHeight); c.getContext('2d')!.drawImage(v, 0, 0); await add([await c.convertToBlob({ type: 'image/jpeg', quality: 0.95 })]); };
  const edit = (id: number, p: Partial<Page>) => setPages((all) => all.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (d: number) => { const i = at, j = at + d; setPages((all) => { const a = [...all]; [a[i], a[j]] = [a[j], a[i]]; return a; }); setAt(j); };
  const only = (from: number, to: number) => setPages((all) => all.map((p, i) => ({ ...p, skip: i + 1 < from || i + 1 > to })));
  const range = [pages.findIndex((p) => !p.skip) + 1, pages.length - [...pages].reverse().findIndex((p) => !p.skip)];

  async function start() {
    const n = use.length, sheets: Sheet[] = base ? [{ xml: base.xml }] : [], photos = base ? photosOf(base) : [], missing: string[] = [];
    let previous = base?.xml, key = '', last = '', credits: Credits = { title: '', composer: '' };
    setErr(''); stop.current = false; t0.current = performance.now(); void keepAwake(true);
    try {
      for (const [i, p] of use.entries()) {
        key += `>${p.id}:${p.turn}`;
        let got = read.current.get(key);
        try {
          if (!got) {
            setProg({ step: 'modelos', done: 0, total: 1, page: i, pages: n });
            const c = await draw(p, 3000);
            if (stop.current) throw new Error(tr('Lectura cancelada'));
            job.current = readPhoto(c.getContext('2d')!.getImageData(0, 0, c.width, c.height), (x) => setProg({ ...x, page: i, pages: n }), { previous });
            const { xml, top } = await job.current.result;
            if (!readScore(xml).notes.length) throw new Error(tr('Encontré los pentagramas, pero no pude leer notas. Prueba con una foto más nítida.'));
            // el título solo está en la primera hoja; sin él la canción se guarda igual
            let found: Credits = { title: '', composer: '' };
            if (!base && i === 0) {
              setProg({ step: 'titulo', done: 0, total: 1, page: i, pages: n });
              try { if (p.pdf && !p.turn) found = await pdfCredits(p.pdf.doc, p.pdf.n, top / c.height); if (!found.title) found = await photoCredits(c, top); } catch (e) { console.warn(tr('título'), e); }
            }
            got = { xml, photo: await jpeg(c), credits: found };
            read.current.set(key, got);
          }
          if (i === 0) credits = got.credits;
          sheets.push({ xml: got.xml, photo: photos.length }); photos.push(got.photo); previous = got.xml;
        } catch (e) {
          last = (e as Error).message;
          if (last === tr('Lectura cancelada')) throw e;
          missing.push(tr`Hoja ${pages.indexOf(p) + 1}: ${last}`);
        }
      }
      if (missing.length === n) throw new Error(last);
      const doc = use.every((p) => p.name && p.name === use[0].name) ? use[0].name : '';
      const r = cleanXml(joinSheets(sheets), { photo: !base || base.source === 'foto', tidy: true, composer: credits.composer, name: credits.title || doc || tr`Partitura del ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long' })}` });
      const id = base?.id ?? newId();
      const save = async () => {
        await savePiece({ source: 'foto', added: Date.now(), ...base, id, title: base?.title ?? r.title, composer: base?.composer ?? r.composer, xml: r.xml, photo: undefined, photos, review: true });
        location.hash = `#/editar/${id}`;
      };
      if (missing.length) setReady({ missing, save }); else await save();
    } catch (e) { const m = (e as Error).message; if (m !== tr('Lectura cancelada')) setErr(m); }
    finally { setProg(null); void keepAwake(false); }
  }
  const part = prog ? (prog.step === 'modelos' ? 0.02 : prog.step === 'buscando' ? 0.04 + 0.5 * (prog.done / Math.max(1, prog.total)) : prog.step === 'leyendo' ? 0.55 + 0.43 * (prog.done / Math.max(1, prog.total)) : 0.99) : 0;
  const frac = prog ? (prog.page + part) / prog.pages : 0;
  const left = frac > 0.12 / (prog?.pages ?? 1) ? Math.round(((performance.now() - t0.current) / 1000) * (1 / frac - 1)) : 0;
  const drop = { onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: (e: DragEvent) => { e.preventDefault(); void add([...(e.dataTransfer?.files ?? [])]); } };

  if (to && base === undefined) return <div class="view"><p class="dim">{tr('Abriendo…')}</p></div>;
  return <div class="view">
    <Head title={base ? tr`Agregar hojas a «${base.title}»` : tr('Partitura desde fotos o PDF')} back={base ? `#/editar/${base.id}` : '#/tocar'}>{base ? tr('Las hojas nuevas siguen al último compás que ya tienes.') : tr('Lee figuras, alturas, alteraciones, armadura y compás de todas las hojas. Nada sale de tu equipo.')}</Head>
    {cam ? <div class="card stack"><video ref={video} autoplay playsinline muted style="width:100%;border-radius:10px;background:#000" /><div class="row end"><span class="grow dim" role="status">{pages.length ? tr`${sheetsText(pages.length)} hasta ahora. Pasa a la siguiente.` : tr('Encuadra la primera hoja.')}</span><button class="btn" onClick={() => setCam(null)}>{pages.length ? tr('Terminar') : tr('Cancelar')}</button><button class="btn main" disabled={!!busy} onClick={() => void shoot()}><Icon n="camara" />{tr('Tomar la foto')}</button></div></div>
      : !page ? <div class="split"><div class="card stack" {...drop}><h3>{tr('Elige las hojas')}</h3><p class="dim">{tr('Puedes elegir varias imágenes a la vez o un PDF completo.')}{isMobile() ? '' : tr(' También puedes arrastrarlos hasta aquí.')}</p><div class="row"><button class="btn main" onClick={() => void camera()}><Icon n="camara" />{tr('Usar la cámara')}</button><button class="btn" disabled={!!busy} onClick={pick}><Icon n="abrir" />{busy || tr('Elegir imágenes o PDF')}</button></div></div>
        <div class="stack" style="padding:8px 4px"><h3>{tr('Para que lea bien')}</h3><ul style="margin:0;padding-left:1.2em;display:grid;gap:7px"><li>{tr('Una hoja por foto, que ocupe casi todo el encuadre. Agrega todas las que tenga la canción.')}</li><li>{tr('Hoja plana y derecha, con luz pareja y sin tu sombra encima.')}</li><li>{tr('Partitura impresa. La escritura a mano se lee mal.')}</li><li>{tr('Los números de tablatura no se leen: hace falta el pentagrama.')}</li></ul></div></div>
        : <div class="split"><div class="card stack" {...drop}><div ref={holder} style="min-height:200px" />
          <div class="pages" role="group" aria-label={tr('Hojas')}>{pages.map((p, i) => <button key={p.id} class={`${i === at ? 'on' : ''} ${p.skip ? 'off' : ''}`} disabled={!!prog} aria-current={i === at} aria-label={tr`Hoja ${i + 1}${p.skip ? tr(', no se leerá') : ''}`} onClick={() => setAt(i)}>{p.thumb ? <img src={p.thumb} alt="" /> : <i />}<span>{i + 1}</span></button>)}{!prog && !ready && <button class="more" onClick={pick} disabled={!!busy} aria-label={tr('Agregar imágenes o PDF')} title={tr('Agregar imágenes o PDF')}><Icon n="mas" /></button>}</div></div>
          <div class="card stack">{prog ? <><h3>{prog.pages > 1 ? tr`Hoja ${prog.page + 1} de ${prog.pages}. ` : ''}{TEXT[prog.step]}</h3><div class="bar" role="progressbar" aria-valuenow={Math.round(frac * 100)}><i style={`width:${frac * 100}%`} /></div><p class="dim">{prog.step === 'leyendo' ? tr`${prog.done} de ${prog.total} pentagramas. ` : ''}{left > 2 ? tr`Faltan unos ${left > 90 ? tr`${Math.round(left / 60)} minutos` : tr`${left} segundos`}. ` : ''}{tr('Deja la app abierta.')}</p><div><button class="btn" onClick={() => { stop.current = true; job.current?.cancel(); }}>{tr('Cancelar')}</button></div></>
            : ready ? <><h3>{tr`Leí ${use.length - ready.missing.length} de `}{sheetsText(use.length)}</h3><ul style="margin:0;padding-left:1.2em;display:grid;gap:7px">{ready.missing.map((m) => <li>{m}</li>)}</ul><p class="dim">{tr('Puedes seguir sin ellas o volver y cambiarlas. Lo ya leído no se pierde.')}</p><div class="row"><button class="btn main" onClick={() => void ready.save()}>{tr('Seguir con lo leído')}</button><button class="btn" onClick={() => setReady(null)}>{tr('Volver a las hojas')}</button></div></>
              : <><h3>{pages.length === 1 ? tr('¿Se ve derecha y completa?') : tr`Hoja ${at + 1} de ${pages.length}`}</h3><p class="dim">{pages.length === 1 ? tr('Si está de lado, gírala. Si la canción sigue en otra hoja, agrégala.') : tr('Revisa que estén en orden y derechas. Al terminar podrás comparar con cada hoja y corregir.')}</p>{err && <p class="note" role="alert">{err}</p>}
                <div class="row"><button class="btn small" onClick={() => edit(page.id, { turn: (page.turn + 1) % 4, thumb: '' })}><Icon n="bucle" />{tr('Girar')}</button>{pages.length > 1 && <><button class="btn small icon" disabled={at === 0} onClick={() => move(-1)} aria-label={tr('Mover antes')} title={tr('Mover antes')}><Icon n="atras" /></button><button class="btn small icon" disabled={at === pages.length - 1} onClick={() => move(1)} aria-label={tr('Mover después')} title={tr('Mover después')}><Icon n="sigue" /></button><button class={`btn small ${page.skip ? 'on' : ''}`} aria-pressed={page.skip} onClick={() => edit(page.id, { skip: !page.skip })}>{tr('No leer')}</button></>}<button class="btn small" onClick={() => { setPages(pages.filter((p) => p !== page)); setAt(Math.max(0, at - 1)); setErr(''); }}><Icon n="borrar" />{tr('Quitar')}</button></div>
                {pages.length > 4 && <div class="row"><span class="sm">{tr('Leer de la hoja')}</span><input type="number" min="1" max={pages.length} value={range[0]} aria-label={tr('Primera hoja')} style="width:5em" onChange={(e) => only(Number(e.currentTarget.value), Math.max(range[1], Number(e.currentTarget.value)))} /><span class="sm">{tr('a la')}</span><input type="number" min="1" max={pages.length} value={range[1]} aria-label={tr('Última hoja')} style="width:5em" onChange={(e) => only(Math.min(range[0], Number(e.currentTarget.value)), Number(e.currentTarget.value))} /></div>}
                <div class="row"><button class="btn" onClick={() => void camera()}><Icon n="camara" />{tr('Otra foto')}</button><button class="btn" disabled={!!busy} onClick={pick}><Icon n="mas" />{busy || tr('Imágenes o PDF')}</button></div>
                <div><button class="btn main" disabled={!use.length || !!busy} onClick={() => void start()}>{use.length > 1 ? tr`Leer la partitura (${sheetsText(use.length)})` : tr('Leer la partitura')}</button></div></>}</div></div>}
  </div>;
}

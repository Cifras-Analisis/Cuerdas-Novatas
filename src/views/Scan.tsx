import { useEffect, useRef, useState } from 'preact/hooks';
import { Head, Icon, toast } from '../components/ui';
import { cleanXml } from '../core/files';
import { readPhoto, type OmrJob, type Progress } from '../core/omr';
import { keepAwake, pickFile } from '../core/platform';
import { newId, savePiece } from '../core/store';

const TEXT: Record<Progress['step'], string> = { modelos: 'Preparando el lector…', buscando: 'Buscando los pentagramas…', leyendo: 'Leyendo las notas…', uniendo: 'Armando la partitura…' };

export function Scan() {
  const [img, setImg] = useState<ImageBitmap | null>(null), [turn, setTurn] = useState(0), [prog, setProg] = useState<Progress | null>(null), [err, setErr] = useState(''), [cam, setCam] = useState<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null), video = useRef<HTMLVideoElement>(null), job = useRef<OmrJob | null>(null), t0 = useRef(0);
  useEffect(() => () => { job.current?.cancel(); void keepAwake(false); }, []);
  useEffect(() => () => cam?.getTracks().forEach((t) => t.stop()), [cam]);
  useEffect(() => { if (cam && video.current) video.current.srcObject = cam; }, [cam]);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    // 3000 px bastan: el lector trabaja a 1920 de ancho
    const k = Math.min(1, 3000 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), side = turn % 2;
    c.width = side ? h : w; c.height = side ? w : h;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate((turn * Math.PI) / 2); x.drawImage(img, -w / 2, -h / 2, w, h);
  }, [img, turn]);

  const use = async (b: Blob | null) => { if (!b) return; setErr(''); try { setImg(await createImageBitmap(b, { imageOrientation: 'from-image' })); setTurn(0); } catch { toast('No pude abrir esa imagen. Usa una foto JPG, PNG o WebP.'); } };
  const camera = async () => {
    if (window.Android) { void use(await pickFile('image/*', true)); return; }
    try { setCam(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } } })); }
    catch { toast('No pude abrir la cámara. Elige una imagen guardada.'); }
  };
  const shoot = async () => { const v = video.current!; const c = new OffscreenCanvas(v.videoWidth, v.videoHeight); c.getContext('2d')!.drawImage(v, 0, 0); setCam(null); void use(await c.convertToBlob({ type: 'image/jpeg', quality: 0.95 })); };

  async function read() {
    const c = canvas.current!;
    setErr(''); t0.current = performance.now(); void keepAwake(true);
    try {
      job.current = readPhoto(c.getContext('2d')!.getImageData(0, 0, c.width, c.height), setProg);
      const r = cleanXml(await job.current.result, true);
      const photo = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      const id = newId();
      await savePiece({ id, title: r.title === 'Sin título' ? `Partitura del ${new Date().toLocaleDateString('es', { day: 'numeric', month: 'long' })}` : r.title, composer: r.composer, xml: r.xml, source: 'foto', added: Date.now(), photo: photo ?? undefined, review: true });
      location.hash = `#/editar/${id}`;
    } catch (e) { const m = (e as Error).message; if (m !== 'Lectura cancelada') setErr(m === 'El archivo no contiene notas.' ? 'Encontré los pentagramas, pero no pude leer notas. Prueba con una foto más nítida.' : m); }
    finally { setProg(null); void keepAwake(false); }
  }
  const frac = prog ? (prog.step === 'modelos' ? 0.02 : prog.step === 'buscando' ? 0.04 + 0.5 * (prog.done / Math.max(1, prog.total)) : prog.step === 'leyendo' ? 0.55 + 0.43 * (prog.done / Math.max(1, prog.total)) : 0.99) : 0;
  const left = frac > 0.12 ? Math.round(((performance.now() - t0.current) / 1000) * (1 / frac - 1)) : 0;
  return <div class="view">
    <Head title="Partitura desde una foto" back="#/tocar">Lee figuras, alturas, alteraciones, armadura y compás. La foto no sale de tu equipo.</Head>
    {cam ? <div class="card stack"><video ref={video} autoplay playsinline muted style="width:100%;border-radius:10px;background:#000" /><div class="row end"><button class="btn" onClick={() => setCam(null)}>Cancelar</button><button class="btn main" onClick={shoot}><Icon n="camara" />Tomar la foto</button></div></div>
      : !img ? <div class="split"><div class="card stack" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void use(e.dataTransfer?.files[0] ?? null); }}><h3>Elige la hoja</h3><p class="dim">También puedes arrastrar una imagen hasta aquí.</p><div class="row"><button class="btn main" onClick={camera}><Icon n="camara" />Usar la cámara</button><button class="btn" onClick={() => void pickFile('image/*').then(use)}><Icon n="abrir" />Elegir una imagen</button></div></div>
        <div class="stack" style="padding:8px 4px"><h3>Para que lea bien</h3><ul style="margin:0;padding-left:1.2em;display:grid;gap:7px"><li>Una sola página por foto, que ocupe casi todo el encuadre.</li><li>Hoja plana y derecha, con luz pareja y sin tu sombra encima.</li><li>Partitura impresa. La escritura a mano se lee mal.</li><li>Los números de tablatura no se leen: fotografía el pentagrama.</li></ul></div></div>
        : <div class="split"><div class="card"><canvas ref={canvas} style="width:100%;max-height:66vh;object-fit:contain;display:block" aria-label="Foto elegida" /></div>
          <div class="card stack">{prog ? <><h3>{TEXT[prog.step]}</h3><div class="bar" role="progressbar" aria-valuenow={Math.round(frac * 100)}><i style={`width:${frac * 100}%`} /></div><p class="dim">{prog.step === 'leyendo' ? `${prog.done} de ${prog.total} pentagramas. ` : ''}{left > 2 ? `Faltan unos ${left > 90 ? `${Math.round(left / 60)} minutos` : `${left} segundos`}. ` : ''}Deja la app abierta.</p><div><button class="btn" onClick={() => job.current?.cancel()}>Cancelar</button></div></>
            : <><h3>¿Se ve derecha y completa?</h3><p class="dim">Si la hoja está de lado, gírala. Al terminar podrás comparar con la foto y corregir.</p>{err && <p class="note" role="alert">{err}</p>}<div class="row"><button class="btn" onClick={() => setTurn((turn + 1) % 4)}><Icon n="bucle" />Girar</button><button class="btn" onClick={() => { setImg(null); setErr(''); }}>Elegir otra</button><button class="btn main" onClick={read}>Leer la partitura</button></div></>}</div></div>}
  </div>;
}

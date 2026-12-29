// Abre un PDF y dibuja sus páginas en el equipo, sin enviarlo a ningún sitio.
import type { PDFDocumentProxy } from 'pdfjs-dist';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { tr } from '../i18n';

export const isPdf = async (b: Blob) => new TextDecoder('latin1').decode(await b.slice(0, 1024).arrayBuffer()).includes('%PDF-');

let lib: Promise<typeof import('pdfjs-dist')> | null = null;
const load = () => (lib ??= import('pdfjs-dist/legacy/build/pdf.min.mjs').then((m: typeof import('pdfjs-dist')) => { m.GlobalWorkerOptions.workerSrc = worker; return m; }, () => { lib = null; throw new Error(tr('No pude iniciar el lector de PDF. En Android, actualiza «Android System WebView» en tu tienda de aplicaciones.')); }));

export type Pdf = PDFDocumentProxy;
export async function openPdf(b: Blob): Promise<Pdf> {
  const m = await load(), base = new URL('pdf/', document.baseURI).href;
  try {
    return await m.getDocument({ data: new Uint8Array(await b.arrayBuffer()), cMapUrl: `${base}cmaps/`, standardFontDataUrl: `${base}standard_fonts/`, wasmUrl: `${base}wasm/`, iccUrl: `${base}iccs/` }).promise;
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error(tr('Ese PDF tiene contraseña. Guárdalo sin ella y vuelve a abrirlo.'));
    throw new Error(tr('No pude abrir ese PDF: parece dañado o incompleto.'));
  }
}
/** Página (desde 1) con el lado largo de `side` píxeles. */
export async function pdfPage(doc: Pdf, n: number, side: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: side / Math.max(v.width, v.height) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport, background: '#fff' }).promise;
  page.cleanup();
  return canvas;
}

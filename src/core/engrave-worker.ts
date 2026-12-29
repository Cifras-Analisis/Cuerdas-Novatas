// Verovio (LGPL): dibuja MusicXML como SVG. Vive en su propio hilo: una obra larga tarda varios segundos.
import type { VerovioToolkit } from 'verovio/esm';

let kit: Promise<VerovioToolkit> | null = null;
const load = () => (kit ??= (async () => {
  const [{ default: create }, { VerovioToolkit: Kit }] = await Promise.all([import('verovio/wasm'), import('verovio/esm')]);
  return new Kit(await create());
})());
onmessage = async (e: MessageEvent<{ id: number; xml?: string; options?: Record<string, unknown> }>) => {
  const { id, xml, options } = e.data;
  try {
    const k = await load();
    if (xml === undefined) { postMessage({ id, svg: '' }); return; }
    k.setOptions(options!);
    if (!k.loadData(xml)) throw new Error('No se pudo dibujar la partitura.');
    postMessage({ id, svg: k.renderToSVG(1) });
  } catch (x) { postMessage({ id, error: (x as Error).message }); }
};

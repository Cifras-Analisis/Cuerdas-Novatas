import { tr } from '../i18n';
// Pide a Verovio, que corre en otro hilo, el dibujo de una partitura.
let worker: Worker | null = null, next = 0;
const waiting = new Map<number, { ok: (svg: string) => void; no: (e: Error) => void }>();
function ask(m: { xml?: string; options?: Record<string, unknown> }): Promise<string> {
  if (!worker) {
    const w = worker = new Worker(new URL('./engrave-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; svg?: string; error?: string }>) => { const p = waiting.get(e.data.id); waiting.delete(e.data.id); if (e.data.error) p?.no(new Error(tr(e.data.error))); else p?.ok(e.data.svg!); };
    // si el hilo se cae (por ejemplo, sin memoria) se empieza con uno nuevo la próxima vez
    w.onerror = () => { w.terminate(); worker = null; waiting.forEach((p) => p.no(new Error(tr('No se pudo dibujar la partitura.')))); waiting.clear(); };
  }
  return new Promise((ok, no) => { waiting.set(++next, { ok, no }); worker!.postMessage({ id: next, ...m }); });
}
/** Carga el dibujante por adelantado. */
export const verovio = () => ask({});

export interface EngraveOptions { width: number; scale: number; oneLine?: boolean; /** píxeles libres bajo cada sistema para nombres y dedos */ below?: number }
export const engrave = (xml: string, o: EngraveOptions): Promise<string> => ask({ xml, options: {
  scale: o.scale, pageWidth: Math.max(600, Math.round((o.width * 100) / o.scale)), pageHeight: 60000, adjustPageHeight: true, adjustPageWidth: !!o.oneLine,
  breaks: o.oneLine ? 'none' : 'auto', header: 'none', footer: 'none', pageMarginLeft: 30, pageMarginRight: 30, pageMarginTop: 60, pageMarginBottom: 60,
  spacingSystem: Math.min(48, 5 + Math.round((o.below ?? 0) / (o.scale * 0.09))), spacingNonLinear: 0.6, spacingLinear: o.below ? 0.34 : 0.28, lyricSize: 4, svgRemoveXlink: true, svgViewBox: false,
} });

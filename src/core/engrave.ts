// Verovio (LGPL): dibuja MusicXML como SVG. Se carga solo cuando hace falta.
import type { VerovioToolkit } from 'verovio/esm';

let kit: Promise<VerovioToolkit> | null = null;
export function verovio(): Promise<VerovioToolkit> {
  kit ??= (async () => {
    const [{ default: create }, { VerovioToolkit: Kit }] = await Promise.all([import('verovio/wasm'), import('verovio/esm')]);
    return new Kit(await create());
  })();
  return kit;
}

export interface EngraveOptions { width: number; scale: number; oneLine?: boolean; /** píxeles libres bajo cada sistema para nombres y dedos */ below?: number }
export async function engrave(xml: string, o: EngraveOptions): Promise<string> {
  const k = await verovio();
  k.setOptions({
    scale: o.scale, pageWidth: Math.max(600, Math.round((o.width * 100) / o.scale)), pageHeight: 60000, adjustPageHeight: true, adjustPageWidth: !!o.oneLine,
    breaks: o.oneLine ? 'none' : 'auto', header: 'none', footer: 'none', pageMarginLeft: 30, pageMarginRight: 30, pageMarginTop: 60, pageMarginBottom: 60,
    spacingSystem: Math.min(48, 5 + Math.round((o.below ?? 0) / (o.scale * 0.09))), spacingNonLinear: 0.6, spacingLinear: o.below ? 0.34 : 0.28, lyricSize: 4, svgRemoveXlink: true, svgViewBox: false,
  });
  if (!k.loadData(xml)) throw new Error('No se pudo dibujar la partitura.');
  return k.renderToSVG(1);
}

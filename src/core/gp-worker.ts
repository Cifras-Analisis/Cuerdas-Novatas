// Abre archivos de Guitar Pro (3 a 8) con alphaTab. Va en su propio hilo: un archivo dañado o hecho para
// colgar la app no la detiene, porque quien lo pide puede cerrarlo.
import { importer, Settings } from '@coderline/alphatab/core';
import { convert } from './gp';

onmessage = (e: MessageEvent<Uint8Array>) => {
  try {
    const s = new Settings();
    s.importer.maxDecodingBufferSize = 40e6;
    postMessage({ ok: convert(importer.ScoreLoader.loadScoreFromBytes(e.data, s)) });
  } catch { postMessage({ error: 'No pude leer este archivo de Guitar Pro. Puede estar dañado o ser de una versión que no conozco.' }); }
};

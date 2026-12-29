// Analiza el micrófono fuera del hilo de audio: quita el sonido de la propia app y mide la altura cada ~11 ms.
import { Canceller } from './cancel';
import { Halver, PitchDetector } from './pitch';

interface Setup { port?: MessagePort; rate?: number; range?: [number, number]; ignore?: boolean }
let rate = 24000, ignore = true, low = false, det = new PitchDetector(24000, 60, 3200), two = new Halver();
const cancel = new Canceller();
let cost = 0, seen = 0;

interface Block { t: number; m: Float32Array; r: Float32Array; peak: number }
function hear({ t, m, r, peak }: Block) {
  const t0 = performance.now(), x = new Float32Array(256);
  if (ignore) cancel.run(m, r, x); else x.set(m);
  det.push(low ? two.run(x) : x);
  if (det.ready) {
    const d = det.detect();
    // tocar lo mismo que la app puede dejar sin fundamental lo que queda: la octava de arriba se toma con duda
    if (ignore && cancel.app > d.rms * 0.3) d.low = true;
    postMessage({ t: t - (ignore ? cancel.delay / rate : 0) - det.size / det.rate / 2, ...d, alone: ignore && cancel.alone, app: ignore ? cancel.app : 0, peak, x }, { transfer: [x.buffer] });
  }
  // en un teléfono lento el filtro se acorta antes que atrasarse
  cost += 0.02 * (performance.now() - t0 - cost);
  if (++seen > 200 && cost > (256 / rate) * 700) { cancel.narrow(16); seen = 0; }
}
onmessage = (e: MessageEvent<Setup>) => {
  const s = e.data;
  if (s.rate) rate = s.rate;
  if (s.ignore !== undefined) ignore = s.ignore;
  if (s.range) { low = s.range[1] < 1300; two = new Halver(); det = new PitchDetector(rate / (low ? 2 : 1), ...s.range); }
  if (s.port) { cancel.wake(); s.port.onmessage = (x: MessageEvent<Block>) => hear(x.data); }
};

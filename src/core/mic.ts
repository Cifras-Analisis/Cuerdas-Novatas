// Micrófono compartido por toda la app. El audio se analiza en memoria y nunca sale del equipo.
import { audio } from './audio';
import type { Frame } from './pitch';
import { presence, spectrum, WINDOW } from './poly';
import { settings } from './store';

type Listener = (f: Frame) => void;
interface Mic { stream: MediaStream; src: MediaStreamAudioSourceNode; node: AudioWorkletNode; spectrum: AnalyserNode }
let mic: Mic | null = null;
let opening: Promise<Mic> | null = null;
let range: [number, number] = [60, 3200];
const listeners = new Set<Listener>();
let idle: ReturnType<typeof setTimeout> | undefined;

async function open(): Promise<Mic> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este equipo no permite usar el micrófono.');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: settings.value.echo, noiseSuppression: false, autoGainControl: false, channelCount: 1, ...(settings.value.micId ? { deviceId: { ideal: settings.value.micId } } : {}) },
    });
  } catch (e) {
    const n = (e as DOMException).name;
    throw new Error(n === 'NotAllowedError' ? 'La app no tiene permiso para usar el micrófono. Actívalo en los ajustes del sistema y vuelve a intentarlo.'
      : n === 'NotFoundError' ? 'No encontré ningún micrófono conectado.' : 'No pude abrir el micrófono. Cierra otras apps que lo estén usando.');
  }
  const c = audio();
  await c.audioWorklet.addModule(new URL('detector.js', document.baseURI));
  const src = new MediaStreamAudioSourceNode(c, { mediaStream: stream });
  const node = new AudioWorkletNode(c, 'detector', { numberOfInputs: 1, numberOfOutputs: 1 });
  const spectrum = new AnalyserNode(c, { fftSize: WINDOW });
  src.connect(node); src.connect(spectrum);
  // salida muda: mantiene vivo el nodo en todos los navegadores
  node.connect(new GainNode(c, { gain: 0 })).connect(c.destination);
  node.port.postMessage({ min: range[0], max: range[1] });
  node.port.onmessage = (e: MessageEvent<Frame>) => hear(e.data);
  return { stream, src, node, spectrum };
}

/** Escucha el micrófono. Devuelve la función para dejar de hacerlo. */
export async function listen(fn: Listener, detect: [number, number]): Promise<() => void> {
  clearTimeout(idle);
  range = detect;
  if (!mic) { opening ??= open().finally(() => { opening = null; }); mic = await opening; }
  mic.node.port.postMessage({ min: detect[0], max: detect[1] });
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) { clearTimeout(idle); idle = setTimeout(closeMic, 1500); }
  };
}
export function closeMic() {
  if (!mic || listeners.size) return;
  mic.stream.getTracks().forEach((t) => t.stop());
  mic.src.disconnect(); mic.node.disconnect();
  mic = null;
}
/** Volumen mínimo para tomar algo por una nota. Sigue al ruido del cuarto, porque una guitarra a medio metro de un teléfono
 *  llega muy débil; el ajuste de sensibilidad lo escala y pone el máximo. */
let floor = 1;
export const threshold = () => { const g = settings.value.gate, k = g / 0.006; return Math.min(g, k * Math.max(0.0004, floor * 3)); };
function hear(f: Frame) {
  floor = Math.min(floor * 1.002, Math.max(f.rms, 1e-5));
  f.gate = threshold();
  listeners.forEach((l) => l(f));
}
export const micStream = () => mic?.stream ?? null;

let last: { t: number; db: Float32Array } = { t: -1, db: new Float32Array(0) };
const buf: Float32Array<ArrayBuffer> = new Float32Array(WINDOW);
/** Comprueba en el espectro si suenan estas notas a la vez. Devuelve 0..1 por nota; desde 0.5 cuenta como tocada. */
export function chordPresence(midis: number[], a4: number): number[] {
  if (!mic) return midis.map(() => 0);
  const t = mic.spectrum.context.currentTime;
  if (t !== last.t) { mic.spectrum.getFloatTimeDomainData(buf); last = { t, db: spectrum(buf) }; }
  return presence(last.db, mic.spectrum.context.sampleRate, midis, a4);
}

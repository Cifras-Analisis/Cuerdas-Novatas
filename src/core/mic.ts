// Micrófono compartido por toda la app. El audio se analiza en memoria y nunca sale del equipo.
import workletUrl from './pitch-worklet.ts?worker&url';
import { audio } from './audio';
import type { Frame } from './pitch';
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
  await c.audioWorklet.addModule(workletUrl);
  const src = new MediaStreamAudioSourceNode(c, { mediaStream: stream });
  const node = new AudioWorkletNode(c, 'detector', { numberOfInputs: 1, numberOfOutputs: 1 });
  const spectrum = new AnalyserNode(c, { fftSize: 16384, smoothingTimeConstant: 0 });
  src.connect(node); src.connect(spectrum);
  // salida muda: mantiene vivo el nodo en todos los navegadores
  node.connect(new GainNode(c, { gain: 0 })).connect(c.destination);
  node.port.postMessage({ min: range[0], max: range[1] });
  node.port.onmessage = (e: MessageEvent<Frame>) => listeners.forEach((l) => l(e.data));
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
export const micStream = () => mic?.stream ?? null;

/** Comprueba en el espectro si suenan las notas de un acorde. Devuelve 0..1 por nota. */
export function chordPresence(midis: number[], a4: number): number[] {
  if (!mic) return midis.map(() => 0);
  const an = mic.spectrum, n = an.frequencyBinCount, db = new Float32Array(n);
  an.getFloatFrequencyData(db);
  const hz = an.context.sampleRate / an.fftSize;
  const peak = (f: number, cents: number) => {
    const a = Math.max(1, Math.floor((f * 2 ** (-cents / 1200)) / hz)), b = Math.min(n - 1, Math.ceil((f * 2 ** (cents / 1200)) / hz));
    let m = -200; for (let i = a; i <= b; i++) m = Math.max(m, db[i]); return m;
  };
  const floor = [...db.subarray(0, Math.floor(4000 / hz))].sort((x, y) => x - y)[Math.floor(2000 / hz)] ?? -120;
  return midis.map((m) => {
    const f = a4 * 2 ** ((m - 69) / 12);
    let got = 0;
    for (const k of [1, 2, 3]) {
      // el semitono vecino sirve de referencia: si suena igual de fuerte, no es esta nota
      const on = peak(f * k, 30), side = Math.max(peak(f * k * 2 ** (1.5 / 12), 25), peak(f * k * 2 ** (-1.5 / 12), 25));
      if (on > -75 && on - floor > 18 && on - side > 6) got += k === 1 ? 0.6 : 0.3;
    }
    return Math.min(1, got);
  });
}

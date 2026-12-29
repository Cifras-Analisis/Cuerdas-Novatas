// Micrófono compartido por toda la app. El audio se analiza en memoria y nunca sale del equipo.
import { signal } from '@preact/signals';
import { audio, played } from './audio';
import type { MicInfo } from './miccheck';
import type { Frame } from './pitch';
import { presence, spectrum, WINDOW } from './poly';
import { settings } from './store';
import { tr } from '../i18n';

type Listener = (f: Frame) => void;
interface Mic { stream: MediaStream; src: MediaStreamAudioSourceNode; node: AudioWorkletNode; rate: number }
let mic: Mic | null = null, worker: Worker | null = null, raw = false;
let opening: Promise<Mic> | null = null;
let range: [number, number] = [60, 3200];
const listeners = new Set<Listener>();
/** Aviso para mostrar cuando el micrófono falla en mitad de algo. */
export const micTrouble = signal('');
let idle: ReturnType<typeof setTimeout> | undefined;

async function open(): Promise<Mic> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error(tr('Este equipo no permite usar el micrófono.'));
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      // el cancelador del navegador deforma las notas largas: el de la app conoce lo que suena y las respeta
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1, ...(settings.value.micId ? { deviceId: { ideal: settings.value.micId } } : {}) },
    });
  } catch (e) {
    const n = (e as DOMException).name;
    throw new Error(n === 'NotAllowedError' ? tr('La app no tiene permiso para usar el micrófono. Actívalo en los ajustes del sistema y vuelve a intentarlo.')
      : n === 'NotFoundError' ? tr('No encontré ningún micrófono conectado.') : tr('No pude abrir el micrófono. Cierra otras apps que lo estén usando.'));
  }
  const c = audio();
  await c.audioWorklet.addModule(new URL('detector.js', document.baseURI));
  const src = new MediaStreamAudioSourceNode(c, { mediaStream: stream });
  const node = new AudioWorkletNode(c, 'detector', { numberOfInputs: 2, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
  src.connect(node, 0, 0); played().connect(node, 0, 1);
  // salida muda: mantiene vivo el nodo en todos los navegadores
  node.connect(new GainNode(c, { gain: 0 })).connect(c.destination);
  const { port1, port2 } = new MessageChannel(), rate = c.sampleRate / 2;
  node.port.postMessage(port1, [port1]);
  if (!worker) { worker = new Worker(new URL('./mic-worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<Frame & { x: Float32Array }>) => { keep(e.data.x); app = Math.max(app * 0.94, e.data.app ?? 0); hear(e.data); }; }
  worker.postMessage({ port: port2, rate, range, ignore: settings.value.ignore && !raw }, [port2]);
  const track = stream.getAudioTracks()[0];
  // se desconectó o el sistema lo quitó: se intenta con el que quede, sin cortar la canción
  track.onended = () => { if (mic?.stream === stream) void reopen(); };
  track.onmute = () => { if (mic?.stream === stream) micTrouble.value = tr('El sistema silenció el micrófono. Actívalo para que pueda oírte.'); };
  return { stream, src, node, rate };
}
async function reopen() {
  drop();
  if (!listeners.size) return;
  try { opening ??= open().finally(() => { opening = null; }); mic = await opening; micTrouble.value = tr('El micrófono cambió. Sigo escuchando con el que está conectado.'); if (!listeners.size) closeMic(); } catch (e) { micTrouble.value = tr`Se desconectó el micrófono. ${(e as Error).message}`; }
}
/** Qué micrófono se usa y qué le hace el sistema. */
export function micInfo(): MicInfo {
  const t = mic?.stream.getAudioTracks()[0], g = t?.getSettings() ?? {}, on = (v: unknown) => v !== undefined && v !== false && v !== 'false';
  return { label: t?.label ?? '', rate: g.sampleRate ?? 0, muted: !!t?.muted, changes: [on(g.echoCancellation) && tr('cancelación de eco'), on(g.noiseSuppression) && tr('reducción de ruido'), on(g.autoGainControl) && tr('volumen automático')].filter((x): x is string => !!x) };
}

/** Escucha el micrófono. Devuelve la función para dejar de hacerlo. */
export async function listen(fn: Listener, detect: [number, number]): Promise<() => void> {
  clearTimeout(idle);
  range = detect;
  if (!mic) { opening ??= open().finally(() => { opening = null; }); mic = await opening; }
  worker!.postMessage({ range: detect, ignore: settings.value.ignore && !raw });
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) { clearTimeout(idle); idle = setTimeout(closeMic, 1500); }
  };
}
export function closeMic() { if (!listeners.size) drop(); }
function drop() {
  if (!mic) return;
  mic.stream.getTracks().forEach((t) => t.stop());
  mic.src.disconnect(); played().disconnect(mic.node); mic.node.disconnect();
  mic = null;
}
/** Volumen mínimo para tomar algo por una nota. Sigue al ruido del cuarto, porque una guitarra a medio metro de un teléfono
 *  llega muy débil; el ajuste de sensibilidad lo escala y pone el máximo. */
let floor = 1;
export const threshold = () => { const g = settings.value.gate, k = g / 0.006; return Math.min(g, k * Math.max(0.0004, floor * 3)); };
function hear(f: Frame) {
  if (!f.alone) floor = Math.min(floor * 1.002, Math.max(f.rms, 1e-5));
  f.gate = threshold();
  listeners.forEach((l) => l(f));
}
export const micStream = () => mic?.stream ?? null;

/** Oye también lo que suena la app: hace falta para medir el retardo. */
export function hearAll(on: boolean) { raw = on; worker?.postMessage({ ignore: settings.value.ignore && !on }); }

// últimos 170 ms ya limpios, para reconocer acordes
const LONG = WINDOW / 2, buf = new Float32Array(LONG);
let fresh = false, app = 0, db: Float32Array = new Float32Array(0);
function keep(x: Float32Array) { buf.copyWithin(0, x.length); buf.set(x, LONG - x.length); fresh = true; }
/** Comprueba en el espectro si suenan estas notas a la vez. Devuelve 0..1 por nota; desde 0.5 cuenta como tocada. */
export function chordPresence(midis: number[], a4: number): number[] {
  if (!mic) return midis.map(() => 0);
  if (fresh) { fresh = false; db = spectrum(buf, LONG); }
  // lo que queda es muy débil frente a lo que suena la app: es resto del altavoz
  if (app > 1e-3) { let e = 0; for (const v of buf) e += v * v; if (Math.sqrt(e / LONG) < app * 0.22) return midis.map(() => 0); }
  return presence(db, mic.rate, midis, a4);
}

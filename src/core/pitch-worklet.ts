// Corre en el hilo de audio: junta lo que oye el micrófono con lo que la app está sonando y lo pasa al analizador
// (mic-worker.ts). Aquí no se calcula nada pesado para que el sonido nunca se corte.
import { Halver } from './pitch';

declare const currentTime: number;
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(n: string, c: unknown): void;

class Detector extends AudioWorkletProcessor {
  private a = new Halver();
  private b = new Halver();
  private m = new Float32Array(256);
  private r = new Float32Array(256);
  private n = 0;
  private top = 0;
  private out: MessagePort | null = null;
  constructor() { super(); this.port.onmessage = (e: MessageEvent<MessagePort>) => { this.out = e.data; }; }
  private readonly silent = new Float32Array(128);
  process(inputs: Float32Array[][]) {
    const x = inputs[0]?.[0];
    if (!x) return true;
    const y = this.a.run(x), z = this.b.run(inputs[1]?.[0] ?? this.silent);
    for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > this.top) this.top = v; }
    for (let i = 0; i < y.length; i++) {
      this.m[this.n] = y[i]; this.r[this.n] = z[i];
      if (++this.n < 256) continue;
      this.out?.postMessage({ t: currentTime, m: this.m, r: this.r, peak: this.top }, [this.m.buffer, this.r.buffer]);
      this.m = new Float32Array(256); this.r = new Float32Array(256); this.n = 0; this.top = 0;
    }
    return true;
  }
}
registerProcessor('detector', Detector);

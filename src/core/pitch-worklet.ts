// Corre en el hilo de audio: recibe el micrófono y publica una medida cada ~12 ms.
import { Halver, PitchDetector } from './pitch';

declare const sampleRate: number;
declare const currentTime: number;
declare class AudioWorkletProcessor { readonly port: MessagePort }
declare function registerProcessor(n: string, c: unknown): void;

class Detector extends AudioWorkletProcessor {
  private half = new Halver();
  private two = new Halver();
  private low = false;
  private det = new PitchDetector(sampleRate / 2, 60, 3200);
  private acc = 0;
  private hop = 0;
  constructor() {
    super();
    this.setRange(60, 3200);
    this.port.onmessage = (e: MessageEvent<{ min: number; max: number }>) => this.setRange(e.data.min, e.data.max);
  }
  private setRange(min: number, max: number) {
    this.low = max < 1300; // instrumentos graves: otra decimación
    const rate = sampleRate / (this.low ? 4 : 2);
    this.det = new PitchDetector(rate, min, max);
    this.hop = Math.round(sampleRate * 0.012);
    this.acc = 0;
  }
  process(inputs: Float32Array[][]) {
    const x = inputs[0]?.[0];
    if (!x) return true;
    let y = this.half.run(x);
    if (this.low) y = this.two.run(y);
    this.det.push(y);
    this.acc += x.length;
    if (this.acc >= this.hop && this.det.ready) {
      this.acc = 0;
      const r = this.det.detect();
      const span = this.det.size / this.det.rate;
      this.port.postMessage({ t: currentTime - span / 2, ...r });
    }
    return true;
  }
}
registerProcessor('detector', Detector);

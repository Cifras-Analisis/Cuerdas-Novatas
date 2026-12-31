// Detector de altura: correlación cruzada normalizada (método McLeod) con refinado por
// varios periodos, que da precisión de ~1 cent también en las notas agudas.
import { FFT } from './fft';

export interface Frame { /** segundos del reloj de audio */ t: number; f: number; clarity: number; rms: number; /** la nota podría sonar en realidad una octava más abajo */ low?: boolean; /** volumen mínimo para no confundirla con el ruido del cuarto */ gate?: number; /** solo suena la app */ alone?: boolean; /** volumen con que la app se cuela en el micrófono */ app?: number; /** muestra más alta, sin filtrar: cerca de 1 está saturado */ peak?: number }

/** Filtro pasaaltos de cuarto orden: quita el retumbo del cuarto y de la mano sobre el equipo, que tapa las notas. */
class Highpass {
  private readonly k: number[][]; private readonly s = [0, 0, 0, 0];
  constructor(rate: number, fc: number) {
    const w = (2 * Math.PI * fc) / rate, c = Math.cos(w);
    this.k = [0.5412, 1.3066].map((q) => { const al = Math.sin(w) / (2 * q), a0 = 1 + al; return [(1 + c) / 2 / a0, -(1 + c) / a0, (-2 * c) / a0, (1 - al) / a0]; });
  }
  run(x: Float32Array): Float32Array {
    const y = new Float32Array(x.length), s = this.s;
    for (let i = 0; i < x.length; i++) {
      let v = x[i];
      for (let n = 0; n < 2; n++) { const [b0, b1, a1, a2] = this.k[n], o = b0 * v + s[2 * n]; s[2 * n] = b1 * v - a1 * o + s[2 * n + 1]; s[2 * n + 1] = b0 * v - a2 * o; v = o; }
      y[i] = v;
    }
    return y;
  }
}

interface Peak { /** periodo en muestras, sin refinar */ tau: number; h: number; max: number }
/** Muestras que caben en la transformada: 85 ms a 24 kHz, tres periodos de la nota más grave del piano. */
const N = 2048;

export class PitchDetector {
  /** señal sin retumbo, y la misma sin graves: un ruido grave tapa la fundamental, pero deja oír los armónicos */
  private readonly buf: Float32Array; private readonly thin: Float32Array;
  private readonly hp: Highpass; private readonly hp2: Highpass;
  private fill = 0;
  private readonly win: number;
  private readonly tauMax: number;
  private readonly tauMin: number;
  private readonly ncc: Float32Array; private readonly alt: Float32Array;
  private readonly fft = new FFT(N); private readonly re = new Float64Array(N); private readonly im = new Float64Array(N);
  readonly size: number;

  constructor(readonly rate: number, minF: number, maxF: number) {
    this.tauMax = Math.ceil(rate / minF) + 2;
    this.tauMin = Math.max(2, Math.floor(rate / maxF) - 1);
    // margen para medir varios periodos en notas agudas
    const span = Math.max(this.tauMax, Math.round(rate * 0.012)) + 2;
    this.win = Math.min(N - span, Math.max(Math.round(rate * 0.035), Math.round(this.tauMax * 1.3)));
    this.size = this.win + span;
    this.buf = new Float32Array(this.size); this.thin = new Float32Array(this.size);
    this.hp = new Highpass(rate, minF * 0.65); this.hp2 = new Highpass(rate, THIN);
    this.ncc = new Float32Array(span); this.alt = new Float32Array(span);
  }

  /** Añade muestras; conserva solo la ventana más reciente. */
  push(x: Float32Array) {
    const y = this.hp.run(x), n = y.length, add = (b: Float32Array, v: Float32Array) => { if (n >= this.size) b.set(v.subarray(n - this.size)); else { b.copyWithin(0, n); b.set(v, this.size - n); } };
    add(this.buf, y); add(this.thin, this.hp2.run(y));
    this.fill = Math.min(this.size, this.fill + n);
  }
  get ready() { return this.fill >= this.size; }

  private corr(b: Float32Array, tau: number): number {
    const w = this.win;
    let s = 0, e0 = 0, e1 = 0;
    for (let i = 0; i < w; i++) { const a = b[i], c = b[i + tau]; s += a * c; e0 += a * a; e1 += c * c; }
    return s / (Math.sqrt(e0 * e1) + 1e-12);
  }

  /** Parecido de la señal consigo misma `tau` muestras después, para todos los `tau`. Por transformada cuesta lo mismo buscar graves que agudos. */
  private scan(b: Float32Array, ncc: Float32Array): Peak | null {
    const { win: w, re, im, fft, size } = this, top = Math.min(this.tauMax, ncc.length - 1);
    // las dos señales (la ventana y todo lo que hay) van juntas en una sola transformada
    re.fill(0); im.fill(0);
    for (let i = 0; i < w; i++) re[i] = b[i];
    for (let i = 0; i < size; i++) im[i] = b[i];
    fft.run(re, im, 1);
    for (let k = 0; k <= N / 2; k++) {
      const m = (N - k) % N, ar = (re[k] + re[m]) / 2, ai = (im[k] - im[m]) / 2, br = (im[k] + im[m]) / 2, bi = (re[m] - re[k]) / 2;
      const r = ar * br + ai * bi, i = ar * bi - ai * br;
      re[k] = r; im[k] = i; re[m] = r; im[m] = m === k ? i : -i;
    }
    fft.run(re, im, -1);
    let e0 = 0;
    for (let i = 0; i < w; i++) e0 += b[i] * b[i];
    let e1 = e0;
    ncc[0] = 1;
    for (let tau = 1; tau <= top; tau++) { e1 += b[tau + w - 1] ** 2 - b[tau - 1] ** 2; ncc[tau] = re[tau] / N / (Math.sqrt(e0 * Math.max(e1, 1e-12)) + 1e-12); }
    let start = 1;
    while (start < top && ncc[start] > 0) start++; // sale del lóbulo de tau = 0
    const from = Math.max(this.tauMin, start);
    // Altura del pico entre muestras: sin interpolar, un agudo pierde frente a su octava grave
    const peaks: { t: number; h: number }[] = [];
    let max = 0;
    for (let t = from; t < top; t++) {
      if (ncc[t] <= ncc[t - 1] || ncc[t] < ncc[t + 1]) continue;
      const d = ncc[t - 1] - 2 * ncc[t] + ncc[t + 1];
      const h = d === 0 ? ncc[t] : ncc[t] - (ncc[t - 1] - ncc[t + 1]) ** 2 / (8 * d);
      peaks.push({ t, h });
      if (h > max) max = h;
    }
    const p = peaks.find((x) => x.h >= 0.88 * max);
    return p ? { tau: p.t, h: p.h, max } : null;
  }

  detect(): { f: number; clarity: number; rms: number; low?: boolean } {
    let b = this.buf, ncc = this.ncc, e = 0;
    for (let i = 0; i < this.size; i++) e += b[i] * b[i];
    const rms = Math.sqrt(e / this.size);
    if (rms < 1e-4) return { f: 0, clarity: 0, rms };
    let best = this.scan(b, ncc);
    if (!best || best.h < 0.9) {
      let q = 0; for (let i = 0; i < this.size; i++) q += this.thin[i] ** 2;
      const other = q > e * 0.01 ? this.scan(this.thin, this.alt) : null;
      if (other && other.h > (best?.h ?? 0) + 0.04) { best = other; b = this.thin; ncc = this.alt; }
    }
    if (!best || best.max < 0.3) return { f: 0, clarity: Math.max(0, best?.max ?? 0), rms };
    const { tau: first, h: height } = best, top = Math.min(this.tauMax, ncc.length - 1);
    let tau = parabola(ncc[first - 1], ncc[first], ncc[first + 1], first);
    // refina midiendo k periodos a la vez
    const lim = ncc.length - 2;
    for (let k = 2; k <= 12; k = k < 4 ? k + 1 : k + 3) {
      const c = Math.round(tau * k);
      if (c + 1 > lim) break;
      let [y0, y1, y2] = [this.corr(b, c - 1), this.corr(b, c), this.corr(b, c + 1)];
      let p = c;
      if (y0 > y1) { p--; y2 = y1; y1 = y0; y0 = this.corr(b, p - 1); } else if (y2 > y1 && p + 2 <= lim) { p++; y0 = y1; y1 = y2; y2 = this.corr(b, p + 1); }
      const d = y0 - 2 * y1 + y2;
      if (y1 < y0 || y1 < y2 || y1 - (d ? (y0 - y2) ** 2 / (8 * d) : 0) < 0.75 * height) break;
      tau = parabola(y0, y1, y2, p) / k;
    }
    // Si a dos periodos se parece bastante más que a uno, el armónico 2 tapó a la fundamental. Con las muestras de
    // nueve instrumentos, así son casi todos los errores de octava, y en las notas bien leídas la diferencia no pasa de 0,02.
    const two = Math.round(tau * 2), low = two + 1 < top && Math.max(ncc[two - 1], ncc[two], ncc[two + 1]) - height > 0.025;
    return { f: this.rate / tau, clarity: Math.min(1, height), rms, low };
  }
}
const THIN = 140;

function parabola(a: number, b: number, c: number, x: number) {
  const d = a - 2 * b + c;
  return d === 0 ? x : x + (0.5 * (a - c)) / d;
}

/** Filtro pasabajos + decimación por 2, para gastar la cuarta parte de CPU. */
export class Halver {
  private z = new Float32Array(12);
  private odd = false;
  private readonly h: number[];
  constructor() {
    // FIR de media banda (ventana de Hamming, 11 coeficientes)
    const N = 11, m = 5;
    this.h = Array.from({ length: N }, (_, i) => {
      const n = i - m;
      const s = n === 0 ? 0.5 : Math.sin((Math.PI * n) / 2) / (Math.PI * n);
      return s * (0.54 + 0.46 * Math.cos((Math.PI * n) / m));
    });
    const sum = this.h.reduce((a, b) => a + b, 0);
    this.h = this.h.map((x) => x / sum);
  }
  run(x: Float32Array): Float32Array {
    const out = new Float32Array((x.length + (this.odd ? 1 : 0)) >> 1);
    let k = 0;
    for (let i = 0; i < x.length; i++) {
      this.z.copyWithin(0, 1); this.z[10] = x[i];
      this.odd = !this.odd;
      if (this.odd) continue;
      let s = 0;
      for (let j = 0; j < 11; j++) s += this.z[j] * this.h[j];
      out[k++] = s;
    }
    return out.subarray(0, k);
  }
}

/** Por debajo de esta altura (Hz), las cuerdas son tan gruesas que nunca suenan del todo limpias. */
export const THICK = 130;

/** Volumen mínimo para tomar algo por una nota. Sigue al ruido del cuarto, porque una guitarra a medio metro de un teléfono
 *  llega muy débil, y los graves más todavía. */
export class Gate {
  private floor = 1;
  /** `most`: el ajuste de sensibilidad. Lo escala y pone el máximo. */
  next(f: Pick<Frame, 'f' | 'rms' | 'clarity' | 'alone'>, most: number): number {
    // Mientras suena una nota casi no sube: si no, tras un rato tocando seguido dejaría de oír las más débiles
    if (!f.alone) this.floor = Math.min(this.floor * (f.clarity > 0.8 ? 1.0002 : 1.002), Math.max(f.rms, 1e-5));
    // un grave poco nítido se parece a un retumbo: tiene que sonar bastante más fuerte que el cuarto, sin tope
    if (f.f < THICK && f.clarity < 0.8) return Math.max(this.at(most), this.floor * 6);
    // una altura muy nítida no puede ser ruido: se acepta con menos volumen
    return this.at(most, f.clarity > 0.9 ? 1.8 : 3);
  }
  at(most: number, over = 3) { return Math.min(most, (most / 0.006) * Math.max(0.0004, this.floor * over)); }
}

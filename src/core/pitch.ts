// Detector de altura: correlación cruzada normalizada (método McLeod) con refinado por
// varios periodos, que da precisión de ~1 cent también en las notas agudas.
export interface Frame { /** segundos del reloj de audio */ t: number; f: number; clarity: number; rms: number; /** la nota podría sonar en realidad una octava más abajo */ low?: boolean; /** volumen mínimo para no confundirla con el ruido del cuarto */ gate?: number; /** solo suena la app */ alone?: boolean; /** volumen con que la app se cuela en el micrófono */ app?: number; /** muestra más alta, sin filtrar: cerca de 1 está saturado */ peak?: number }

export class PitchDetector {
  private buf: Float32Array;
  private fill = 0;
  private readonly win: number;
  private readonly tauMax: number;
  private readonly tauMin: number;
  private readonly ncc: Float32Array;
  readonly size: number;

  constructor(readonly rate: number, minF: number, maxF: number) {
    this.tauMax = Math.ceil(rate / minF) + 2;
    this.tauMin = Math.max(2, Math.floor(rate / maxF) - 1);
    this.win = Math.min(2048, Math.max(Math.round(rate * 0.035), Math.round(this.tauMax * 1.3)));
    // margen para medir varios periodos en notas agudas
    this.size = this.win + Math.max(this.tauMax, Math.round(rate * 0.012)) + 2;
    this.buf = new Float32Array(this.size);
    this.ncc = new Float32Array(this.size - this.win);
  }

  /** Añade muestras; conserva solo la ventana más reciente. */
  push(x: Float32Array) {
    const n = x.length;
    if (n >= this.size) this.buf.set(x.subarray(n - this.size));
    else { this.buf.copyWithin(0, n); this.buf.set(x, this.size - n); }
    this.fill = Math.min(this.size, this.fill + n);
  }
  get ready() { return this.fill >= this.size; }

  private corr(tau: number): number {
    const b = this.buf, w = this.win;
    let s = 0, e0 = 0, e1 = 0;
    for (let i = 0; i < w; i++) { const a = b[i], c = b[i + tau]; s += a * c; e0 += a * a; e1 += c * c; }
    return s / (Math.sqrt(e0 * e1) + 1e-12);
  }

  detect(): { f: number; clarity: number; rms: number; low?: boolean } {
    const b = this.buf, w = this.win, ncc = this.ncc;
    let e = 0;
    for (let i = 0; i < this.size; i++) e += b[i] * b[i];
    const rms = Math.sqrt(e / this.size);
    if (rms < 1e-4) return { f: 0, clarity: 0, rms };
    let e0 = 0, e1 = 0;
    for (let i = 0; i < w; i++) e0 += b[i] * b[i];
    e1 = e0;
    const top = Math.min(this.tauMax, ncc.length - 1);
    ncc[0] = 1;
    let max = 0;
    for (let tau = 1; tau <= top; tau++) {
      e1 += b[tau + w - 1] ** 2 - b[tau - 1] ** 2;
      let s = 0;
      for (let i = 0; i < w; i++) s += b[i] * b[i + tau];
      ncc[tau] = s / (Math.sqrt(e0 * Math.max(e1, 1e-12)) + 1e-12);
    }
    let start = 1;
    while (start < top && ncc[start] > 0) start++; // sale del lóbulo de tau = 0
    const from = Math.max(this.tauMin, start);
    // Altura del pico entre muestras: sin interpolar, un agudo pierde frente a su octava grave
    const peaks: { t: number; h: number }[] = [];
    for (let t = from; t < top; t++) {
      if (ncc[t] <= ncc[t - 1] || ncc[t] < ncc[t + 1]) continue;
      const d = ncc[t - 1] - 2 * ncc[t] + ncc[t + 1];
      const h = d === 0 ? ncc[t] : ncc[t] - (ncc[t - 1] - ncc[t + 1]) ** 2 / (8 * d);
      peaks.push({ t, h });
      if (h > max) max = h;
    }
    if (max < 0.3) return { f: 0, clarity: Math.max(0, max), rms };
    const { t: first, h: height } = peaks.find((p) => p.h >= 0.88 * max)!;
    let tau = parabola(ncc[first - 1], ncc[first], ncc[first + 1], first);
    // refina midiendo k periodos a la vez
    const lim = ncc.length - 2;
    for (let k = 2; k <= 12; k = k < 4 ? k + 1 : k + 3) {
      const c = Math.round(tau * k);
      if (c + 1 > lim) break;
      let [y0, y1, y2] = [this.corr(c - 1), this.corr(c), this.corr(c + 1)];
      let p = c;
      if (y0 > y1) { p--; y2 = y1; y1 = y0; y0 = this.corr(p - 1); } else if (y2 > y1 && p + 2 <= lim) { p++; y0 = y1; y1 = y2; y2 = this.corr(p + 1); }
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

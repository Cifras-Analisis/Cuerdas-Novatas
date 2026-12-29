// Quita del micrófono lo que la propia app está sonando (melodía, metrónomo, nota pedal).
// Se conoce exactamente lo que sale por el altavoz. Un filtro adaptativo aprende cómo llega ese sonido al micrófono
// (retardo, cuarto, altavoz) y lo resta. Lo que queda, por la distorsión del altavoz, se atenúa por frecuencias.
// Filtro de Kalman por bloques en frecuencia: aprende rápido con la cuenta de entrada y casi no se mueve cuando toca la persona.

export class FFT {
  private readonly rev: Uint16Array; private readonly c: Float64Array; private readonly s: Float64Array;
  constructor(readonly n: number) {
    const bits = Math.log2(n);
    this.rev = new Uint16Array(n); this.c = new Float64Array(n / 2); this.s = new Float64Array(n / 2);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); this.rev[i] = r; }
    for (let i = 0; i < n / 2; i++) { this.c[i] = Math.cos((2 * Math.PI * i) / n); this.s[i] = Math.sin((2 * Math.PI * i) / n); }
  }
  /** Transformada en el sitio. `dir` = 1 directa, -1 inversa (sin dividir por n). */
  run(re: Float64Array, im: Float64Array, dir: 1 | -1) {
    const { n, rev, c, s } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const wr = c[k], wi = -dir * s[k], a = i + j, b = a + half, xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}

const B = 256, N = 512;
/** Hasta dónde se modela el eco: 151 de 257 frecuencias, unos 7 kHz. Más arriba casi no suena nada de la app. */
const K = 151;
/** Ventana de la segunda etapa: 1024 muestras con avance de 256. */
const M = 1024, KM = M / 2 + 1;

/** Energía mínima de la persona frente al eco (unos -18 dB). */
const SHY = 0.015;

export class Canceller {
  /** muestras que se retrasa la salida */
  readonly delay = M - B;
  private readonly fft = new FFT(N); private readonly big = new FFT(M);
  private readonly xr: Float64Array[]; private readonly xi: Float64Array[]; private readonly wr: Float64Array[]; private readonly wi: Float64Array[]; private readonly pv: Float64Array[]; private readonly x2: Float64Array[];
  private at = 0; private turn = 0;
  private readonly past = new Float64Array(N);
  private readonly psi = new Float64Array(K).fill(1e-6); private readonly den = new Float64Array(K);
  private readonly a = new Float64Array(N); private readonly b = new Float64Array(N); private readonly er = new Float64Array(N); private readonly ei = new Float64Array(N);
  private readonly eh = new Float64Array(M); private readonly yh = new Float64Array(M); private readonly out = new Float64Array(M); private readonly win = new Float64Array(M);
  private readonly p = new Float64Array(M); private readonly q = new Float64Array(M); private readonly u = new Float64Array(M); private readonly v = new Float64Array(M);
  private readonly gain = new Float64Array(KM).fill(1); private readonly ee = new Float64Array(KM); private readonly yy = new Float64Array(KM);
  private readonly leak = new Float64Array(KM).fill(0.05);
  /** bloques con sonido de la app desde que se abrió el micrófono */
  private learned = 0;
  /** tramos del filtro en uso: al principio todos; después, solo donde llegó el eco */
  private lo = 0; private hi: number;
  /** volumen del eco estimado */
  app = 0;
  /** la app suena y lo que queda es solo resto suyo: nadie más está tocando */
  alone = false;
  private quiet = 0;
  private eOut = 0; private eApp = 0; private open = 1;

  /** `blocks`: cuánto retardo cubre, en bloques de 256 muestras. */
  constructor(private readonly blocks = 48) {
    this.hi = blocks;
    const make = (v = 0) => Array.from({ length: blocks }, () => new Float64Array(K).fill(v));
    this.xr = make(); this.xi = make(); this.wr = make(); this.wi = make(); this.pv = make(1); this.x2 = make();
    for (let i = 0; i < M; i++) this.win[i] = Math.sqrt(0.5 * (1 - Math.cos((2 * Math.PI * (i + 0.5)) / M)) / 2);
  }
  /** Al volver a abrir el micrófono el retardo puede ser otro: conserva lo aprendido, pero lo pone en duda. */
  wake() {
    this.lo = 0; this.hi = this.blocks; this.learned = 0;
    for (let p = 0; p < this.blocks; p++) for (let k = 0; k < K; k++) this.pv[p][k] = Math.max(this.pv[p][k], 0.02, this.wr[p][k] ** 2 + this.wi[p][k] ** 2);
  }
  /** Se queda con los `n` tramos seguidos donde está casi todo el eco. Gasta menos y se equivoca menos. */
  narrow(n: number) {
    if (this.hi - this.lo <= n) return;
    const e = this.wr.map((r, p) => { let t = 0; for (let k = 0; k < K; k++) t += r[k] * r[k] + this.wi[p][k] * this.wi[p][k]; return t; });
    let best = -1, at = 0;
    for (let i = this.lo; i + n <= this.hi; i++) { let t = 0; for (let p = i; p < i + n; p++) t += e[p]; if (t > best * 1.001) { best = t; at = i; } }
    this.lo = at; this.hi = at + n;
    for (let p = 0; p < this.blocks; p++) if (p < at || p >= at + n) { this.wr[p].fill(0); this.wi[p].fill(0); }
  }

  /** Recibe 256 muestras del micrófono y de lo que sonó. Escribe 256 ya limpias en `clean`. */
  run(mic: Float32Array, ref: Float32Array, clean: Float32Array) {
    const { fft, xr, xi, wr, wi, pv, x2, blocks: P, a, b, er, ei, past, psi, den } = this;
    past.copyWithin(0, B); for (let i = 0; i < B; i++) past[B + i] = ref[i];
    a.set(past); b.fill(0); fft.run(a, b, 1);
    this.at = (this.at + P - 1) % P;
    const now = this.at, lo = this.lo, hi = this.hi, x0 = xr[now], y0 = xi[now], q0 = x2[now];
    let power = 0;
    for (let k = 0; k < K; k++) { x0[k] = a[k]; y0[k] = b[k]; power += q0[k] = a[k] * a[k] + b[k] * b[k]; }

    // si la app lleva rato callada no hay nada que restar
    this.quiet = power > 1e-9 ? 0 : this.quiet + 1;
    if (this.quiet > P) {
      this.eh.copyWithin(0, B); this.yh.copyWithin(0, B); this.yh.fill(0, M - B);
      for (let i = 0; i < B; i++) this.eh[M - B + i] = mic[i];
      this.suppress(clean); return;
    }

    // eco estimado
    a.fill(0); b.fill(0);
    for (let p = lo; p < hi; p++) { const j = (now + p) % P, X = xr[j], Y = xi[j], R = wr[p], I = wi[p]; for (let k = 0; k < K; k++) { a[k] += X[k] * R[k] - Y[k] * I[k]; b[k] += X[k] * I[k] + Y[k] * R[k]; } }
    mirror(a, b, N); fft.run(a, b, -1);
    er.fill(0); ei.fill(0);
    const e = this.eh, y = this.yh;
    e.copyWithin(0, B); y.copyWithin(0, B);
    for (let i = 0; i < B; i++) { const est = a[B + i] / N, d = mic[i] - est; y[M - B + i] = est; e[M - B + i] = d; er[B + i] = d; }
    fft.run(er, ei, 1);

    // ganancia de Kalman: grande mientras no conoce el camino, mínima cuando suena la persona
    const ratio = B / N, A2 = 0.999995;
    den.fill(0);
    for (let p = lo; p < hi; p++) { const q = x2[(now + p) % P], V = pv[p]; for (let k = 0; k < K; k++) den[k] += q[k] * V[k]; }
    let sum = 0;
    for (let k = 0; k < K; k++) {
      psi[k] = 0.8 * psi[k] + 0.2 * (er[k] * er[k] + ei[k] * ei[k]);
      const g = 1 / (ratio * den[k] + psi[k] + 1e-7);
      sum += ratio * den[k] * g; den[k] = g; er[k] *= g; ei[k] *= g;
    }
    for (let p = lo; p < hi; p++) {
      const j = (now + p) % P, X = xr[j], Y = xi[j], q = x2[j], V = pv[p], R = wr[p], I = wi[p];
      for (let k = 0; k < K; k++) {
        const v = V[k];
        R[k] += v * (X[k] * er[k] + Y[k] * ei[k]); I[k] += v * (X[k] * ei[k] - Y[k] * er[k]);
        V[k] = A2 * (1 - ratio * v * q[k] * den[k]) * v + (1 - A2) * (R[k] * R[k] + I[k] * I[k]) + 1e-10;
      }
    }
    if (power > 1e-3 && ++this.learned === 260) this.narrow(28);
    // cada tramo del filtro debe durar un bloque: se corrigen unos cuantos por turno
    for (let c = 0; c < 6; c++) {
      const p = this.turn = this.turn + 1 >= hi || this.turn < lo ? lo : this.turn + 1;
      a.fill(0); b.fill(0); for (let k = 0; k < K; k++) { a[k] = wr[p][k]; b[k] = wi[p][k]; }
      mirror(a, b, N); fft.run(a, b, -1);
      for (let i = 0; i < B; i++) { a[i] /= N; b[i] = 0; a[B + i] = 0; b[B + i] = 0; }
      fft.run(a, b, 1); for (let k = 0; k < K; k++) { wr[p][k] = a[k]; wi[p][k] = b[k]; }
    }
    this.suppress(clean);
  }

  /** Atenúa lo que el filtro no pudo restar. `leak` es la parte del eco estimado que se cuela en cada frecuencia. */
  private suppress(clean: Float32Array) {
    const { big, win, p, q, u, v, gain, ee, yy, leak, out } = this;
    for (let i = 0; i < M; i++) { p[i] = this.eh[i] * win[i]; q[i] = 0; u[i] = this.yh[i] * win[i]; v[i] = 0; }
    big.run(p, q, 1); big.run(u, v, 1);
    for (let k = 0; k < KM; k++) {
      const E = p[k] * p[k] + q[k] * q[k], Y = u[k] * u[k] + v[k] * v[k];
      ee[k] = 0.6 * ee[k] + 0.4 * E; yy[k] = 0.6 * yy[k] + 0.4 * Y;
      if (yy[k] > 1e-7) {
        // baja en cuanto ve menos residuo y sube despacio: así la nota de la persona no se confunde con eco
        const r = Math.min(1, ee[k] / yy[k]);
        leak[k] = r < leak[k] ? leak[k] + 0.25 * (r - leak[k]) : leak[k] * 1.004 + 1e-6;
        leak[k] = Math.min(0.35, Math.max(0.0005, leak[k]));
      }
    }
    for (let k = 0; k < KM; k++) {
      let l = 0; for (let j = Math.max(0, k - 2); j <= Math.min(KM - 1, k + 2); j++) l = Math.max(l, leak[j] * yy[j]);
      const g = Math.max(0.03, 1 - Math.sqrt((5 * l) / (ee[k] + 1e-12)));
      gain[k] = g < gain[k] ? g : gain[k] + 0.5 * (g - gain[k]);
    }
    // por encima de lo que se modela, igual que en el último tramo modelado
    const last = 2 * (K - 1); let hi = 0; for (let k = last - 40; k < last; k++) hi += gain[k] / 40;
    for (let k = last; k < KM; k++) gain[k] = hi;
    for (let k = 0; k < KM; k++) { p[k] *= gain[k]; q[k] *= gain[k]; }
    mirror(p, q, M); big.run(p, q, -1);
    for (let i = 0; i < M; i++) out[i] += (p[i] / M) * win[i];
    // Si lo que queda es muy débil frente a lo que sonó la app, es resto del altavoz y no una persona tocando.
    let o = 0, app = 0; for (let i = 0; i < B; i++) { o += out[i] * out[i]; app += this.yh[i] * this.yh[i]; }
    this.eOut = 0.7 * this.eOut + 0.3 * o; this.eApp = Math.max(0.85 * this.eApp, 0.7 * this.eApp + 0.3 * app);
    this.app = Math.sqrt(this.eApp / B);
    this.alone = this.eApp > B * 1e-7 && this.eOut < SHY * this.eApp;
    const from = this.open, to = this.open = this.alone ? Math.max(0, from - 0.5) : 1;
    for (let i = 0; i < B; i++) clean[i] = out[i] * (from + ((to - from) * i) / B);
    out.copyWithin(0, B); out.fill(0, M - B);
  }
}
function mirror(re: Float64Array, im: Float64Array, n: number) { im[0] = 0; im[n / 2] = 0; for (let k = 1; k < n / 2; k++) { re[n - k] = re[k]; im[n - k] = -im[k]; } }

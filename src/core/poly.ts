// ¿Suenan estas notas a la vez? Compara cada armónico esperado con sus semitonos vecinos.
export const WINDOW = 8192, SIZE = 16384;
const cos = new Float64Array(SIZE / 2), sin = new Float64Array(SIZE / 2), hann = new Float64Array(WINDOW);
for (let i = 0; i < SIZE / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / SIZE); sin[i] = Math.sin((2 * Math.PI * i) / SIZE); }
for (let i = 0; i < WINDOW; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WINDOW);

/** Espectro en dB de las últimas `W` muestras (potencia de dos, hasta WINDOW). */
export function spectrum(x: Float32Array, W = WINDOW): Float32Array {
  const S = W * 2, q = WINDOW / W, re = new Float64Array(S), im = new Float64Array(S), from = x.length - W;
  for (let i = 0; i < W; i++) re[i] = x[from + i] * hann[i * q];
  for (let i = 1, j = 0; i < S; i++) { let b = S >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let n = 2; n <= S; n <<= 1) {
    const h = n >> 1, st = SIZE / n;
    for (let i = 0; i < S; i += n) for (let k = 0; k < h; k++) {
      const c = cos[k * st], s = -sin[k * st], a = i + k, b = a + h, r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c;
      re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
    }
  }
  const db = new Float32Array(S / 2);
  for (let i = 0; i < db.length; i++) db[i] = 10 * Math.log10((re[i] * re[i] + im[i] * im[i]) / (W * W * 0.0625) + 1e-14);
  return db;
}

/** 0..1 por nota: qué parte de sus armónicos sobresale. A partir de 0.5 se da por tocada. */
export function presence(db: Float32Array, rate: number, midis: number[], a4 = 440): number[] {
  const hz = rate / (db.length * 2), res = (2 * rate) / db.length; // medio lóbulo principal de la ventana
  let top = -200;
  for (let i = Math.floor(60 / hz); i < Math.min(db.length, 5000 / hz); i++) top = Math.max(top, db[i]);
  if (top < -80) return midis.map(() => 0);
  const peak = (f: number, w: number) => { let m = -200; for (let i = Math.max(1, Math.round((f - w) / hz)), e = Math.min(db.length - 1, Math.round((f + w) / hz)); i <= e; i++) if (db[i] > m) m = db[i]; return m; };
  return midis.map((m) => {
    const f0 = a4 * 2 ** ((m - 69) / 12);
    let sum = 0, all = 0;
    for (let k = 1; k <= 10; k++) {
      // las cuerdas reales estiran un poco los armónicos altos
      const f = f0 * k * Math.sqrt(1 + 0.0002 * k * k), semi = f * 0.0595;
      if (f > 5000) break;
      if (semi < res * 0.62) continue;
      const w = Math.max(hz, semi * 0.3), on = peak(f, w), side = Math.max(peak(f - semi, w * 0.7), peak(f + semi, w * 0.7));
      const weight = k === 1 ? 2 : k === 2 ? 1 : k === 3 ? 1.4 : 0.8 / Math.sqrt(k / 4);
      all += weight;
      if (on < top - 52) continue;
      sum += weight * Math.max(0, Math.min(1, (on - side - 1) / 6));
      if (all > 5.2) break;
    }
    return all ? sum / all : 0;
  });
}

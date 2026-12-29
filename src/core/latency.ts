// Mide cuánto tarda un sonido en salir por el altavoz y volver por el micrófono.
import { audio, now, output } from './audio';
import { median } from './judge';
import { hearAll, listen } from './mic';
import { tr } from '../i18n';

export async function measureLatency(): Promise<number> {
  hearAll(true);
  try { return await measure(); } finally { hearAll(false); }
}
async function measure(): Promise<number> {
  const heard: { t: number; rms: number }[] = [];
  const off = await listen((f) => heard.push({ t: f.t, rms: f.rms }), [300, 3000]);
  const c = audio(), t0 = now() + 0.7, times = Array.from({ length: 6 }, (_, i) => t0 + i * 0.65);
  for (const t of times) {
    const o = new OscillatorNode(c, { frequency: 880 }), g = new GainNode(c, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.004); g.gain.setValueAtTime(0.7, t + 0.13); g.gain.linearRampToValueAtTime(0, t + 0.14);
    o.connect(g).connect(output()); o.start(t); o.stop(t + 0.15);
  }
  await new Promise((r) => setTimeout(r, (times[5] - now() + 0.8) * 1000));
  off();
  const found: number[] = [];
  for (const t of times) {
    const w = heard.filter((h) => h.t > t - 0.12 && h.t < t + 0.5);
    if (!w.length) continue;
    const top = Math.max(...w.map((h) => h.rms)), base = median(w.filter((h) => h.t < t).map((h) => h.rms));
    if (top < base * 3 || top < 0.002) continue;
    // la ventana de medida está centrada: cruza la mitad justo cuando llega el sonido
    const half = base + (top - base) / 2, i = w.findIndex((h) => h.rms >= half);
    if (i > 0) { const a = w[i - 1], b = w[i]; found.push(a.t + ((half - a.rms) / (b.rms - a.rms || 1)) * (b.t - a.t) - t); }
  }
  if (found.length < 3) throw new Error(tr('El micrófono no oyó los pitidos. Sube el volumen, quita los audífonos y vuelve a probar en silencio.'));
  const m = median(found);
  if (found.filter((x) => Math.abs(x - m) < 0.03).length < 3) throw new Error(tr('Hubo mucho ruido y la medida no es fiable. Prueba otra vez en silencio.'));
  return Math.max(0, Math.round(m * 1000));
}

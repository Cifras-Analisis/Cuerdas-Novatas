import { useRef } from 'preact/hooks';
import { color, fit, useFrame } from './ui';
import type { Play } from '../core/player';
import type { NoteResult } from '../core/judge';
import { nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export interface TracePoint { q: number; m: number }
interface Props {
  plays: Play[]; pos: () => number; trace: { current: TracePoint[] }; results: { current: Map<string, NoteResult> }; fifths: number; quarterSeconds: () => number;
}

/** Pista de afinación: las notas pedidas son franjas; la línea es lo que se está tocando. */
export function PitchLane({ plays, pos, trace, results, fifths, quarterSeconds }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef({ lo: 60, hi: 72 });
  useFrame(() => {
    const c = ref.current;
    if (!c || !c.clientWidth) return;
    const [x, W, H] = fit(c);
    const s = settings.value, q = pos(), spq = quarterSeconds();
    const nowX = W * 0.36, pxq = Math.max(46, Math.min(150, (W / 5.5) * spq));
    const from = q - nowX / pxq - 0.5, to = q + (W - nowX) / pxq + 0.5;
    const near = plays.filter((p) => p.on + p.dur > from && p.on < to);
    // la altura visible sigue a las notas cercanas, con suavidad
    if (near.length) {
      let lo = Math.min(...near.map((p) => p.midi)) - 2, hi = Math.max(...near.map((p) => p.midi)) + 2;
      if (hi - lo < 9) { const m = (hi + lo) / 2; lo = m - 4.5; hi = m + 4.5; }
      const v = view.current;
      v.lo += (lo - v.lo) * 0.12; v.hi += (hi - v.hi) * 0.12;
    }
    const { lo, hi } = view.current;
    const Y = (m: number) => H - 10 - ((m - lo) / (hi - lo)) * (H - 20), X = (p: number) => nowX + (p - q) * pxq;
    const semi = (H - 20) / (hi - lo);
    x.lineWidth = 1; x.strokeStyle = color('line');
    for (let m = Math.ceil(lo); m <= hi; m++) { x.globalAlpha = 0.55; x.beginPath(); x.moveTo(0, Y(m)); x.lineTo(W, Y(m)); x.stroke(); }
    x.globalAlpha = 1;
    x.font = '650 13px "Albert Sans Variable", sans-serif'; x.textBaseline = 'middle';
    for (const p of near) {
      const r = results.current.get(p.key), a = X(p.on) + 1.5, w = Math.max(5, p.dur * pxq - 3), y = Y(p.midi);
      const k = r ? { bien: 'ok', alto: 'high', bajo: 'low', otra: 'miss', falta: 'miss' }[r.verdict] : p.on <= q && p.on + p.dur > q ? 'resin' : 'primary';
      const band = Math.max(9, semi * (s.tolerance / 50));
      x.fillStyle = color(k);
      x.globalAlpha = 0.17; x.beginPath(); x.roundRect(a, y - semi * 0.5, w, semi, 5); x.fill();
      x.globalAlpha = r?.verdict === 'falta' ? 0.25 : k === 'high' ? 0.92 : 0.5; x.beginPath(); x.roundRect(a, y - band / 2, w, band, 4); x.fill();
      if (k === 'high') { x.globalAlpha = 0.6; x.strokeStyle = color('high-line'); x.lineWidth = 1; x.stroke(); }
      x.globalAlpha = 1;
      if (w > 22) { x.fillStyle = color('ink'); x.fillText(nameOf(spell(p.midi, fifths, s.spelling), { system: s.names, acc: s.acc, fifths }), a + 4, y - semi * 0.5 - 8 < 6 ? y + semi * 0.5 + 9 : y - semi * 0.5 - 8); }
      if (r && (r.verdict === 'alto' || r.verdict === 'bajo') && w > 30) { x.fillStyle = color(k === 'high' ? 'ink' : k); x.fillText(`${r.verdict === 'alto' ? '↑' : '↓'}${Math.abs(r.cents)}`, a + 4 + (w > 60 ? 26 : 0), y - semi * 0.5 - 8 < 6 ? y + semi * 0.5 + 9 : y - semi * 0.5 - 8); }
    }
    x.strokeStyle = color('resin'); x.lineWidth = 2; x.beginPath(); x.moveTo(nowX, 0); x.lineTo(nowX, H); x.stroke();
    // trazo de lo tocado, con el color de su estado
    x.lineWidth = 3.2; x.lineCap = 'round'; x.lineJoin = 'round';
    let prev: TracePoint | null = null;
    for (const t of trace.current) {
      if (t.q < from) { prev = null; continue; }
      if (prev && t.q - prev.q < 0.12 / spq && t.q >= prev.q && Math.abs(t.m - prev.m) < 1.2) {
        const on = near.filter((p) => p.on <= t.q && p.on + p.dur > t.q).sort((a, b) => Math.abs(a.midi - t.m) - Math.abs(b.midi - t.m))[0];
        const d = on ? (t.m - on.midi) * 100 : 0;
        x.strokeStyle = color(!on || Math.abs(d) > 100 ? 'miss' : Math.abs(d) <= s.tolerance ? 'ok' : d > 0 ? 'high' : 'low');
        x.beginPath(); x.moveTo(X(prev.q), Y(prev.m)); x.lineTo(X(t.q), Y(t.m));
        // el blanco lleva un borde oscuro para que se vea también en el tema claro
        if (on && d > s.tolerance && d <= 100) { const c = x.strokeStyle; x.strokeStyle = color('high-line'); x.lineWidth = 5.6; x.stroke(); x.strokeStyle = c; x.lineWidth = 3.2; }
        x.stroke();
      }
      prev = t;
    }
    const last = trace.current[trace.current.length - 1];
    if (last && q - last.q < 0.25 / spq) { x.fillStyle = color('ink'); x.beginPath(); x.arc(X(last.q), Math.max(6, Math.min(H - 6, Y(last.m))), 5.5, 0, 7); x.fill(); }
  });
  return <canvas ref={ref} aria-label={tr('Pista de afinación: por encima de la franja estás alto, por debajo estás bajo')} />;
}

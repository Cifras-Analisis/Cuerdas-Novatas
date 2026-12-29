import { useRef } from 'preact/hooks';
import { color, fit, useFrame } from './ui';
import { settings } from '../core/store';
import { tr } from '../i18n';

/** Medidor de cents con historial: el tiempo baja por la pantalla, el centro es la nota exacta. */
export function Gauge({ read }: { read: () => number | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hist = useRef<(number | null)[]>([]);
  const shown = useRef(0);
  useFrame(() => {
    const c = ref.current;
    if (!c || !c.clientWidth) return;
    const [x, W, H] = fit(c);
    const v = read(), tol = Math.min(settings.value.tolerance, 8);
    hist.current.unshift(v); hist.current.length = Math.min(hist.current.length, 110);
    if (v !== null) shown.current += (v - shown.current) * 0.25;
    const mid = W / 2, half = Math.min(mid - 24, 320), X = (cents: number) => mid + (Math.max(-52, Math.min(52, cents)) / 50) * half;
    const top = 44;
    x.fillStyle = color('ok'); x.globalAlpha = 0.16; x.fillRect(X(-tol), 0, X(tol) - X(-tol), H); x.globalAlpha = 1;
    x.textAlign = 'center'; x.font = '600 12.5px "Albert Sans Variable", sans-serif';
    for (let k = -50; k <= 50; k += 5) {
      const big = k % 25 === 0;
      x.strokeStyle = color(big ? 'dim' : 'line'); x.lineWidth = big ? 2 : 1;
      x.beginPath(); x.moveTo(X(k), top - (big ? 16 : 8)); x.lineTo(X(k), top); x.stroke();
      if (big) { x.fillStyle = color('dim'); x.fillText(k > 0 ? `+${k}` : String(k), X(k), 18); }
    }
    hist.current.forEach((h, i) => {
      if (h === null) return;
      x.globalAlpha = 1 - i / 115;
      x.fillStyle = color(Math.abs(h) <= tol ? 'ok' : h > 0 ? 'high' : 'low');
      const y = top + 6 + i * ((H - top - 8) / 110);
      if (h > tol) { const c = x.fillStyle; x.fillStyle = color('high-line'); x.fillRect(X(h) - 3.5, y, 7, 2.4); x.fillStyle = c; }
      x.fillRect(X(h) - 2.5, y, 5, 2.4);
    });
    x.globalAlpha = 1;
    if (v !== null) {
      const px = X(shown.current);
      x.fillStyle = color(Math.abs(shown.current) <= tol ? 'ok' : shown.current > 0 ? 'high' : 'low');
      x.beginPath(); x.moveTo(px, top + 2); x.lineTo(px - 11, top - 20); x.lineTo(px + 11, top - 20); x.closePath(); x.fill();
      if (shown.current > tol) { x.strokeStyle = color('high-line'); x.lineWidth = 1.5; x.stroke(); }
    }
  });
  return <div class="gauge"><canvas ref={ref} aria-label={tr('Desviación en cents')} /></div>;
}

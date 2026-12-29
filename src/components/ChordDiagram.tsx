import type { Shape } from '../core/chords';
import type { Instrument } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export function ChordDiagram({ ins, shape, title, size = 150, fifths = 0, state }: { ins: Instrument; shape: Shape; title?: string; size?: number; fifths?: number; state?: (boolean | null)[] }) {
  const s = settings.value, n = ins.strings.length, on = shape.frets.filter((f) => f > 0), hi = Math.max(...on, 0);
  const base = hi <= 4 ? 1 : Math.min(...on), rows = Math.max(4, hi - base + 1), g = 22, h = 27, x0 = 26, y0 = title ? 52 : 28, W = (n - 1) * g + 44, H = y0 + rows * h + 26;
  const X = (i: number) => x0 + (s.leftHanded ? n - 1 - i : i) * g;
  return <svg viewBox={`0 0 ${W} ${H}`} width={size} style="max-width:100%;display:block" role="img" aria-label={tr`Acorde ${title ?? ''}: ${shape.frets.map((f) => (f < 0 ? 'x' : f)).join(' ')}`}>
    {title && <text x={W / 2} y="18" text-anchor="middle" font-size="19" style="font-family:var(--display);font-weight:600" fill="var(--ink)">{title}</text>}
    {Array.from({ length: rows + 1 }, (_, r) => <line x1={x0} x2={x0 + (n - 1) * g} y1={y0 + r * h} y2={y0 + r * h} stroke={r === 0 && base === 1 ? 'var(--ink)' : 'var(--line)'} stroke-width={r === 0 && base === 1 ? 4 : 1.4} stroke-linecap="round" />)}
    {ins.strings.map((_, i) => <line x1={X(i)} x2={X(i)} y1={y0} y2={y0 + rows * h} stroke="var(--dim)" stroke-width={2.1 - (i / n) * 1.1} />)}
    {base > 1 && <text x={x0 - 13} y={y0 + h / 2 + 4} font-size="12" text-anchor="middle" font-weight="700" fill="var(--dim)">{base}</text>}
    {shape.barre && <rect x={Math.min(X(shape.barre.from), X(shape.barre.to)) - 9} width={Math.abs(X(shape.barre.to) - X(shape.barre.from)) + 18} y={y0 + (shape.barre.fret - base + 0.5) * h - 9} height="18" rx="9" fill="var(--f1)" />}
    {shape.frets.map((f, i) => {
      const st = state?.[i], ring = st === undefined || st === null ? null : st ? 'var(--ok)' : 'var(--warn)';
      return <g>
        {f <= 0 ? <text x={X(i)} y={y0 - 8} text-anchor="middle" font-size="13" font-weight="700" fill={f < 0 ? 'var(--miss)' : 'var(--ink)'}>{f < 0 ? '×' : '○'}</text>
          : <><circle cx={X(i)} cy={y0 + (f - base + 0.5) * h} r="9.500" fill={`var(--f${shape.fingers[i]})`} /><text x={X(i)} y={y0 + (f - base + 0.5) * h + 4.500} text-anchor="middle" font-size="12.500" font-weight="750" fill="var(--surface)">{shape.fingers[i]}</text></>}
        {ring && <circle cx={X(i)} cy={H - 21} r="3" fill={ring} />}
        {f >= 0 && <text x={X(i)} y={H - 5} text-anchor="middle" font-size="10.500" font-weight="650" fill="var(--dim)">{nameOf(spell(ins.strings[i] + f, fifths, s.spelling), { system: s.names })}</text>}
      </g>;
    })}
  </svg>;
}

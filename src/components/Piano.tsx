import { mod, nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export interface KeyMark { midi: number; finger?: number; kind?: 'ahora' | 'sigue' | 'escala' | 'raiz' | 'bien' | 'mal'; label?: string }
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const isW = (m: number) => WHITE.includes(mod(m, 12));

export function Piano({ from, to, marks, onTap, onUp, fifths = 0, height = 130, names }: { from: number; to: number; marks: KeyMark[]; onTap?: (m: number) => void; onUp?: (m: number) => void; fifths?: number; height?: number; names?: boolean }) {
  while (!isW(from)) from--;
  while (!isW(to)) to++;
  const s = settings.value;
  const whites: number[] = [];
  for (let m = from; m <= to; m++) if (isW(m)) whites.push(m);
  const w = Math.max(22, Math.min(46, 900 / whites.length)), W = w * whites.length, h = height, bh = h * 0.62, bw = w * 0.6;
  const xOf = (m: number) => (isW(m) ? whites.indexOf(m) * w : (whites.indexOf(m - 1) + 1) * w - bw / 2);
  const fill = (k: KeyMark) => k.kind === 'bien' ? 'var(--ok)' : k.kind === 'mal' ? 'var(--warn)' : k.finger ? (k.finger === 5 ? 'var(--ok)' : `var(--f${k.finger})`) : k.kind === 'raiz' ? 'var(--resin)' : 'var(--primary)';
  const all: number[] = [];
  for (let m = from; m <= to; m++) all.push(m);
  const mark = new Map(marks.map((k) => [k.midi, k]));
  const key = (m: number) => {
    const k = mark.get(m), wh = isW(m), x = xOf(m), kw = wh ? w : bw, kh = wh ? h : bh;
    const label = k?.label ?? nameOf(spell(m, fifths, s.spelling), { system: s.names, acc: s.acc, fifths });
    return <g onPointerDown={onTap && (() => onTap(m))} onPointerUp={onUp && (() => onUp(m))} onPointerLeave={onUp && (() => onUp(m))} style={onTap ? 'cursor:pointer;touch-action:manipulation' : ''}>
      <rect x={x + 0.5} y="0.5" width={kw - 1} height={kh - 1} rx="3" fill={k && k.kind !== 'sigue' ? fill(k) : wh ? '#fdfdfb' : '#1a2523'} stroke="#8fa39d" stroke-width="1" />
      {k?.kind === 'sigue' && <rect x={x + 2} y="1" width={kw - 4} height={kh - 3} rx="3" fill={fill(k)} fill-opacity="0.2" stroke={fill(k)} stroke-opacity="0.45" stroke-width="2" />}
      {k && <text x={x + kw / 2} y={kh - 22} text-anchor="middle" font-size={wh ? 13 : 11} font-weight="750" opacity={k.kind === 'sigue' ? 0.65 : 1} fill={k.kind === 'sigue' ? (wh ? '#12211f' : '#fff') : 'var(--surface)'}>{k.finger ?? ''}</text>}
      {(k || (names && wh)) && <text x={x + kw / 2} y={kh - 7} text-anchor="middle" font-size={wh ? 12 : 9.5} font-weight="650" fill={k && k.kind !== 'sigue' ? 'var(--surface)' : wh ? '#4c6660' : '#fff'}>{label}</text>}
    </g>;
  };
  return <svg class="keys" viewBox={`0 0 ${W} ${h}`} style={`max-height:${h * 1.5}px`} role="img" aria-label={tr('Teclado de piano')}>{all.filter(isW).map(key)}{all.filter((m) => !isW(m)).map(key)}</svg>;
}

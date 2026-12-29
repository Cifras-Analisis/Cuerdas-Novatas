import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Instrument } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export interface Mark { string: number; fret: number; finger?: number; label?: string; kind?: 'ahora' | 'sigue' | 'escala' | 'raiz' | 'bien' | 'mal'; text?: string }
interface Props {
  ins: Instrument; marks: Mark[]; frets?: number; fifths?: number;
  /** dónde está sonando de verdad: cuerda y traste con decimales */ live?: { string: number; fret: number; state: 'bien' | 'alto' | 'bajo' } | null;
  onTap?: (string: number, fret: number) => void; vertical?: boolean; names?: boolean;
}
const FC = ['var(--f0)', 'var(--f1)', 'var(--f2)', 'var(--f3)', 'var(--f4)', 'var(--ok)'];
export const FINGER_NAMES = [tr('al aire'), tr('índice'), tr('medio'), tr('anular'), tr('meñique')];

/** Diapasón a escala: los trastes se acercan como en el instrumento real. */
export function Fingerboard({ ins, marks, frets = ins.family === 'arco' ? 9 : 7, fifths = 0, live, onTap, vertical, names = settings.value.labels }: Props) {
  const s = settings.value, bow = ins.family === 'arco', n = ins.strings.length;
  const box = useRef<SVGSVGElement>(null), [cw, setCw] = useState(700);
  // el dibujo se adapta al ancho para que los números siempre se lean
  useLayoutEffect(() => { const e = box.current!, ro = new ResizeObserver(() => { const w = e.clientWidth; if (w) setCw((o) => (Math.abs(o - w) > 6 ? w : o)); }); ro.observe(e); return () => ro.disconnect(); }, []);
  const L = vertical ? 560 : Math.max(frets > 9 ? 560 : 400, Math.min(900, cw)), gap = vertical ? (n > 4 ? 44 : 58) : n > 4 ? (cw < 480 ? 28 : 31) : 35, pad = 62, end = 22;
  const W = (n - 1) * gap;
  const len = L - pad - end;
  const at = (f: number) => (len * (1 - 2 ** (-f / 12))) / (1 - 2 ** (-(frets + 0.4) / 12));
  const spot = (f: number) => (f === 0 ? -26 : bow ? at(f) : at(f) - Math.min(20, (at(f) - at(f - 1)) * 0.42));
  const flip = s.leftHanded;
  // coordenadas (a lo largo, a lo ancho) -> pantalla
  const xy = (along: number, across: number): [number, number] => {
    if (vertical) return [34 + (flip ? W - across : across), pad + along];
    const x = pad + along;
    return [flip ? L - x : x, 24 + (W - across)];
  };
  // la letra de la cuerda que toca ahora se resalta
  const played = new Set(marks.filter((k) => k.kind === 'ahora').map((k) => k.string));
  const line = (a: [number, number], b: [number, number], p: Record<string, string | number>) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...p} />;
  const vw = vertical ? W + 92 : L, vh = vertical ? L : W + 58;
  const tapes = [2, 4, 5, 7].filter((f) => f <= frets);
  const inlay = [3, 5, 7, 9, 12, 15].filter((f) => f <= frets);
  const [bx, by] = xy(0, 0), [cx, cy] = xy(len, W);
  return <svg ref={box} class="fb" viewBox={`0 0 ${vw} ${vh}`} style={vertical ? 'max-height:62vh' : ''} role="img" aria-label={tr`Diapasón de ${ins.name}`}>
    <rect x={Math.min(bx, cx) - (vertical ? 16 : 0)} y={Math.min(by, cy) - (vertical ? 0 : 13)} width={Math.abs(cx - bx) + (vertical ? 32 : 0)} height={Math.abs(cy - by) + (vertical ? 0 : 26)} rx="5" fill="var(--raised)" />
    {line(xy(0, -13), xy(0, W + 13), { stroke: 'var(--ink)', 'stroke-width': 5, 'stroke-linecap': 'round' })}
    {Array.from({ length: frets }, (_, i) => i + 1).map((f) => bow
      ? line(xy(at(f), -13), xy(at(f), W + 13), s.tapes && tapes.includes(f) ? { stroke: 'var(--resin)', 'stroke-width': 3, opacity: 0.75 } : { stroke: 'var(--line)', 'stroke-width': 1.2 })
      : line(xy(at(f), -13), xy(at(f), W + 13), { stroke: 'var(--resin)', 'stroke-width': 2.4, opacity: 0.8 }))}
    {!bow && inlay.map((f) => { const c = xy((at(f) + at(f - 1)) / 2, f === 12 ? W * 0.25 : W / 2), d = xy((at(f) + at(f - 1)) / 2, W * 0.75); return <g fill="var(--line)"><circle cx={c[0]} cy={c[1]} r="6" />{f === 12 && <circle cx={d[0]} cy={d[1]} r="6" />}</g>; })}
    {Array.from({ length: frets }, (_, i) => i + 1).filter((f) => at(f) - at(f - 1) > 17 || f % 2 === 0 && at(f) - at(f - 2) > 17 || f === frets).filter((f, i, a) => f !== frets || !i || at(f) - at(a[i - 1]) > 17).map((f) => { const p = vertical ? [W + 34 + 34, xy(spot(f), 0)[1] + 5] : [xy(spot(f), 0)[0], vh - 5]; return <text x={p[0]} y={p[1]} text-anchor="middle" font-size="14" font-weight="650" fill="var(--dim)">{f}</text>; })}
    {ins.strings.map((m, i) => { const a = xy(0, i * gap), b = xy(len, i * gap); return line(a, b, { stroke: 'var(--ink)', 'stroke-width': 1 + ((Math.max(...ins.strings) - m) / 24) * 1.7, opacity: 0.75 }); })}
    {ins.strings.map((m, i) => { const [x, y] = xy(-52, i * gap); return <text x={vertical ? xy(0, i * gap)[0] : x} y={vertical ? 20 : y + 5} text-anchor="middle" font-size={s.names === 'solfeo' ? 16 : 18} font-weight="750" fill={played.has(i) ? 'var(--resin)' : 'var(--ink)'}>{nameOf(spell(m), { system: s.names })}</text>; })}
    {onTap && ins.strings.flatMap((_, i) => Array.from({ length: frets + 1 }, (_, f) => {
      const [x, y] = xy(f === 0 ? -26 : bow ? at(f) : (at(f) + at(f - 1)) / 2, i * gap);
      return <rect class="hit" x={x - Math.max(12, (at(f + 1) - at(f)) / 2)} y={y - gap / 2} width={Math.max(24, at(f + 1) - at(f))} height={gap} fill="transparent" onPointerDown={() => onTap(i, f)} />;
    }))}
    {marks.map((k) => {
      const [x, y] = xy(spot(k.fret), k.string * gap);
      const c = k.kind === 'bien' ? 'var(--ok)' : k.kind === 'mal' ? 'var(--warn)' : k.finger === undefined ? (k.kind === 'raiz' ? 'var(--resin)' : 'var(--primary)') : FC[k.finger];
      const next = k.kind === 'sigue', big = k.kind === 'ahora' || k.kind === 'bien' || k.kind === 'mal';
      const label = k.label ?? nameOf(spell(ins.strings[k.string] + k.fret, fifths, s.spelling), { system: s.names, acc: s.acc, fifths });
      const named = s.dot === 'nota' || k.finger === undefined, inside = k.text ?? (named ? label : String(k.finger));
      const r = big ? 15.5 : 13;
      // lo que viene se ve a través: solo la nota de ahora es un punto lleno
      return <g pointer-events="none" class={next ? 'soon' : ''}>
        <circle cx={x} cy={y} r={r} fill={c} fill-opacity={next ? 0.16 : 1} stroke={next ? c : 'var(--surface)'} stroke-opacity={next ? 0.45 : 1} stroke-width="2" />
        <text x={x} y={y + 5} text-anchor="middle" font-size={inside.length > 2 ? 11 : 14.5} font-weight="750" fill={next ? 'var(--ink)' : 'var(--surface)'} opacity={next ? 0.6 : 1}>{inside}</text>
        {names && k.fret > 0 && inside !== label && (big || !next) && <text x={x + r + 4} y={y - 6} font-size="14" font-weight="750" fill="var(--ink)" stroke="var(--raised)" stroke-width="4" paint-order="stroke">{label}</text>}
      </g>;
    })}
    {live && live.fret > -0.8 && live.fret <= frets + 0.4 && (() => {
      const [x, y] = xy(live.fret < 0.4 ? -26 + live.fret * 20 : bow ? at(live.fret) : spot(live.fret), live.string * gap);
      const c = live.state === 'bien' ? 'var(--ok)' : live.state === 'alto' ? 'var(--high)' : 'var(--low)';
      return <g pointer-events="none" fill="none"><circle cx={x} cy={y} r="20" stroke="var(--high-line)" stroke-width="6.5" /><circle cx={x} cy={y} r="20" stroke={c} stroke-width="4" /></g>;
    })()}
  </svg>;
}

export const FingerLegend = ({ ins }: { ins: Instrument }) => (ins.family === 'teclado' || ins.family === 'voz' ? null :
  <div class="legend">{(ins.id === 'contrabajo' ? [0, 1, 2, 4] : [0, 1, 2, 3, 4]).map((f) => <span><i class={`dot f${f}`} style="font-style:normal">{f}</i>{FINGER_NAMES[f]}</span>)}<span>{ins.family === 'arco' ? tr('Abajo, los semitonos desde la cuerda al aire.') : tr('Abajo, el número de cada traste.')}</span></div>);

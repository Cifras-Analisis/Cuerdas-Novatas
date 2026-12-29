import { useEffect, useRef, useState } from 'preact/hooks';
import { useFrame } from './ui';
import { loadSound, playNote } from '../core/audio';
import type { Instrument } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

/** Las cuerdas al aire del instrumento: se pueden pulsar, vibran y suenan. */
export function Strings({ ins }: { ins: Instrument }) {
  const s = settings.value;
  const notes = ins.strings.length ? ins.strings : ins.family === 'teclado' ? [48, 55, 60, 64, 67] : [57, 60, 64, 67];
  const gap = notes.length > 4 ? 34 : 44, W = 1000, H = notes.length * gap + 14;
  const amp = useRef<number[]>([]), born = useRef<number[]>([]), at = useRef<number[]>([]), paths = useRef<(SVGPathElement | null)[]>([]);
  const [moving, setMoving] = useState(false), last = useRef(-1);
  useEffect(() => { amp.current = notes.map(() => 0); born.current = notes.map(() => 0); at.current = notes.map(() => 0.3); }, [ins.id]);
  const lo = Math.min(...notes), hi = Math.max(...notes);
  const y = (i: number) => H - gap / 2 - 7 - i * gap;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  useFrame(() => {
    const t = performance.now() / 1000;
    let any = false;
    paths.current.forEach((p, i) => {
      if (!p) return;
      const a = amp.current[i] * Math.exp(-(t - born.current[i]) * (1.1 + (notes[i] - lo) / 28));
      if (a < 0.15) { p.setAttribute('d', `M0 ${y(i)}H${W}`); return; }
      any = true;
      const k = a * Math.sin(t * (46 + (notes[i] - lo) * 1.6)), x = at.current[i] * W;
      p.setAttribute('d', `M0 ${y(i)}C${x * 0.5} ${y(i)} ${x * 0.7} ${y(i) + k * 1.5} ${x} ${y(i) + k}S${x + (W - x) * 0.6} ${y(i)} ${W} ${y(i)}`);
    });
    if (!any) setMoving(false);
  }, moving);
  function pluck(i: number, x = 0.3) {
    void playNote(ins.sound, notes[i], { dur: 2, a4: s.a4, gain: 0.7 });
    if (still) return;
    amp.current[i] = Math.min(15, gap * 0.36); born.current[i] = performance.now() / 1000; at.current[i] = Math.max(0.08, Math.min(0.92, x));
    setMoving(true);
  }
  const find = (e: PointerEvent) => { const b = (e.currentTarget as Element).getBoundingClientRect(); const i = Math.round((H - gap / 2 - 7 - ((e.clientY - b.top) / b.height) * H) / gap); return [Math.max(0, Math.min(notes.length - 1, i)), (e.clientX - b.left) / b.width]; };
  return <div class="plucks"><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={`height:${H}px`} role="group" aria-label={tr`Cuerdas al aire de ${ins.name}`}
    onPointerDown={(e) => { const [i, x] = find(e); last.current = i; pluck(i, x); }} onPointerEnter={() => void loadSound(ins.sound)}
    onPointerMove={(e) => { if (!e.buttons) return; const [i, x] = find(e); if (i !== last.current) { last.current = i; pluck(i, x); } }}>
    {notes.map((m, i) => <g class="sline" role="button" tabIndex={0} aria-label={tr`Oír ${nameOf(spell(m), { system: s.names })}`} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pluck(i); } }}>
      <rect x="0" y={y(i) - gap / 2} width={W} height={gap} fill="transparent" />
      <path ref={(p) => { paths.current[i] = p; }} d={`M0 ${y(i)}H${W}`} fill="none" stroke={i < notes.length / 2 ? 'var(--resin)' : 'var(--dim)'} vector-effect="non-scaling-stroke" stroke-width={1.3 + ((hi - m) / Math.max(12, hi - lo)) * 2.6} />
    </g>)}
  </svg>{notes.map((m, i) => <span aria-hidden="true" style={`top:${y(i)}px`}>{nameOf(spell(m), { system: s.names })}</span>)}</div>;
}

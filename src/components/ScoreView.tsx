import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { forwardRef } from 'preact/compat';
import type { Finger } from '../core/fingering';
import type { Instrument } from '../core/instruments';
import { nameOf } from '../core/music';
import { engrave } from '../core/engrave';
import type { Timeline } from '../core/player';
import { type NoteEv, type Score } from '../core/score';
import { PARTS } from '../core/sections';
import { plainXml, sheetXml, TWIN, type Sheet } from '../core/tabview';
import { settings } from '../core/store';
import type { Verdict } from '../core/judge';
import { tr } from '../i18n';

export interface ScoreHandle {
  /** Coloca el cursor en una posición (negras) y desplaza la hoja si hace falta. */
  cursor(q: number): void;
  mark(ids: string[], v: Verdict | null, cents?: number): void;
  clear(): void;
}
interface Props {
  score: Score; line: Timeline; ins: Instrument; fingers: Map<string, Finger>; sheet?: Sheet; names: boolean; scale: number; selected?: string | null;
  /** compases elegidos para practicar */ range?: [number, number] | null; /** compás donde empieza cada parte */ cuts?: number[];
  /** si se dan, los límites se pueden arrastrar */ onRange?: (r: [number, number]) => void; onCut?: (i: number, bar: number) => void; onPart?: (i: number) => void;
  onNote?: (n: NoteEv, el: Element) => void; scroller?: { current: HTMLElement | null };
}
/** Un compás dibujado: dónde empieza y termina, y su sistema. */
interface Box { x0: number; x1: number; top: number; height: number }
interface Spot { q: number; x: number; top: number; height: number; sys: number }

export const ScoreView = forwardRef<ScoreHandle, Props>(function ScoreView({ score, line, ins, fingers, sheet = 'partitura', names, scale, selected, range, cuts, onRange, onCut, onPart, onNote, scroller }, ref) {
  const box = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), cur = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null);
  const spots = useRef<Spot[]>([]);
  const [width, setWidth] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [error, setError] = useState('');
  const lastSys = useRef(-1), lastQ = useRef(0), below = useRef(0), tagged = names || fingers.size > 0;
  const place = useRef<Map<string, { x: number; y: number; bottom: number; sys: number }>>(new Map());
  const [boxes, setBoxes] = useState<Box[]>([]);
  // mientras se arrastra un límite la hoja no persigue al cursor, y se usan siempre los datos del último dibujo
  const dragging = useRef(false), live = useRef({ onRange, onCut });
  live.current = { onRange, onCut };

  useLayoutEffect(() => {
    const e = box.current!;
    const ro = new ResizeObserver(() => { const w = Math.round(e.clientWidth); if (w) setWidth((o) => (Math.abs(o - w) > 8 ? w : o)); });
    ro.observe(e);
    return () => ro.disconnect();
  }, []);

  // la tablatura depende de la digitación; la partitura no, y así no se redibuja al cambiar un dedo
  const placed = sheet === 'partitura' ? null : fingers, two = sheet === 'partitura' && score.notes.some((n) => n.staff > 1);
  useEffect(() => {
    if (!width) return;
    let live = true;
    engrave(placed ? sheetXml(score, ins, placed, sheet) : plainXml(score), { width, scale, below: tagged ? 40 + (two ? 32 : 0) : 0 }).then((svg) => { if (live) { page.current!.innerHTML = svg; setError(''); setDrawn((d) => d + 1); } }).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [score, width, scale, tagged, sheet, placed, ins]);

  // Mapa de posiciones: dónde está cada nota en la hoja ya dibujada
  useLayoutEffect(() => {
    if (!drawn) return;
    const o = box.current!.getBoundingClientRect();
    const sys = [...page.current!.querySelectorAll('g.system')].map((s) => s.getBoundingClientRect());
    const p = new Map<string, { x: number; y: number; bottom: number; sys: number }>();
    page.current!.querySelectorAll('g.note').forEach((g) => {
      const h = (g.querySelector('.notehead') ?? g).getBoundingClientRect();
      const y = h.top + h.height / 2;
      let k = sys.findIndex((r) => y >= r.top - 4 && y <= r.bottom + 4);
      if (k < 0) k = 0;
      p.set(g.id, { x: h.left + h.width / 2 - o.left, y: h.top - o.top, bottom: h.bottom - o.top, sys: k });
    });
    place.current = p;
    const seen = new Map<number, Spot>();
    for (const n of line.plays) {
      const a = p.get(n.id);
      if (!a || seen.has(n.on)) continue;
      const r = sys[a.sys];
      seen.set(n.on, { q: n.on, x: a.x, top: r ? r.top - o.top : a.y - 40, height: r ? r.height : 80, sys: a.sys });
    }
    // el ancho de un compás es el de su pentagrama; las ligaduras y matices que sobresalen no cuentan
    setBoxes([...page.current!.querySelectorAll('g.measure')].map((m) => {
      const l = (m.querySelector('g.staff > path') ?? m).getBoundingClientRect(), y = l.top + l.height / 2, r = sys.find((x) => y >= x.top - 4 && y <= x.bottom + 4) ?? l;
      return { x0: l.left - o.left, x1: l.right - o.left, top: r.top - o.top, height: r.height };
    }));
    spots.current = [...seen.values()].sort((a, b) => a.q - b.q);
    lastSys.current = -1;
    api.current.cursor(spots.current[0]?.q ?? 0);
    drawTags(sys.map((r) => r.bottom - o.top));
  }, [drawn, line]);

  // Nombres y dedos bajo cada sistema
  const [tags, setTags] = useState<{ x: number; y: number; label: string; finger?: number; num?: string }[]>([]);
  const bottoms = useRef<number[]>([]);
  const s = settings.value;
  function drawTags(b?: number[]) {
    if (b) bottoms.current = b;
    const top = new Map<string, NoteEv>();
    for (const n of score.notes) if (!n.grace && (two || n.staff === 1)) { const k = `${n.on.toFixed(3)}/${n.part}/${n.staff}`; const e = top.get(k); if (!e || n.midi > e.midi) top.set(k, n); }
    setTags([...top.values()].flatMap((n) => {
      const a = place.current.get(n.id);
      if (!a) return [];
      const f = ins.family === 'voz' ? undefined : fingers.get(n.id);
      if (!names && !f) return [];
      return [{ x: a.x, y: (bottoms.current[a.sys] ?? a.y) + 5 + (n.staff - 1) * 32, label: !names ? '' : nameOf(n.written, { system: s.names, acc: s.acc, fifths: score.measures[n.measure]?.fifths ?? 0, octave: s.octaves }), finger: f?.finger, num: f && String(ins.family === 'teclado' || s.under === 'dedo' ? f.finger : f.fret) }];
    }));
  }
  useEffect(() => { if (drawn) drawTags(); }, [names, fingers, s.names, s.acc, s.octaves, s.under]);

  useEffect(() => {
    page.current?.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel'));
    if (selected) for (const i of [selected, TWIN + selected]) page.current?.querySelector(`[id="${CSS.escape(i)}"]`)?.classList.add('sel');
  }, [selected, drawn]);

  // Franjas del tramo elegido, una por sistema
  const bands: { x: number; y: number; w: number; h: number }[] = [];
  if (range) for (const b of boxes.slice(range[0], range[1] + 1)) {
    const l = bands[bands.length - 1];
    if (l && l.y === b.top - 6 && b.x0 >= l.x) l.w = b.x1 - l.x; else bands.push({ x: b.x0, y: b.top - 6, w: b.x1 - b.x0, h: b.height + 12 });
  }
  /** Compás más cercano a un punto de la pantalla. */
  const barAt = (cx: number, cy: number, edge: 'x0' | 'x1') => {
    const o = box.current!.getBoundingClientRect(), x = cx - o.left, y = cy - o.top;
    let best = 0, d = Infinity;
    boxes.forEach((b, i) => { const v = Math.max(0, b.top - y, y - b.top - b.height) * 4 + Math.abs(b[edge] - x); if (v < d) { d = v; best = i; } });
    return best;
  };
  /** Arrastra un límite con el dedo o el ratón, o lo mueve con las flechas. Cerca del borde, la hoja avanza sola. */
  const grip = (at: number, edge: 'x0' | 'x1', move: (bar: number) => void, tap?: () => void) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault(); e.stopPropagation();
      const el = e.currentTarget as HTMLElement, sc = scroller?.current;
      let x = e.clientX, y = e.clientY, last = at, moved = false, frame = 0;
      dragging.current = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* el puntero ya se soltó */ }
      const go = () => {
        if (sc) { const r = sc.getBoundingClientRect(), v = y > r.bottom - 34 ? 7 : y < r.top + 34 ? -7 : 0; if (v && moved) sc.scrollTo({ top: sc.scrollTop + v, behavior: 'instant' }); }
        if (moved) { const b = barAt(x, y, edge); if (b !== last) { last = b; move(b); } }
        frame = requestAnimationFrame(go);
      };
      frame = requestAnimationFrame(go);
      const step = (v: PointerEvent) => { if (Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) > 6) moved = true; x = v.clientX; y = v.clientY; };
      const end = () => { dragging.current = false; cancelAnimationFrame(frame); el.removeEventListener('pointermove', step); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); if (!moved) tap?.(); };
      el.addEventListener('pointermove', step); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    },
    onClick: (e: MouseEvent) => e.stopPropagation(),
    onKeyDown: (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); move(Math.max(0, Math.min(boxes.length - 1, at + d))); } else if (e.key === 'Enter') tap?.(); },
  });
  const [r0, r1] = range ?? [0, boxes.length - 1], from = boxes[r0], to = boxes[r1];

  const api = useRef<ScoreHandle>({
    cursor(q) {
      const a = spots.current;
      lastQ.current = q;
      if (!a.length || !cur.current) return;
      let lo = 0, hi = a.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m].q <= q + 1e-6) lo = m; else hi = m - 1; }
      const c = a[lo], n = a[lo + 1];
      let x = c.x;
      if (n && q > c.q) { const u = Math.min(1, (q - c.q) / (n.q - c.q)); x = n.sys === c.sys && n.x > c.x ? c.x + (n.x - c.x) * u : c.x + 26 * u; }
      cur.current.style.transform = `translate(${x}px, ${c.top - 8}px)`;
      cur.current.style.height = `${c.height + 16}px`;
      if (c.sys !== lastSys.current) {
        lastSys.current = c.sys;
        const sc = scroller?.current;
        // el pentagrama con los dedos y nombres que lleva debajo; si no cabe entero, lo que se recorta es el margen de arriba
        if (sc && !dragging.current) { const free = sc.clientHeight - c.height - below.current; sc.scrollTo({ top: Math.max(0, free > 0 ? c.top - Math.min(60, free / 2) : c.top - free), behavior: 'smooth' }); }
      }
    },
    mark(ids, v, cents) {
      for (const id of ids.flatMap((i) => [i, TWIN + i])) {
        const g = page.current?.querySelector(`[id="${CSS.escape(id)}"]`);
        g?.classList.remove('v-bien', 'v-alto', 'v-bajo', 'v-otra', 'v-falta');
        if (v) g?.classList.add(`v-${v}`);
      }
      marks.current?.querySelector(`[data-id="${CSS.escape(ids[0])}"]`)?.remove();
      const a = place.current.get(ids[0]);
      if (!v || v === 'bien' || !a || !marks.current) return;
      const e = document.createElement('span');
      e.className = `cents ${v === 'alto' ? 'high' : v === 'bajo' ? 'low' : 'miss'}`;
      e.dataset.id = ids[0];
      e.textContent = v === 'alto' ? `↑${Math.abs(cents ?? 0)}` : v === 'bajo' ? `↓${Math.abs(cents ?? 0)}` : v === 'otra' ? '✕' : '·';
      e.style.left = `${a.x}px`;
      e.style.top = `${a.y - 3}px`;
      marks.current.append(e);
    },
    clear() {
      page.current?.querySelectorAll('.v-bien,.v-alto,.v-bajo,.v-otra,.v-falta').forEach((g) => g.classList.remove('v-bien', 'v-alto', 'v-bajo', 'v-otra', 'v-falta'));
      if (marks.current) marks.current.innerHTML = '';
    },
  });
  useImperativeHandle(ref, () => api.current);
  useEffect(() => {
    const sc = scroller?.current;
    if (!sc) return;
    let h = sc.clientHeight;
    const ro = new ResizeObserver(() => { if (Math.abs(sc.clientHeight - h) < 8) return; h = sc.clientHeight; lastSys.current = -1; api.current.cursor(lastQ.current); });
    ro.observe(sc);
    return () => ro.disconnect();
  }, []);

  const click = (e: MouseEvent) => {
    const g = (e.target as Element).closest('g.note');
    const n = g && score.notes.find((x) => x.ids.includes(g.id.replace(TWIN, '')));
    if (g && n) onNote?.(n, g);
  };
  const extra = tagged ? 42 + (two ? 32 : 0) : 8;
  below.current = extra;
  return <div class="score" ref={box} onClick={click} style={`padding-bottom:${extra}px`}>
    {bands.map((b) => <div class="loopband" style={`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`} />)}
    <div class="cursor" ref={cur} />
    <div ref={page} />
    {tags.map((t) => <span class="tag" style={`left:${t.x}px;top:${t.y}px`}>{t.finger !== undefined && <i class={`dot f${t.finger}`} style="font-style:normal">{t.num}</i>}{t.label}</span>)}
    <div ref={marks} />
    {onCut && cuts && cuts.length > 1 && cuts.map((c, i) => boxes[c] && <button class="letter" key={`p${i}`} style={`left:${Math.max(0, boxes[c].x0 - 24)}px;top:${Math.max(0, boxes[c].top - 6)}px`} aria-label={tr`Parte ${PARTS[i]}: empieza en el compás ${score.measures[c]?.label}${i ? tr('. Arrástrala para moverla') : ''}`} {...grip(c, 'x0', (b) => { if (i) live.current.onCut?.(i, b); }, () => onPart?.(i))}>{PARTS[i]}</button>)}
    {onRange && from && to && <>
      <button class="grip" style={`left:${from.x0}px;top:${from.top - 6}px;height:${from.height + 12}px`} aria-label={tr`Inicio: compás ${score.measures[r0]?.label}. Arrástralo para cambiarlo`} {...grip(r0, 'x0', (b) => live.current.onRange?.([Math.min(b, r1), r1]))}><i>{tr('Inicio¦marca')}</i></button>
      <button class="grip end" style={`left:${to.x1}px;top:${to.top - 6}px;height:${to.height + 12}px`} aria-label={tr`Final: compás ${score.measures[r1]?.label}. Arrástralo para cambiarlo`} {...grip(r1, 'x1', (b) => live.current.onRange?.([r0, Math.max(b, r0)]))}><i>{tr('Final')}</i></button>
    </>}
    {!drawn && !error && <p class="dim" style="padding:28px">{score.notes.length > 1500 ? tr('Dibujando la partitura. Es larga: tarda unos segundos…') : tr('Dibujando la partitura…')}</p>}
    {error && <p class="err" style="padding:28px">{error}</p>}
  </div>;
});

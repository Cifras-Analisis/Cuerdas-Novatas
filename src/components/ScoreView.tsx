import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { forwardRef } from 'preact/compat';
import type { Finger } from '../core/fingering';
import type { Instrument } from '../core/instruments';
import { nameOf } from '../core/music';
import { engrave } from '../core/engrave';
import type { Timeline } from '../core/player';
import { xmlOf, type NoteEv, type Score } from '../core/score';
import { settings } from '../core/store';
import type { Verdict } from '../core/judge';

export interface ScoreHandle {
  /** Coloca el cursor en una posición (negras) y desplaza la hoja si hace falta. */
  cursor(q: number): void;
  mark(ids: string[], v: Verdict | null, cents?: number): void;
  clear(): void;
}
interface Props {
  score: Score; line: Timeline; ins: Instrument; fingers: Map<string, Finger>; names: boolean; scale: number; selected?: string | null;
  loop?: [number, number] | null; onNote?: (n: NoteEv, el: Element) => void; scroller?: { current: HTMLElement | null };
}
interface Spot { q: number; x: number; top: number; height: number; sys: number }

export const ScoreView = forwardRef<ScoreHandle, Props>(function ScoreView({ score, line, ins, fingers, names, scale, selected, loop, onNote, scroller }, ref) {
  const box = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), cur = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null);
  const spots = useRef<Spot[]>([]);
  const [width, setWidth] = useState(0);
  const [drawn, setDrawn] = useState(0);
  const [error, setError] = useState('');
  const lastSys = useRef(-1), lastQ = useRef(0), below = useRef(0), tagged = names || fingers.size > 0;
  const place = useRef<Map<string, { x: number; y: number; bottom: number; sys: number }>>(new Map());
  const [bands, setBands] = useState<{ x: number; y: number; w: number; h: number }[]>([]);

  useLayoutEffect(() => {
    const e = box.current!;
    const ro = new ResizeObserver(() => { const w = Math.round(e.clientWidth); if (w) setWidth((o) => (Math.abs(o - w) > 8 ? w : o)); });
    ro.observe(e);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    let live = true;
    engrave(xmlOf(score), { width, scale, below: tagged ? 40 + (score.notes.some((n) => n.staff > 1) ? 32 : 0) : 0 }).then((svg) => { if (live) { page.current!.innerHTML = svg; setError(''); setDrawn((d) => d + 1); } }).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [score, width, scale, tagged]);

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
    for (const n of score.notes) if (!n.grace) { const k = `${n.on.toFixed(3)}/${n.part}/${n.staff}`; const e = top.get(k); if (!e || n.midi > e.midi) top.set(k, n); }
    setTags([...top.values()].flatMap((n) => {
      const a = place.current.get(n.id);
      if (!a) return [];
      const f = ins.family === 'voz' ? undefined : fingers.get(n.id);
      if (!names && !f) return [];
      return [{ x: a.x, y: (bottoms.current[a.sys] ?? a.y) + 5 + (n.staff - 1) * 32, label: !names ? '' : nameOf(n.written, { system: s.names, acc: s.acc, fifths: score.measures[n.measure]?.fifths ?? 0, octave: s.octaves }), finger: f?.finger, num: f && String(ins.family === 'teclado' || s.dot === 'dedo' ? f.finger : f.fret) }];
    }));
  }
  useEffect(() => { if (drawn) drawTags(); }, [names, fingers, s.names, s.acc, s.octaves, s.dot]);

  useEffect(() => {
    page.current?.querySelectorAll('.sel').forEach((e) => e.classList.remove('sel'));
    if (selected) page.current?.querySelector(`[id="${CSS.escape(selected)}"]`)?.classList.add('sel');
  }, [selected, drawn]);

  useEffect(() => {
    if (!loop || !drawn) { setBands([]); return; }
    const by = new Map<number, Spot[]>();
    spots.current.filter((x) => x.q >= loop[0] - 1e-6 && x.q < loop[1] - 1e-6).forEach((x) => by.set(x.sys, [...(by.get(x.sys) ?? []), x]));
    setBands([...by.values()].map((g) => { const xs = g.map((x) => x.x); return { x: Math.min(...xs) - 16, y: g[0].top - 6, w: Math.max(...xs) - Math.min(...xs) + 32, h: g[0].height + 12 }; }));
  }, [loop?.[0], loop?.[1], drawn]);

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
        if (sc) { const free = sc.clientHeight - c.height - below.current; sc.scrollTo({ top: Math.max(0, free > 0 ? c.top - Math.min(60, free / 2) : c.top - free), behavior: 'smooth' }); }
      }
    },
    mark(ids, v, cents) {
      for (const id of ids) {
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
    const n = g && score.notes.find((x) => x.ids.includes(g.id));
    if (g && n) onNote?.(n, g);
  };
  const extra = tagged ? 42 + (score.notes.some((n) => n.staff > 1) ? 32 : 0) : 8;
  below.current = extra;
  return <div class="score" ref={box} onClick={click} style={`padding-bottom:${extra}px`}>
    {bands.map((b) => <div class="loopband" style={`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`} />)}
    <div class="cursor" ref={cur} />
    <div ref={page} />
    {tags.map((t) => <span class="tag" style={`left:${t.x}px;top:${t.y}px`}>{t.finger !== undefined && <i class={`dot f${t.finger}`} style="font-style:normal">{t.num}</i>}{t.label}</span>)}
    <div ref={marks} />
    {!drawn && !error && <p class="dim" style="padding:28px">{score.notes.length > 1500 ? 'Dibujando la partitura. Es larga: tarda unos segundos…' : 'Dibujando la partitura…'}</p>}
    {error && <p class="err" style="padding:28px">{error}</p>}
  </div>;
});

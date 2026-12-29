import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { songXml, type SongDef } from '../core/dsl';
import { engrave } from '../core/engrave';
import { readScore, tidy, xmlOf } from '../core/score';

/** Fragmento corto de partitura dentro de textos, respuestas y lecciones. */
export function MiniScore({ def, xml: ready, scale = 42, plain, lit, onNote }: { def?: SongDef; /** MusicXML ya preparado, en vez de `def` */ xml?: string; scale?: number; /** sin indicación de velocidad */ plain?: boolean; lit?: number; onNote?: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [svg, setSvg] = useState('');
  const xml = useMemo(() => { if (ready) return ready; const x = songXml(def!), s = readScore(plain === false ? x : x.replace(/<direction .*?<\/direction>/, '')); tidy(s.doc); return xmlOf(s); }, [def, ready]);
  useLayoutEffect(() => { const ro = new ResizeObserver(() => { const c = Math.round(box.current?.clientWidth ?? 0); if (c) setW((o) => (Math.abs(o - c) > 8 ? c : o)); }); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  useEffect(() => { if (!w) return; let live = true; void engrave(xml, { width: w, scale }).then((s) => live && setSvg(s)); return () => { live = false; }; }, [xml, w, scale]);
  useEffect(() => { box.current?.querySelectorAll('g.note').forEach((g, i) => g.classList.toggle('sel', i === lit)); }, [svg, lit]);
  return <div class="score mini" ref={box} dangerouslySetInnerHTML={{ __html: svg || '<div class="wait">Dibujando…</div>' }} onClick={onNote && ((e) => { const g = (e.target as Element).closest('g.note'); if (g) onNote([...box.current!.querySelectorAll('g.note')].indexOf(g)); })} />;
}

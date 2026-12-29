import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, toast } from './ui';
import { instrument } from '../core/instruments';
import { listen, micInfo } from '../core/mic';
import { assess, type Report } from '../core/miccheck';
import type { Frame } from '../core/pitch';
import { set, settings } from '../core/store';
import { low, tr } from '../i18n';

const QUIET = 2.5, NOTE = 4;
type Stage = '' | 'silencio' | 'nota' | 'listo';
/** Revisión del micrófono: un momento de silencio, una nota larga y qué conviene cambiar. */
export function MicCheck() {
  const s = settings.value, ins = instrument(s.instrument), [stage, setStage] = useState<Stage>(''), [out, setOut] = useState<Report | null>(null), [level, setLevel] = useState(0), [left, setLeft] = useState(0);
  const run = useRef({ off: undefined as (() => void) | undefined, dead: false });
  const stop = () => { run.current.off?.(); run.current.off = undefined; };
  useEffect(() => { run.current.dead = false; return () => { run.current.dead = true; stop(); }; }, []);
  async function start() {
    stop(); setOut(null);
    const quiet: Frame[] = [], note: Frame[] = [];
    let v = 0, t0 = 0, last = 0;
    try {
      const off = await listen((f) => {
        // el primer instante trae el chasquido de abrir el micrófono
        t0 ||= f.t + 0.4;
        const t = f.t - t0; v = Math.max(f.rms, v * 0.9);
        if (t < 0) return;
        if (t < QUIET) quiet.push(f); else if (t > QUIET + 0.8 && t < QUIET + 0.8 + NOTE) note.push(f);
        if (t - last > 0.1 || t < last) { last = t; setLevel(v); setStage(t < QUIET ? 'silencio' : 'nota'); setLeft(Math.ceil(t < QUIET ? QUIET - t : QUIET + 0.8 + NOTE - t)); }
        if (t >= QUIET + 0.8 + NOTE) { stop(); const r = assess({ quiet, note, info: micInfo() }); if (r.gate !== null) set({ gate: r.gate }); setOut(r); setStage('listo'); }
      }, ins.detect);
      if (run.current.dead) off(); else { run.current.off = off; setStage('silencio'); setLeft(Math.ceil(QUIET)); }
    } catch (e) { setStage(''); toast((e as Error).message); }
  }
  const busy = stage === 'silencio' || stage === 'nota';
  return <div class="stack miccheck">
    {busy ? <div class="stack" aria-live="polite"><p class="big"><b>{stage === 'silencio' ? tr('Guarda silencio') : ins.family === 'voz' ? tr('Canta una nota larga') : tr('Toca una nota larga, y repítela si se apaga')}</b> <span class="dim num">{left} s</span></p><div class="bar"><i style={`width:${Math.min(100, Math.sqrt(level / 0.3) * 100)}%`} /></div></div>
      : out ? <><p class="big"><b>{out.grade === 'bien' ? tr('Tu micrófono sirve para practicar') : out.grade === 'aviso' ? tr('Sirve, con algunos detalles') : tr('Así no puedo calificarte bien')}</b></p>
        <ul class="checks">{out.checks.map((c) => <li class={c.grade}><Icon n={c.grade === 'bien' ? 'ok' : 'aviso'} /><div><b>{c.title}</b><p class="sm dim">{c.text}</p></div></li>)}</ul>
        {out.gate !== null && <p class="sm dim">{tr('La sensibilidad quedó ajustada a tu cuarto.')}</p>}</>
        : <p class="dim">{tr`Dura siete segundos: primero mide el ruido del cuarto y luego una nota de tu ${ins.family === 'voz' ? 'voz' : low(ins.name)}. Nada se graba.`}</p>}
    <div class="row">{busy ? <button class="btn" onClick={() => { stop(); setStage(''); }}><Icon n="stop" />{tr('Cancelar')}</button> : <button class={`btn ${out ? '' : 'main'}`} onClick={start}><Icon n="mic" />{out ? tr('Revisar otra vez') : tr('Revisar el micrófono')}</button>}</div>
  </div>;
}

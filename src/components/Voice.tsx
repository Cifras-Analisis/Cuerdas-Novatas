// Medir hasta dónde llega una voz y comparar ese alcance con el de una canción.
import { useRef, useState } from 'preact/hooks';
import { Icon, useFrame } from './ui';
import { useEar } from './Listen';
import { playNote } from '../core/audio';
import type { Span } from '../core/harmony';
import { instrument } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

const LO = 38, HI = 86;
export const noteText = (m: number, fifths = 0) => nameOf(spell(m, fifths), { system: settings.value.names, octave: true });
const at = (m: number) => `${Math.max(0, Math.min(100, ((m - LO) / (HI - LO)) * 100))}%`;

/** Barras horizontales, de grave a aguda, en la misma escala. */
export function RangeBars({ rows, live }: { rows: { name: string; span: Span | null; kind: 'voz' | 'cancion' | 'nueva' }[]; live?: number | null }) {
  return <div class="range" role="img" aria-label={rows.filter((r) => r.span).map((r) => tr`${r.name}: de ${noteText(r.span!.lo)} a ${noteText(r.span!.hi)}`).join('. ')}>
    <div class="scale">{[48, 60, 72, 84].map((m) => <span style={`left:${at(m)}`}>{noteText(m)}</span>)}</div>
    {rows.map((r) => <div class="lineup"><b>{r.name}</b><div class="track">{[48, 60, 72, 84].map((m) => <i class="tick" style={`left:${at(m)}`} />)}
      {r.span && <span class={`span ${r.kind}`} style={`left:${at(r.span.lo - 0.5)};right:calc(100% - ${at(r.span.hi + 0.5)})`}><em>{noteText(r.span.lo)}</em><em>{noteText(r.span.hi)}</em></span>}
      {live != null && <i class="needle" style={`left:${at(live)}`} />}</div></div>)}
  </div>;
}

/** Escucha una voz y guarda la nota más grave y la más aguda que sostiene. */
export function RangeFinder({ value, onChange, name = tr('Tu voz'), hint }: { value: Span | null; onChange: (s: Span) => void; name?: string; hint?: string }) {
  const [on, setOn] = useState(false), [live, setLive] = useState<number | null>(null), [span, setSpan] = useState<Span | null>(value);
  const st = useRef({ note: null as number | null, since: 0, last: 0, held: 0, lo: Infinity, hi: -Infinity, now: null as number | null });
  useEar(on, instrument('voz'), (m, _r, t) => {
    const x = st.current;
    if (m === null) { if (t - x.last > 0.25) { x.note = null; x.now = null; } return; }
    x.last = t; x.now = m;
    // solo cuenta una nota que se sostiene: un quejido o un error de octava no duran
    if (x.note === null || Math.abs(m - x.note) > 0.8) { x.note = m; x.since = t; return; }
    x.note += (m - x.note) * 0.08;
    if (t - x.since > 0.6) { const n = Math.round(x.note); x.lo = Math.min(x.lo, n); x.hi = Math.max(x.hi, n); }
  });
  useFrame(() => { const x = st.current, n = x.now === null ? null : Math.round(x.now * 5) / 5; if (n !== live) setLive(n); if (x.hi >= x.lo && (!span || span.lo !== x.lo || span.hi !== x.hi)) setSpan({ lo: x.lo, hi: x.hi }); }, on);
  const start = () => { Object.assign(st.current, { note: null, lo: Infinity, hi: -Infinity, now: null }); setSpan(null); setOn(true); };
  const done = () => { setOn(false); setLive(null); if (span) onChange(span); };
  const nudge = (k: 'lo' | 'hi', d: number) => { if (!span) return; const s = { ...span, [k]: span[k] + d }; if (s.lo > s.hi || s.lo < 33 || s.hi > 91) return; setSpan(s); onChange(s); void playNote('acoustic_grand_piano', s[k], { dur: 0.8, a4: settings.value.a4, gain: 0.6 }); };
  return <div class="stack">
    <RangeBars rows={[{ name, span, kind: 'voz' }]} live={live} />
    <div class="say dim" aria-live="polite">{on ? (span ? tr`De ${noteText(span.lo)} a ${noteText(span.hi)}. Baja y sube un poco más, siempre cómodo.` : live === null ? tr('Canta «a» en una nota fácil…') : tr('Sostenla un segundo…')) : span ? tr`De ${noteText(span.lo)} a ${noteText(span.hi)}: ${span.hi - span.lo} semitonos.` : hint ?? tr('Canta una nota cómoda, baja hasta donde no te cueste y luego sube igual. No fuerces.')}</div>
    <div class="row"><button class={`btn ${on || !span ? 'main' : ''}`} onClick={on ? done : start}><Icon n={on ? 'ok' : 'mic'} />{on ? tr('Listo') : span ? tr('Medir otra vez') : tr('Escuchar mi voz')}</button>
      {!on && (span ? (['lo', 'hi'] as const).map((k) => <span class="row tight nudge"><button class="btn small icon" aria-label={tr`Bajar la nota más ${k === 'lo' ? tr('grave') : tr('aguda')}`} onClick={() => nudge(k, -1)}><Icon n="menos" /></button><span class="sm"><small class="dim">{k === 'lo' ? tr('grave') : tr('aguda')}</small><b>{noteText(span[k])}</b></span><button class="btn small icon" aria-label={tr`Subir la nota más ${k === 'lo' ? tr('grave') : tr('aguda')}`} onClick={() => nudge(k, 1)}><Icon n="mas" /></button></span>) : <button class="btn" onClick={() => { const s = { lo: 50, hi: 69 }; setSpan(s); onChange(s); }}>{tr('Ponerla a mano')}</button>)}</div>
  </div>;
}

import { useEffect, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from './ChordDiagram';
import { Icon, toast, useFrame } from './ui';
import { click, loadSound, now, playLoaded } from '../core/audio';
import { shapeNotes, type Shape } from '../core/chords';
import type { Instrument } from '../core/instruments';
import { mod } from '../core/music';
import { settings } from '../core/store';
import { tr } from '../i18n';

export interface Backing { ins: Instrument; chords: { name: string; shape: Shape }[]; /** un compás por acorde, por corcheas */ pattern: string; bpm: number; /** semitonos que sube el capo */ capo?: number; /** compases que suena cada acorde */ bars?: number }
/** Un golpe del patrón: D abajo, U arriba, B bajo principal, b bajo alterno, x golpe apagado, «-» mano al aire. */
export function strokeNotes(ins: Instrument, shape: Shape, k: string): number[] {
  const n = shapeNotes(ins, shape);
  if (k === 'U') return n.slice(-4).reverse();
  if (k === 'B') return n.slice(0, 1);
  // el bajo alterno busca la quinta entre las cuerdas graves
  if (k === 'b') return [n.slice(1, 4).find((m) => mod(m - n[0], 12) === 7) ?? n[1] ?? n[0]];
  return k === '-' ? [] : k === 'd' ? n.slice(-4) : n;
}
/** Repite una serie de acordes con un patrón, a tiempo con el reloj de audio. */
export function useBacking({ ins, chords, pattern, bpm, capo = 0, bars = 1 }: Backing, guide = true) {
  const p = [...pattern.replace(/\s/g, '')], [on, setOn] = useState(false), [pos, setPos] = useState(-1);
  const st = useRef({ next: 0, i: 0, log: [] as [number, number][] }), bank = useRef<Awaited<ReturnType<typeof loadSound>> | null>(null);
  const v = useRef({ chords, p, bpm, capo, guide, bars }); v.current = { chords, p, bpm, capo, guide, bars };
  const stop = () => { setOn(false); setPos(-1); };
  const start = async () => { if (on) { stop(); return; } try { bank.current = await loadSound(ins.sound); st.current = { next: now() + 0.15, i: -p.length, log: [] }; setOn(true); } catch { toast(tr('No pude cargar el sonido.')); } };
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const s = st.current, a = v.current, e = 30 / a.bpm, n = a.p.length;
      while (s.next < now() + 0.12) {
        if (s.i % 2 === 0) click(s.next, s.i < 0 ? 1 : s.i % n === 0 ? 2 : 0, settings.value.click, 0.35);
        if (s.i >= 0 && a.guide && a.chords.length) {
          const k = a.p[s.i % n], c = a.chords[Math.floor(s.i / n / a.bars) % a.chords.length], bass = k === 'B' || k === 'b';
          strokeNotes(ins, c.shape, k).forEach((m, j) => playLoaded(bank.current!, ins.sound, m + a.capo, { when: s.next + j * 0.011, dur: k === 'x' ? 0.03 : bass ? e * 2.4 : e * 1.7, gain: bass ? 0.6 : k === 'D' ? 0.42 : 0.3, a4: settings.value.a4 }));
        }
        s.log.push([s.next, s.i]); if (s.log.length > 20) s.log.shift();
        s.next += e; s.i++;
      }
    }, 25);
    return () => clearInterval(id);
  }, [on, ins.id]);
  useFrame(() => { const t = now(); let i = -1; for (const [w, k] of st.current.log) if (w <= t) i = k; if (i !== pos) setPos(i); }, on);
  const n = p.length;
  return { on, start, stop, /** golpe dentro del compás */ stroke: on && pos >= 0 ? pos % n : -1, /** acorde que suena */ at: pos < 0 ? 0 : Math.floor(pos / n / bars) % Math.max(1, chords.length), counting: on && pos < 0, bar: pos < 0 ? -1 : Math.floor(pos / n) };
}
const NAMES: Record<string, string> = { D: tr('abajo'), d: tr('abajo, cuerdas delgadas'), U: tr('arriba'), '-': tr('sin tocar'), x: tr('apagado'), B: tr('bajo'), b: tr('bajo alterno') };
const SIGN: Record<string, string> = { D: '↓', d: '↓', U: '↑', '-': '·', x: '×', B: '●', b: '○' };
/** Dibujo del patrón, con el golpe que suena resaltado. */
export const PatternView = ({ pattern, stroke = -1 }: { pattern: string; stroke?: number }) => { const p = [...pattern.replace(/\s/g, '')]; return <div class="strum" role="img" aria-label={tr`Patrón: ${p.map((k) => NAMES[k]).join(', ')}`}>{p.map((k, i) => <div class={stroke === i ? 'hit' : ''}><b>{SIGN[k]}</b><span>{i % 2 ? tr('y¦cuenta') : i / 2 + 1}</span></div>)}</div>; };

/** Patrón de rasgueo para tocar junto a la app. */
export function Strum({ ins, chords, pattern, bpm: b0, capo, small }: Backing & { /** solo los nombres de los acordes */ small?: boolean }) {
  const [bpm, setBpm] = useState(b0), [guide, setGuide] = useState(true), b = useBacking({ ins, chords, pattern, bpm, capo }, guide);
  return <div class={small ? 'stack' : 'card stack'}>
    {small ? <div class="chips">{chords.map((c, k) => <span class={b.on && !b.counting && k === b.at ? 'on' : ''}>{c.name}</span>)}</div>
      : <div class="row" style="justify-content:center;gap:20px">{chords.map((c, k) => <div style={`opacity:${!b.on || k === b.at ? 1 : 0.4}`}><ChordDiagram ins={ins} shape={c.shape} title={c.name} size={chords.length > 3 ? 104 : 132} /></div>)}</div>}
    <PatternView pattern={pattern} stroke={b.stroke} />
    {/[Bb]/.test(pattern) && <p class="sm dim" style="text-align:center">{tr('● el bajo del acorde. ○ otra cuerda grave. Las flechas, solo las cuerdas delgadas.')}</p>}
    <div class="row"><button class="btn main" onClick={() => void b.start()}><Icon n={b.on ? 'stop' : 'play'} />{b.on ? tr('Parar') : tr('Tocar conmigo')}</button><button class={`btn ${guide ? 'on' : ''}`} aria-pressed={guide} onClick={() => setGuide(!guide)}><Icon n="oir" />{tr('Acordes guía')}</button>
      <label class="speed grow"><input type="range" min="40" max="160" value={bpm} aria-label={tr('Velocidad')} onInput={(e) => setBpm(Number(e.currentTarget.value))} /><output>{bpm}</output></label></div>
  </div>;
}

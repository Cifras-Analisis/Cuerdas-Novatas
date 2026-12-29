import { useEffect, useRef, useState } from 'preact/hooks';
import { ChordDiagram } from './ChordDiagram';
import { Icon, toast, useFrame } from './ui';
import { click, loadSound, now, playLoaded } from '../core/audio';
import { shapeNotes, type Shape } from '../core/chords';
import type { Instrument } from '../core/instruments';
import { settings } from '../core/store';

/** Patrón de rasgueo por corcheas: D abajo, U arriba, «-» mano al aire, x golpe apagado. */
export function Strum({ ins, chords, pattern, bpm: b0 }: { ins: Instrument; chords: { name: string; shape: Shape }[]; pattern: string; bpm: number }) {
  const p = [...pattern.replace(/\s/g, '')], [on, setOn] = useState(false), [bpm, setBpm] = useState(b0), [pos, setPos] = useState(-1), [guide, setGuide] = useState(true);
  const st = useRef({ next: 0, i: 0, log: [] as [number, number][] }), bank = useRef<Awaited<ReturnType<typeof loadSound>> | null>(null);
  const start = async () => { if (on) { setOn(false); setPos(-1); return; } try { bank.current = await loadSound(ins.sound); st.current = { next: now() + 0.15, i: -8, log: [] }; setOn(true); } catch { toast('No pude cargar el sonido.'); } };
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      const s = st.current, e = 30 / bpm;
      while (s.next < now() + 0.12) {
        if (s.i % 2 === 0) click(s.next, s.i < 0 ? 1 : s.i % 8 === 0 ? 2 : 0, settings.value.click, 0.35);
        if (s.i >= 0) {
          const k = p[s.i % p.length], c = chords[Math.floor(s.i / p.length) % chords.length];
          if (guide && k !== '-') {
            let n = shapeNotes(ins, c.shape);
            if (k === 'U') n = n.slice(-4).reverse();
            n.forEach((m, j) => playLoaded(bank.current!, ins.sound, m, { when: s.next + j * 0.011, dur: k === 'x' ? 0.03 : e * 1.7, gain: k === 'D' ? 0.42 : 0.3, a4: settings.value.a4 }));
          }
        }
        s.log.push([s.next, s.i]); if (s.log.length > 20) s.log.shift();
        s.next += e; s.i++;
      }
    }, 25);
    return () => clearInterval(id);
  }, [on, bpm, guide]);
  useFrame(() => { const t = now(); let i = -1; for (const [w, k] of st.current.log) if (w <= t) i = k; if (i !== pos) setPos(i); }, on);
  const at = pos < 0 ? 0 : Math.floor(pos / p.length) % chords.length;
  return <div class="card stack">
    <div class="row" style="justify-content:center;gap:20px">{chords.map((c, k) => <div style={`opacity:${!on || k === at ? 1 : 0.4}`}><ChordDiagram ins={ins} shape={c.shape} title={c.name} size={chords.length > 3 ? 104 : 132} /></div>)}</div>
    <div class="strum" role="img" aria-label={`Patrón: ${p.map((k) => ({ D: 'abajo', U: 'arriba', '-': 'sin tocar', x: 'apagado' })[k]).join(', ')}`}>{p.map((k, i) => <div class={on && pos >= 0 && pos % p.length === i ? 'hit' : ''}><b>{k === 'D' ? '↓' : k === 'U' ? '↑' : k === 'x' ? '×' : '·'}</b><span>{i % 2 ? 'y' : (i / 2) % 4 + 1}</span></div>)}</div>
    <div class="row"><button class="btn main" onClick={start}><Icon n={on ? 'stop' : 'play'} />{on ? 'Parar' : 'Tocar conmigo'}</button><button class={`btn ${guide ? 'on' : ''}`} aria-pressed={guide} onClick={() => setGuide(!guide)}><Icon n="oir" />Guitarra guía</button>
      <label class="speed grow"><input type="range" min="40" max="140" value={bpm} aria-label="Velocidad" onInput={(e) => setBpm(Number(e.currentTarget.value))} /><output>{bpm}</output></label></div>
  </div>;
}

import { useState } from 'preact/hooks';
import { Icon, Switch } from './ui';
import { PARTS, partsOf } from '../core/sections';
import { tr } from '../i18n';

interface Props {
  cuts: number[]; labels: string[]; range: [number, number] | null; again: boolean; lap: { n: number; score: number | null } | null; aim?: boolean;
  onRange: (r: [number, number] | null) => void; onAgain: (v: boolean) => void; onSplit: (n: number) => void; onClose: () => void;
}
/** Barra para elegir qué parte repetir. Los mismos límites se arrastran sobre la partitura. */
export function Parts({ cuts, labels, range, again, lap, aim, onRange, onAgain, onSplit, onClose }: Props) {
  const [join, setJoin] = useState(false), [more, setMore] = useState(false);
  const parts = partsOf(cuts, labels.length), inside = (p: [number, number]) => !!range && p[0] >= range[0] && p[1] <= range[1];
  const pick = (i: number) => {
    const p = parts[i], on = parts.map((x, k) => (inside(x) ? k : -1)).filter((k) => k >= 0);
    if (!join || !on.length) { onRange(p); return; }
    // se unen partes vecinas; tocar un extremo ya elegido lo suelta
    const a = on[0], z = on[on.length - 1];
    const [x, y] = i < a ? [i, z] : i > z ? [a, i] : a === z ? [a, z] : i === a ? [a + 1, z] : i === z ? [a, z - 1] : [i, i];
    onRange([parts[x][0], parts[y][1]]);
  };
  const span = (p: [number, number]) => `${labels[p[0]]}${p[1] > p[0] ? `–${labels[p[1]]}` : ''}`;
  const what = range ? (range[0] === range[1] ? tr`compás ${labels[range[0]]}` : tr`compases ${labels[range[0]]} a ${labels[range[1]]}`) : tr('toda la canción');
  return <div class="pparts" role="group" aria-label={tr('Repetir una parte')}>
    <div class={`pick ${aim ? 'aim' : ''}`}>
      {parts.length > 1 && parts.map((p, i) => <button class={`part ${inside(p) ? 'on' : ''}`} aria-pressed={inside(p)} aria-label={tr`Parte ${PARTS[i]}, compases ${labels[p[0]]} a ${labels[p[1]]}`} onClick={() => pick(i)}><b>{PARTS[i]}</b><span class="num">{span(p)}</span></button>)}
      <button class={`part ${range ? '' : 'on'}`} aria-pressed={!range} aria-label={tr('Toda la canción')} onClick={() => onRange(null)}><b>{tr('Todo')}</b><span class="num">{span([0, labels.length - 1])}</span></button>
    </div>
    <div class="about"><span class="sm num grow">{range || again ? `${again ? tr('Se repite') : tr('Una vez')}: ${what}` : tr('Elige qué parte repetir.')}{lap && lap.n > 0 ? `. Vuelta ${lap.n + 1}${lap.score === null ? '' : tr`, la anterior ${lap.score} %`}` : ''}</span>
      <button class="btn small ghost" aria-expanded={more} onClick={() => setMore(!more)}>{more ? tr('Menos') : tr('Más')}</button>
      <button class="btn icon ghost small" aria-label={tr('Dejar de repetir y cerrar')} onClick={onClose}><Icon n="cerrar" /></button></div>
    {more && <div class="extra">
      <Switch on={again} onChange={onAgain}>{tr('Repetir sin parar')}</Switch>
      {parts.length > 1 && <Switch on={join} onChange={setJoin}>{tr('Unir varias partes seguidas')}</Switch>}
      <label class="row between"><span>{tr('Dividir la canción en')}</span><select aria-label={tr('En cuántas partes dividir')} value={parts.length} onChange={(e) => onSplit(Number(e.currentTarget.value))}>{[1, 2, 3, 4].filter((n) => n <= labels.length).map((n) => <option value={n}>{n === 1 ? tr('una sola parte') : tr`${n} partes`}</option>)}</select></label>
    </div>}
  </div>;
}

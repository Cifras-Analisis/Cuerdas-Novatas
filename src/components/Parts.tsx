import { Icon } from './ui';
import { PARTS, partsOf } from '../core/sections';

interface Props {
  cuts: number[]; labels: string[]; range: [number, number] | null; again: boolean; join: boolean; lap: { n: number; score: number | null } | null;
  onRange: (r: [number, number] | null) => void; onAgain: (v: boolean) => void; onJoin: (v: boolean) => void; onSplit: (n: number) => void; onClose: () => void;
}
/** Barra para elegir qué parte practicar. Los mismos límites se arrastran sobre la partitura. */
export function Parts({ cuts, labels, range, again, join, lap, onRange, onAgain, onJoin, onSplit, onClose }: Props) {
  const parts = partsOf(cuts, labels.length), inside = (p: [number, number]) => !!range && p[0] >= range[0] && p[1] <= range[1];
  const pick = (i: number) => {
    const p = parts[i], on = parts.map((x, k) => (inside(x) ? k : -1)).filter((k) => k >= 0);
    if (!join || !on.length) { onRange(p); return; }
    // se unen partes vecinas; tocar un extremo ya elegido lo suelta
    const a = on[0], z = on[on.length - 1];
    const [x, y] = i < a ? [i, z] : i > z ? [a, i] : a === z ? [a, z] : i === a ? [a + 1, z] : i === z ? [a, z - 1] : [i, i];
    onRange([parts[x][0], parts[y][1]]);
  };
  return <div class="pparts" role="group" aria-label="Partes de la canción">
    <button class={`btn small ${range ? '' : 'on'}`} aria-pressed={!range} onClick={() => onRange(null)}>Todo</button>
    {parts.length > 1 && parts.map((p, i) => <button class={`btn small part ${inside(p) ? 'on' : ''}`} aria-pressed={inside(p)} aria-label={`Parte ${PARTS[i]}, compases ${labels[p[0]]} a ${labels[p[1]]}`} onClick={() => pick(i)}><b>{PARTS[i]}</b><span class="num">{labels[p[0]]}{p[1] > p[0] ? `–${labels[p[1]]}` : ''}</span></button>)}
    {parts.length > 1 && <button class={`btn small ${join ? 'on' : ''}`} aria-pressed={join} title="Elegir varias partes seguidas" onClick={() => onJoin(!join)}>Varias</button>}
    <button class={`btn small ${again ? 'on' : ''}`} aria-pressed={again} onClick={() => onAgain(!again)}><Icon n="bucle" />Repetir</button>
    <span class="sm num what">{range ? (range[0] === range[1] ? `Compás ${labels[range[0]]}` : `Compases ${labels[range[0]]} a ${labels[range[1]]}`) : 'Toda la canción'}{lap && lap.n > 0 ? `. Vuelta ${lap.n + 1}${lap.score === null ? '' : `, la anterior ${lap.score} %`}` : ''}</span>
    <label class="cuts sm">Partes <select aria-label="En cuántas partes dividir" value={parts.length} onChange={(e) => onSplit(Number(e.currentTarget.value))}>{[1, 2, 3, 4].filter((n) => n <= labels.length).map((n) => <option value={n}>{n}</option>)}</select></label>
    <button class="btn icon ghost small" aria-label="Cerrar las partes" onClick={onClose}><Icon n="cerrar" /></button>
  </div>;
}

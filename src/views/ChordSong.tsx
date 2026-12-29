import { useState } from 'preact/hooks';
import { KeyResult } from '../components/KeyFit';
import { Head, Icon, Seg } from '../components/ui';
import { PROGRESSIONS } from '../content/progressions';
import { fitting } from './exercise';
import { tr } from '../i18n';

/** Acompañar una canción conocida: su serie de acordes en cualquier tono. */
export function ChordSong({ id }: { id: string }) {
  const it = PROGRESSIONS.find((x) => x.id === id), [part, setPart] = useState(0), [semis, setSemis] = useState(0);
  if (!it) return <div class="view"><Head title={tr('Acordes')} back="#/tocar">{tr('No encontré esa canción.')}</Head></div>;
  const [, text] = it.parts[part];
  return <div class="view" style="max-width:960px"><Head title={it.title} back="#/tocar">{it.artist}</Head><div class="stack">
    {it.parts.length > 1 && <Seg label={tr('Parte')} value={String(part)} options={it.parts.map(([n], i) => [String(i), n] as [string, string])} onChange={(v) => setPart(Number(v))} />}
    <div class="card stack"><span class="sm dim">{it.parts[part][0]}{tr(', un acorde por compás')}</span><KeyResult text={text} semis={semis} onSemis={setSemis} pattern={it.pattern} bpm={it.bpm} copy={false} /></div>
    {it.note && <p class="dim">{it.note}</p>}
    <div class="card stack"><h3>{tr('¿No le queda a tu voz?')}</h3><p class="dim">{tr('Canta lo más grave y lo más agudo de la canción y te digo a qué tono moverla.')}</p><div><button class="btn main" onClick={() => { fitting.value = { title: it.title, text: it.parts.map(([n, c]) => (it.parts.length > 1 ? `${n}:\n${c}` : c)).join('\n\n'), pattern: it.pattern, bpm: it.bpm }; location.hash = '#/herramientas/tono'; }}><Icon n="mic" />{tr('Buscar mi tono')}</button></div></div>
    <p class="sm dim">{tr('Solo se incluyen los acordes. La letra y la melodía pertenecen a sus autores.')}</p>
  </div></div>;
}

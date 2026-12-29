import { Icon } from './ui';
import { tr } from '../i18n';

/** Control que se señala en cada paso. */
export type Aim = 'play' | 'move' | 'score' | 'restart' | 'loop' | 'parts' | 'speed' | 'mic';
interface Step { when: 'suena' | 'pausa' | 'mueve' | 'nota' | 'reinicia' | 'parte' | 'todo' | 'lento' | 'leido'; aim: Aim; title: string; text: string; keys?: string }

/** Se aprende haciéndolo: cada paso termina cuando se usa el control que explica. */
export const STEPS: Step[] = [
  { when: 'suena', aim: 'play', title: tr('Empieza a tocar'), text: tr('Pulsa Tocar. La app cuenta un compás y arranca la canción.'), keys: tr('barra espaciadora') },
  { when: 'pausa', aim: 'play', title: tr('Pausa'), text: tr('Pulsa Pausar. Se queda donde iba y sigue desde ahí cuando quieras.'), keys: tr('barra espaciadora') },
  { when: 'mueve', aim: 'move', title: tr('Avanza o regresa'), text: tr('Pulsa Adelante o Atrás. Cada toque te mueve un compás, también mientras suena.'), keys: tr('flechas a los lados') },
  { when: 'nota', aim: 'score', title: tr('Ve a cualquier nota'), text: tr('Toca una nota de la partitura. La canción seguirá desde ella.') },
  { when: 'reinicia', aim: 'restart', title: tr('Empieza de nuevo'), text: tr('Pulsa Reiniciar para volver al comienzo.'), keys: tr('tecla Inicio') },
  { when: 'parte', aim: 'loop', title: tr('Repite una parte'), text: tr('Pulsa Repetir.') },
  { when: 'todo', aim: 'loop', title: tr('Deja de repetir'), text: tr('Pulsa Repetir otra vez y vuelves a la canción completa.') },
  { when: 'lento', aim: 'speed', title: tr('Más despacio'), text: tr('Mueve la barra de velocidad a la izquierda. Suena más lento, con las mismas notas.') },
  { when: 'leido', aim: 'mic', title: tr('Deja que te escuche'), text: tr('Con Escucharme activo, la app oye tu instrumento mientras tocas: verde si estás afinado, rojo si estás bajo y blanco si estás alto.') },
];

export function TourCard({ at, good, parts, onNext, onSkip }: { at: number; good: boolean; parts: boolean; onNext: () => void; onSkip: () => void }) {
  const s = STEPS[at], picking = s.when === 'parte' && parts, last = s.when === 'leido';
  return <section class="tour" aria-label={tr('Tutorial')}>
    <div class="steps">{STEPS.map((_, i) => <i class={i < at || (i === at && good) ? 'done' : i === at ? 'cur' : ''} />)}</div>
    <div class="say2" aria-live="polite"><span class={`lnum ${good ? 'done' : 'cur'}`}>{good ? <Icon n="ok" /> : at + 1}</span>
      <div><h3>{good ? tr('Eso es') : s.title}</h3><p>{picking ? tr('Ahora elige una parte, por ejemplo la B. En la partitura también puedes arrastrar las marcas Inicio y Final.') : s.text}{s.keys && <span class="dim hide-sm">{tr` En el teclado: ${s.keys}.`}</span>}</p></div></div>
    <div class="row between"><button class="btn small ghost" onClick={onSkip}>{tr('Saltar tutorial')}</button><button class={`btn small ${last ? 'main' : ''}`} onClick={onNext}>{last ? tr('Entendido') : tr('Siguiente')}</button></div>
  </section>;
}

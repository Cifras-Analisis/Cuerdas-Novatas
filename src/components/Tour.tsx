import { Icon } from './ui';

/** Control que se señala en cada paso. */
export type Aim = 'play' | 'move' | 'score' | 'restart' | 'loop' | 'parts' | 'speed' | 'mic';
interface Step { when: 'suena' | 'pausa' | 'mueve' | 'nota' | 'reinicia' | 'parte' | 'todo' | 'lento' | 'leido'; aim: Aim; title: string; text: string; keys?: string }

/** Se aprende haciéndolo: cada paso termina cuando se usa el control que explica. */
export const STEPS: Step[] = [
  { when: 'suena', aim: 'play', title: 'Empieza a tocar', text: 'Pulsa Tocar. La app cuenta un compás y arranca la canción.', keys: 'barra espaciadora' },
  { when: 'pausa', aim: 'play', title: 'Pausa', text: 'Pulsa Pausar. Se queda donde iba y sigue desde ahí cuando quieras.', keys: 'barra espaciadora' },
  { when: 'mueve', aim: 'move', title: 'Avanza o regresa', text: 'Pulsa Adelante o Atrás. Cada toque te mueve un compás, también mientras suena.', keys: 'flechas a los lados' },
  { when: 'nota', aim: 'score', title: 'Ve a cualquier nota', text: 'Toca una nota de la partitura. La canción seguirá desde ella.' },
  { when: 'reinicia', aim: 'restart', title: 'Empieza de nuevo', text: 'Pulsa Reiniciar para volver al comienzo.', keys: 'tecla Inicio' },
  { when: 'parte', aim: 'loop', title: 'Repite una parte', text: 'Pulsa Repetir.' },
  { when: 'todo', aim: 'loop', title: 'Deja de repetir', text: 'Pulsa Repetir otra vez y vuelves a la canción completa.' },
  { when: 'lento', aim: 'speed', title: 'Más despacio', text: 'Mueve la barra de velocidad a la izquierda. Suena más lento, con las mismas notas.' },
  { when: 'leido', aim: 'mic', title: 'Deja que te escuche', text: 'Con Escucharme activo, la app oye tu instrumento mientras tocas: verde si estás afinado, rojo si estás bajo y blanco si estás alto.' },
];

export function TourCard({ at, good, parts, onNext, onSkip }: { at: number; good: boolean; parts: boolean; onNext: () => void; onSkip: () => void }) {
  const s = STEPS[at], picking = s.when === 'parte' && parts, last = s.when === 'leido';
  return <section class="tour" aria-label="Tutorial">
    <div class="steps">{STEPS.map((_, i) => <i class={i < at || (i === at && good) ? 'done' : i === at ? 'cur' : ''} />)}</div>
    <div class="say2" aria-live="polite"><span class={`lnum ${good ? 'done' : 'cur'}`}>{good ? <Icon n="ok" /> : at + 1}</span>
      <div><h3>{good ? 'Eso es' : s.title}</h3><p>{picking ? 'Ahora elige una parte, por ejemplo la B. En la partitura también puedes arrastrar las marcas Inicio y Final.' : s.text}{s.keys && <span class="dim hide-sm"> En el teclado: {s.keys}.</span>}</p></div></div>
    <div class="row between"><button class="btn small ghost" onClick={onSkip}>Saltar tutorial</button><button class={`btn small ${last ? 'main' : ''}`} onClick={onNext}>{last ? 'Entendido' : 'Siguiente'}</button></div>
  </section>;
}

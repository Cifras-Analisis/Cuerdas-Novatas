import { signal } from '@preact/signals';
import type { SongDef } from '../core/dsl';
/** Ejercicio generado (escalas, lecciones) que se abre en la pantalla de práctica. */
export const exercise = signal<SongDef | null>(null);
export function openExercise(d: SongDef) { exercise.value = d; location.hash = `#/practicar/ejercicio:${encodeURIComponent(d.id)}`; }

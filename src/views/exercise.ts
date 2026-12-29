import { signal } from '@preact/signals';
import type { SongChords } from '../components/KeyFit';
import type { SongDef } from '../core/dsl';
import type { TabSource } from '../core/files';
/** Ejercicio generado (escalas, lecciones) que se abre en la pantalla de práctica. */
export const exercise = signal<SongDef | null>(null);
/** Canción que se lleva a la herramienta «Tono para la voz». */
export const fitting = signal<SongChords | null>(null);
/** Tablatura, letra con acordes o archivo de Guitar Pro que se acaba de abrir, pegar o compartir. */
export const tabSource = signal<TabSource | null>(null);
export function openExercise(d: SongDef) { exercise.value = d; location.hash = `#/practicar/ejercicio:${encodeURIComponent(d.id)}`; }

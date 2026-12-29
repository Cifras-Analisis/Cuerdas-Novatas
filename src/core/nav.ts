// Recorrido dentro de la app. Una práctica abierta desde una lección sigue siendo parte de Lecciones:
// la barra marca esa sección y «Volver» regresa al paso de donde se vino.
import { signal } from '@preact/signals';
import { tr } from '../i18n';

const ROOTS = ['', 'lecciones', 'tocar', 'oido', 'herramientas', 'ajustes'];
/** Sección de una pantalla cuando se abre sin venir de otra, o desde Inicio. */
const PARENT: Record<string, string> = { leccion: 'lecciones', prueba: 'lecciones', practicar: 'tocar', acordes: 'tocar', editar: 'tocar', foto: 'tocar', tutorial: 'tocar', tablatura: 'tocar', leer: 'tocar', buscar: 'tocar', diario: '', usuarios: '', plan: '', afinador: 'herramientas' };
const NAMES: Record<string, string> = { '': tr('Inicio'), lecciones: tr('Lecciones'), leccion: tr('la lección'), prueba: tr('el test de nivel'), practicar: tr('la partitura'), acordes: tr('los acordes'), editar: tr('la corrección'), foto: tr('las hojas'), tablatura: tr('las tablaturas'), leer: tr('el texto'), buscar: tr('la búsqueda'), tutorial: tr('el tutorial'), tocar: tr('Tocar'), oido: tr('Oído'), herramientas: tr('Herramientas'), ajustes: tr('Ajustes'), diario: tr('el diario'), usuarios: tr('Usuarios'), plan: tr('tu plan'), afinador: tr('el afinador') };

export const clean = (hash: string) => hash.replace(/^#?\/?/, '');
export const pageOf = (h: string) => { const i = h.indexOf('/'); return i < 0 ? h : h.slice(0, i); };
const isRoot = (h: string) => ROOTS.includes(h);

/** Siguiente recorrido al abrir `h`. Volver a algo que ya estaba en él lo recorta hasta ahí. */
export function step(trail: string[], h: string): string[] {
  const root = isRoot(h), k = trail.indexOf(h);
  if (root) return [h];
  if (k >= 0) return trail.slice(0, k + 1);
  const last = trail[trail.length - 1], from = last === undefined ? '' : pageOf(last), page = pageOf(h);
  if (last === undefined) return [PARENT[page] ?? page, h];
  // la siguiente lección ocupa el lugar de la anterior, la hoja ya leída el de la cámara, y al tutorial terminado no se vuelve
  const swap = !isRoot(last) && (from === page || (from === 'prueba' && page === 'leccion') || (from === 'foto' && page === 'editar') || (from === 'tablatura' && (page === 'practicar' || page === 'leer')) || from === 'tutorial');
  return [...(swap ? trail.slice(0, -1) : trail), h];
}
/** Sección que se marca en la barra. Desde Inicio, cada pantalla cuenta en la suya. */
export const sectionOf = (trail: string[]) => { const t = trail[0] === '' && trail.length > 1 ? pageOf(trail[1]) : trail[0] ?? ''; return PARENT[t] ?? t; };

export const trail = signal<string[]>([]);
/** Se llama en cada cambio de dirección. El recorrido queda en el historial para que el botón atrás del teléfono lo recupere. */
export function moved() {
  const h = clean(location.hash), st = history.state as { trail?: string[]; prev?: string } | null;
  if (st?.trail?.at(-1) === h) { trail.value = st.trail; return; }
  const prev = trail.value.at(-1);
  trail.value = step(trail.value, h);
  history.replaceState({ trail: trail.value, prev }, '');
}
/** «Volver a la lección», «Volver al afinador». */
export const backText = (name: string) => (name.startsWith('el ') ? tr`Volver al ${name.slice(3)}` : tr`Volver a ${name}`);
/** De dónde se vino: dirección y nombre. */
export function origin(fallback = ''): { h: string; page: string; name: string } {
  const h = trail.value.at(-2) ?? clean(fallback), page = pageOf(h);
  return { h, page, name: NAMES[page] ?? tr('Inicio') };
}
/** Vuelve un nivel dentro de la sección, sin dejar pantallas repetidas en el historial. */
export function goBack(fallback = '') {
  const { h } = origin(fallback);
  if ((history.state as { prev?: string } | null)?.prev === h && history.length > 1) history.back(); else location.hash = `#/${h}`;
}

// Idioma de la app. El español está escrito en el código y es el idioma de fábrica; los demás son un diccionario
// que se carga antes que las pantallas (main.ts). Por eso cambiar de idioma vuelve a abrir la app.
export type Lang = 'es' | 'en';
export type Dict = Record<string, string>;
const KEY = 'cn.idioma';
let dict: Dict | null = null;
export let lang: Lang = 'es';
/** Coma o punto para los decimales. */
export let comma = ',';

export const savedLang = (): Lang => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'es'; } catch { return 'es'; } };
export function useDict(l: Lang, d: Dict | null) { lang = l; dict = d; comma = l === 'en' ? '.' : ','; }
export function setLang(l: Lang) {
  if (l === lang) return;
  try { localStorage.setItem(KEY, l); } catch { return; }
  location.reload();
}
const find = (s: string): string => {
  const plain = s.includes('¦') ? s.slice(0, s.indexOf('¦')) : s;
  if (!dict) return plain;
  const k = s.trim(), t = dict[k];
  return t === undefined ? plain : s === k ? t : s.replace(k, () => t);
};
/**
 * Traduce un texto fijo, tr('Tocar'), o con partes variables, tr`Nivel ${n} de ${m}`. Sin traducción devuelve el español.
 * Si una palabra tiene dos sentidos, lo que sigue a «¦» los distingue y no se muestra: tr('Inicio¦marca').
 */
export function tr(s: string | TemplateStringsArray, ...v: unknown[]): string {
  if (typeof s === 'string') return find(s);
  return find(s.reduce((a, x, i) => `${a}{${i - 1}}${x}`)).replace(/\{(\d+)\}/g, (_, i: string) => String(v[Number(i)] ?? ''));
}
/** Traduce los campos de texto de un contenido, como una lección o una canción. */
export function trAll<T>(x: T, fields: ReadonlySet<string>, inside = false): T {
  if (!dict) return x;
  if (typeof x === 'string') return (inside ? find(x) : x) as T;
  if (Array.isArray(x)) return x.map((y: unknown) => trAll(y, fields, inside)) as T;
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, trAll(y as unknown, fields, fields.has(k))])) as T;
  return x;
}
/** «80 %» en español, “80%” en inglés. */
export const pct = (n: number) => `${n}${lang === 'en' ? '' : ' '}%`;
/** El nombre de un instrumento dentro de una frase: «tu violín», “your Colombian tiple”. */
export const low = (name: string) => (/^(Colombian|Venezuelan)/.test(name) ? name : name.toLowerCase());

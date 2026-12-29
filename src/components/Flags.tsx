// Selector de idioma. Las banderas van dibujadas: Windows no trae las de los emojis.
import type { ComponentChildren } from 'preact';
import { lang, setLang, tr, type Lang } from '../i18n';

const star = (x: number, y: number, r: number, n = 5, fill = '#fff') => <polygon fill={fill} points={Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, k = i % 2 ? r * (n === 5 ? 0.4 : 0.45) : r; return `${(x + k * Math.cos(a)).toFixed(2)},${(y + k * Math.sin(a)).toFixed(2)}`; }).join(' ')} />;
/** Bandera del Reino Unido en un cuadro de 30 × 20. Australia y Nueva Zelanda la llevan en la esquina. */
const Jack = () => <><path fill="#012169" d="M0 0h30v20H0z" /><path stroke="#fff" stroke-width="4" d="m0 0 30 20M30 0 0 20" /><path fill="#c8102e" d="m0 0 11.500 7.670h-3L0 2zM30 0v0L18.500 7.670h3L30 2zM0 20l11.500-7.670h-3L0 18zM30 20l-11.500-7.670h3L30 18z" /><path stroke="#fff" stroke-width="6.600" d="M15 0v20M0 10h30" /><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30" /></>;
const South = ({ children }: { children: ComponentChildren }) => <><path fill="#012169" d="M0 0h30v20H0z" /><svg width="15" height="10" viewBox="0 0 30 20"><Jack /></svg>{children}</>;
const DRAW: Record<string, () => ComponentChildren> = {
  co: () => <><path fill="#fcd116" d="M0 0h30v10H0z" /><path fill="#003893" d="M0 10h30v5H0z" /><path fill="#ce1126" d="M0 15h30v5H0z" /></>,
  jm: () => <><path fill="#009b3a" d="M0 0h30v20H0z" /><path d="m0 0 15 10L0 20zM30 0 15 10l15 10z" /><path stroke="#fed100" stroke-width="3.800" d="m0 0 30 20M30 0 0 20" /></>,
  ie: () => <><path fill="#169b62" d="M0 0h10v20H0z" /><path fill="#fff" d="M10 0h10v20H10z" /><path fill="#ff883e" d="M20 0h10v20H20z" /></>,
  ca: () => <><path fill="#fff" d="M0 0h30v20H0z" /><path fill="#d80621" d="M0 0h7.500v20H0zM22.500 0H30v20h-7.500z" /><path fill="#d80621" transform="translate(15 10) scale(.00345)" d="m-90 2030 45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z" /></>,
  au: () => <South>{star(7.5, 15, 3, 7)}{star(22.5, 16.700, 1.500, 7)}{star(19, 9.300, 1.500, 7)}{star(22.500, 3.500, 1.500, 7)}{star(25.800, 7.800, 1.500, 7)}{star(23.900, 11, 0.900)}</South>,
  nz: () => <South>{[[22.5, 16, 2.1], [19.2, 8.6, 1.8], [22.5, 4, 1.8], [25.700, 7.500, 1.600]].map(([x, y, r]) => <>{star(x, y, r + 0.9)}{star(x, y, r, 5, '#c8102e')}</>)}</South>,
  us: () => <><path fill="#fff" d="M0 0h30v20H0z" />{Array.from({ length: 7 }, (_, i) => <path fill="#b22234" d={`M0 ${((i * 2 * 20) / 13).toFixed(2)}h30v${(20 / 13).toFixed(2)}H0z`} />)}<path fill="#3c3b6e" d="M0 0h13v10.770H0z" />{Array.from({ length: 20 }, (_, i) => <circle fill="#fff" r=".62" cx={(1.500 + (i % 5) * 2.500).toFixed(2)} cy={(1.500 + Math.floor(i / 5) * 2.600).toFixed(2)} />)}</>,
  gb: Jack,
};
const Flag = ({ n }: { n: string }) => <svg class="flag" viewBox="0 0 30 20" fill="none" aria-hidden="true">{DRAW[n]()}</svg>;

const LANGS: { id: Lang; code: string; name: string; flags: string[] }[] = [
  { id: 'es', code: 'ES', name: 'Español', flags: ['co'] },
  { id: 'en', code: 'EN', name: 'English', flags: ['jm', 'ie', 'ca', 'au', 'nz', 'us', 'gb'] },
];
/** `before` guarda lo que haya a medio escribir: cambiar de idioma vuelve a cargar la app. */
export const Languages = ({ before }: { before?: () => void }) => <div class="langs" role="group" aria-label={tr('Idioma')}>{LANGS.map((l) =>
  <button lang={l.id} aria-pressed={l.id === lang} aria-label={l.name} title={l.name} onClick={() => { if (l.id === lang) return; before?.(); setLang(l.id); }}><b>{l.code}</b><span>{l.flags.map((f) => <Flag n={f} />)}</span></button>)}</div>;

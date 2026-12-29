// Punto de entrada: prepara el idioma y después carga la app, porque muchas pantallas arman sus textos al cargarse.
import { savedLang, useDict } from './i18n';

const l = savedLang();
document.documentElement.lang = l;
if (l === 'en') { document.title = 'Cuerdas Novatas'; useDict(l, (await import('./i18n/en.json')).default); }
await import('./app');

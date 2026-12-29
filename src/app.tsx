import '@fontsource-variable/albert-sans/index.css';
import '@fontsource-variable/bodoni-moda/opsz.css';
import './styles.css';
import { effect } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import { useEffect, useErrorBoundary, useState } from 'preact/hooks';
import { Med, Toast, toast } from './components/ui';
import { micTrouble } from './core/mic';
import { clean, moved, sectionOf, trail } from './core/nav';
import { settings, userId } from './core/store';
import { ChordSong } from './views/ChordSong';
import { Diary } from './views/Diary';
import { Ear, EarGame } from './views/Ear';
import { Editor } from './views/Editor';
import { Home } from './views/Home';
import { Lessons } from './views/Lessons';
import { Lesson } from './views/Lesson';
import { Library } from './views/Library';
import { Placement } from './views/Placement';
import { onShared, sendReminders } from './core/platform';
import { reminderList } from './core/remind';
import { Plan } from './views/Plan';
import { tabSource } from './views/exercise';
import { Practice } from './views/Practice';
import { Scan } from './views/Scan';
import { SettingsView } from './views/Settings';
import { TabImport, TabReader } from './views/Tabs';
import { Tool, Tools } from './views/Tools';
import { Tuner } from './views/Tuner';
import { Users } from './views/Users';
import { lang, tr } from './i18n';

const dark = matchMedia('(prefers-color-scheme: dark)');
const paint = () => {
  const t = settings.value.theme, on = t === 'oscuro' || (t === 'auto' && dark.matches);
  document.documentElement.dataset.theme = on ? 'oscuro' : 'claro';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#080706' : '#f6f0e3');
  window.Android?.theme(true, '#080706'); // la portada y la barra de abajo son negras en los dos temas
};
effect(paint);
effect(() => { if (micTrouble.value) { toast(micTrouble.value); micTrouble.value = ''; } });
dark.addEventListener('change', paint);

// el sistema recibe los recordatorios cada vez que cambian; al cumplir la meta del día deja de avisar
let told = '';
effect(() => { const l = reminderList(); if (l !== told) sendReminders(told = l); });
window.Android?.lang?.(lang);

const NAV: [string, string, string][] = [['', tr('Inicio'), 'inicio'], ['lecciones', tr('Lecciones'), 'lecciones'], ['tocar', tr('Tocar'), 'tocar'], ['oido', tr('Oído'), 'oido'], ['herramientas', tr('Herramientas'), 'herramientas']];
const parse = (): [string, string] => { const h = clean(location.hash), i = h.indexOf('/'); return i < 0 ? [h, ''] : [h.slice(0, i), decodeURIComponent(h.slice(i + 1))]; };

function Route({ page, arg }: { page: string; arg: string }) {
  switch (page) {
    case 'lecciones': return <Lessons />;
    case 'leccion': return <Lesson key={arg} id={arg} />;
    case 'tocar': return <Library />;
    case 'foto': return <Scan key={arg} to={arg} />;
    case 'tablatura': return <TabImport />;
    case 'leer': return <TabReader key={arg} id={arg} />;
    case 'editar': return <Editor key={arg} id={arg} />;
    case 'practicar': return <Practice key={arg} id={arg} />;
    case 'tutorial': return <Practice id="incluida:estrellita" tour />;
    case 'acordes': return <ChordSong key={arg} id={arg} />;
    case 'oido': return arg ? <EarGame key={arg} id={arg} /> : <Ear />;
    case 'herramientas': return arg ? <Tool key={arg} id={arg} /> : <Tools />;
    case 'afinador': return <Tuner />;
    case 'diario': return <Diary />;
    case 'usuarios': return <Users />;
    case 'plan': return <Plan />;
    case 'prueba': return <Placement />;
    case 'ajustes': return <SettingsView />;
    default: return <Home />;
  }
}
function Guard({ children }: { children: ComponentChildren }) {
  const [e, reset] = useErrorBoundary();
  if (!e) return <>{children}</>;
  console.error(e);
  return <div class="view"><div class="card stack"><h2>{tr('Esta pantalla falló')}</h2><p class="dim">{(e as Error).message}</p><div class="row"><button class="btn main" onClick={reset}>{tr('Volver a intentarlo')}</button><a class="btn" href="#/">{tr('Ir al inicio')}</a></div></div></div>;
}
function App() {
  const [[page, arg], go] = useState(parse());
  useEffect(() => {
    const f = () => { moved(); go(parse()); if (!/^#\/(practicar|tutorial)/.test(location.hash)) scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const at = sectionOf(trail.value);
  const link = ([h, t, i]: [string, string, string]) => <a href={`#/${h}`} aria-current={at === h ? 'page' : undefined}><Med n={i} />{t}</a>;
  return <div class="shell">
    <nav class="rail night" aria-label={tr('Principal')}><div class="brand goldtext">Cuerdas<br />Novatas</div>{NAV.map(link)}<span class="push" />{link(['ajustes', tr('Ajustes'), 'ajustes'])}</nav>
    <main class={page === 'practicar' || page === 'tutorial' || page === 'editar' ? 'full' : ''}><Guard key={`${userId.value}/${page}/${arg}`}><Route page={page} arg={arg} /></Guard></main>
    <nav class="tabs night" aria-label={tr('Principal')}>{NAV.map(link)}</nav>
    <Toast />
  </div>;
}
// lo compartido se abre en la pantalla de tablaturas y allí el usuario decide qué hacer
onShared((text) => { tabSource.value = { name: '', text }; if (location.hash === '#/tablatura') dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/tablatura'; });
moved();
render(<App />, document.getElementById('app')!);
// El dibujante de partituras tarda unos segundos en cargar: se adelanta para que ya esté listo al usarlo.
setTimeout(() => { void import('./core/engrave').then((m) => m.verovio()).catch(() => { /* se reintenta al abrir una partitura */ }); }, 1200);

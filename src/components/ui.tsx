import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import { backText, goBack, origin } from '../core/nav';
import { tr } from '../i18n';

const P: Record<string, string> = {
  inicio: 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z', lecciones: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V19.500',
  tocar: 'M9 17.500a2.700 2.200 0 1 1-1.200-1.800M9 17.500V5.500l10-2v11.500M19 15a2.700 2.200 0 1 1-1.200-1.800', oido: 'M7 9a5 5 0 0 1 10 0c0 3.500-3.500 4.500-3.500 8a3 3 0 0 1-5.500 1.500M9.800 9.500a2.300 2.300 0 0 1 4.500-.5c0 1.500-1.800 2-1.800 3.500',
  herramientas: 'M5 6h9M18 6h1M5 12h2M11 12h8M5 18h7M16 18h3M14 4v4M7 10v4M12 16v4', ajustes: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800',
  afinar: 'M8 3v7a4 4 0 0 0 8 0V3M12 14v7', camara: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z', abrir: 'M4 6h6l2 2h8v11H4zM12 11v5M9.500 13.500 12 11l2.500 2.500',
  tab: 'M4 6.500h16M4 12h4.500M15.500 12H20M4 17.500h16M12 9a2.200 3 0 1 0 0 6 2.200 3 0 1 0 0-6z',
  play: 'M8 5.500v13l10.500-6.500z', reinicio: 'M6.500 5.500v13M18.500 5.500v13L9.500 12z', atrasa: 'M12 6.500v11L4 12zM20 6.500v11L12 12z', avanza: 'M12 6.500v11l8-5.500zM4 6.500v11l8-5.500z', pausa: 'M8 5.500v13M16 5.500v13', stop: 'M7 7h10v10H7z', bucle: 'M5 11V9.500A3.500 3.500 0 0 1 8.500 6H18l-2.500-2.500M19 13v1.500a3.500 3.500 0 0 1-3.500 3.500H6l2.500 2.500', mic: 'M12 14.500a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5.500a3 3 0 0 0 3 3zM6 11.500a6 6 0 0 0 12 0M12 17.500V21',
  atras: 'M14.500 5.500 8 12l6.500 6.500', sigue: 'M9.500 5.500 16 12l-6.500 6.500', menos: 'M6 12h12', mas: 'M12 6v12M6 12h12', borrar: 'M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13', editar: 'M5 19l1-4L16.500 4.500l3 3L9 18z', cerrar: 'M6 6l12 12M18 6 6 18',
  violin: 'M12 1.500v8M10 1.500h4M9 9.200c-3.200.2-4.200 2.400-2.900 4.200.7 1 .6 1.700-.4 2.500-2.600 2.300-1 6.600 6.300 6.600s8.900-4.300 6.300-6.600c-1-.8-1.100-1.500-.4-2.500 1.300-1.800.3-4-2.900-4.200-1-.1-2 .3-3 .3s-2-.4-3-.3zM9.300 19h5.400M9.500 13.500c-.8.9.4 1.500-.4 2.500M14.500 13.500c.8.9-.4 1.500.4 2.500', guitarra: 'M12 1.500v8M10 1.500h4M12 9.500c-2.900 0-4.700 1.200-4.700 3 0 1.200-.6 1.700-1.500 2.500-2.700 2.600-.8 7.500 6.200 7.500s8.900-4.900 6.200-7.500c-.9-.8-1.500-1.300-1.500-2.500 0-1.800-1.800-3-4.700-3zM12 17a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM9.500 19.700h5',
  piano: 'M3.500 5h17v14h-17zM9.200 12.500V19M14.800 12.500V19M7.800 5v7.500h2.800V5M13.400 5v7.500h2.800V5', usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6', prueba: 'M8 4.500H5.500v16h13v-16H16M9 3h6v3.500H9zM8.500 13l2.500 2.500 4.500-5',
  metronomo: 'M9 4h6l3.500 16h-13zM12 15l6-8.500M7 15h10', pedal: 'M3 12c1.500-4 3-4 4.500 0s3 4 4.500 0 3-4 4.500 0 3 4 4.500 0', escala: 'M4 19h3.500v-3.500H11V12h3.500V8.500H18V5h2.500', acorde: 'M6 4v16M10 4v16M14 4v16M18 4v16M5 4h14M5 10h14M5 16h14', circulo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 3v5.500M12 15.500V21M3 12h5.500M15.500 12H21',
  leer: 'M4 7h16M4 10h16M4 13h16M4 16h16M10.500 14.500a2 1.500 0 1 1-4 0 2 1.500 0 0 1 4 0zM10.500 14.500V5', grabar: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', diario: 'M5 20V11M10 20V5M15 20v-7M20 20V8', bajar: 'M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14', web: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ok: 'M5 12.500l4.500 4.500L19 7.500', aviso: 'M12 4.500 21 19.500H3zM12 10v4.500M12 17v.500', nota: 'M10 17.500a2.700 2.200 0 1 1-1.200-1.800M10 17.500V4.500c1 3 5 3 5 7', oir: 'M5 10v4h3l4 3.500v-11L8 10zM15.500 9.500a4 4 0 0 1 0 5M18 7a8 8 0 0 1 0 10', diapason: 'M5 3v18M10 3v18M14 3v18M19 3v18M5 8h14M5 14h14',
};
export type IconName = keyof typeof P;
export const Icon = ({ n }: { n: string }) => <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;

/** Ícono dentro de un medallón con filo dorado. */
export const Med = ({ n, gold }: { n: string; gold?: boolean }) => <span class={`med ${gold ? 'gold' : ''}`}><Icon n={n} /></span>;

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div class="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>;
}
export const Switch = ({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ComponentChildren }) =>
  <label class="switch"><span>{children}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.currentTarget.checked)} /></label>;
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) => <label class="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
/** Vuelve a donde se estaba. `to` solo se usa si la pantalla se abrió directamente. */
const Back = ({ to }: { to: string }) => { const o = origin(to); return <a class="row tight sm dim" style="text-decoration:none;margin-bottom:8px" href={`#/${o.h}`} onClick={(e) => { e.preventDefault(); goBack(to); }}><Icon n="atras" />{backText(o.name)}</a>; };
export const BackIcon = ({ to }: { to: string }) => { const o = origin(to); return <a class="btn icon ghost" href={`#/${o.h}`} aria-label={backText(o.name)} onClick={(e) => { e.preventDefault(); goBack(to); }}><Icon n="atras" /></a>; };
export function Head({ title, children, back, side }: { title: string; children?: ComponentChildren; back?: string; side?: ComponentChildren }) {
  return <header class="head"><div>{back && <Back to={back} />}<h1>{title}</h1>{children && <p>{children}</p>}</div>{side}</header>;
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', k, true);
    return () => { document.removeEventListener('keydown', k, true); prev?.focus?.(); };
  }, []);
  return <div class="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <div class="card stack" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div class="row"><h2 class="grow">{title}</h2><button class="btn icon ghost" onClick={onClose} aria-label={tr('Cerrar')}><Icon n="cerrar" /></button></div>{children}
    </div></div>;
}

const message = signal('');
let hide: ReturnType<typeof setTimeout> | undefined;
export function toast(m: string) { message.value = m; clearTimeout(hide); hide = setTimeout(() => { message.value = ''; }, 3800); }
export const Toast = () => (message.value ? <div class="toast" role="status">{message.value}</div> : null);

/** Estado derivado de una promesa. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], failed: (e: Error) => void = (e) => toast(e.message)): T | undefined {
  const [v, set] = useState<T>();
  useEffect(() => { let live = true; void fn().then((x) => live && set(() => x)).catch((e: Error) => live && failed(e)); return () => { live = false; }; }, deps);
  return v;
}
/** Espera de una pantalla completa. Si no se pudo abrir, lo dice y deja salir. */
export function Opening({ error }: { error?: string }) {
  if (!error) return <div class="view"><p class="dim">{tr('Abriendo…')}</p></div>;
  return <div class="view stack"><h1>{tr('No se pudo abrir')}</h1><p>{error}</p><div><button class="btn main" onClick={() => goBack('tocar')}>{backText(origin('tocar').name)}</button></div></div>;
}
/** Dibuja en cada cuadro mientras `on`. */
export function useFrame(fn: () => void, on = true) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (!on) return;
    let id = 0;
    const loop = () => { f.current(); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [on]);
}
/** Ajusta un canvas a su tamaño en pantalla y devuelve el contexto en píxeles CSS. */
export function fit(c: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] {
  const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const x = c.getContext('2d')!;
  x.setTransform(r, 0, 0, r, 0, 0);
  x.clearRect(0, 0, w, h);
  return [x, w, h];
}
let cache: Record<string, string> = {}, cacheTheme = '';
export function color(name: string): string {
  const t = document.documentElement.dataset.theme ?? '';
  if (t !== cacheTheme) { cache = {}; cacheTheme = t; }
  return (cache[name] ??= getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim());
}

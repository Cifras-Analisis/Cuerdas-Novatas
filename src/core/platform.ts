// Diferencias entre Android, escritorio y navegador.
interface Bridge {
  save(name: string, mime: string, base64: string): void; keepAwake(on: boolean): void; open(url: string): void; theme(dark: boolean, color: string): void;
  /** texto compartido desde otra app */ shared?(): string; /** idioma de los avisos propios de Android */ lang?(l: string): void;
  /** guarda los recordatorios y programa el siguiente */ remind?(json: string): void; /** pide permiso para avisar; responde con el evento «avisos» */ askNotices?(): void; /** ajustes de notificaciones del teléfono */ noticeSettings?(): void; tryNotice?(title: string, text: string): void;
}
/** Ventana de Windows y Linux (electron/preload.cjs). */
interface Desk { recordar(json: string): void; /** seguir avisando con la ventana cerrada; sin valor, pregunta cómo está */ fondo(on?: boolean): Promise<boolean>; probar(title: string, text: string): void }
declare global { interface Window { Android?: Bridge; escritorio?: Desk } }

export const isAndroid = () => !!window.Android;
export const isMobile = () => isAndroid() || matchMedia('(max-width: 820px)').matches;

export async function saveFile(name: string, data: Blob) {
  if (window.Android) {
    const b = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(data); });
    window.Android.save(name, data.type || 'application/octet-stream', b);
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
export function pickFiles(accept: string, { camera = false, multiple = true } = {}): Promise<File[]> {
  return new Promise((ok) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept; i.multiple = multiple; if (camera) i.setAttribute('capture', 'environment');
    i.style.display = 'none'; document.body.append(i);
    const end = (f: File[]) => { i.remove(); ok(f); };
    i.onchange = () => end([...(i.files ?? [])]);
    i.oncancel = () => end([]);
    i.click();
  });
}
export const pickFile = async (accept: string): Promise<File | null> => (await pickFiles(accept, { multiple: false }))[0] ?? null;
let lock: WakeLockSentinel | null = null;
/** Evita que se apague la pantalla mientras se toca. */
export async function keepAwake(on: boolean) {
  if (window.Android) { window.Android.keepAwake(on); return; }
  try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* sin soporte */ }
}
/** Avisa cuando otra app comparte un texto, como una tablatura elegida en el navegador. */
export function onShared(fn: (text: string) => void) {
  const take = () => { const t = window.Android?.shared?.(); if (t) fn(t.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')); };
  addEventListener('compartido', take);
  take();
}

// ───── Avisos para practicar ─────
/** Quién puede avisar con la app cerrada. En un navegador, nadie. */
export const noticesBy = (): 'android' | 'escritorio' | '' => (window.Android?.remind ? 'android' : window.escritorio ? 'escritorio' : '');
/** Pide permiso para mostrar notificaciones. Android 13 lo pregunta; en los demás ya está dado o se cambia en los ajustes. */
export function allowNotices(): Promise<boolean> {
  const a = window.Android;
  if (!a?.askNotices) return Promise.resolve(!!window.escritorio);
  return new Promise((ok) => { addEventListener('avisos', (e) => ok((e as CustomEvent<boolean>).detail), { once: true }); a.askNotices!(); });
}
export const sendReminders = (json: string) => { window.Android?.remind?.(json); window.escritorio?.recordar(json); };
export const tryNotice = (title: string, text: string) => { window.Android?.tryNotice?.(title, text); window.escritorio?.probar(title, text); };

export const openLink = (url: string) => { if (window.Android) window.Android.open(url); else window.open(url, '_blank', 'noopener'); };

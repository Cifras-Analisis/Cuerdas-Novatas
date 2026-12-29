// Recordatorios de práctica. La app arma la lista; el sistema (Android o la ventana de escritorio) avisa a su hora.
// Todo queda en el equipo: no hay servidor ni mensajes por internet.
import { lang, low, tr } from '../i18n';
import { instrument } from './instruments';
import { peekUser, today, users, type Progress, type Settings, type User } from './store';

export interface Reminder { id: string; /** hora local, «18:00» */ at: string; /** 0 es domingo */ days: number[]; title: string; text: string; /** día en que ya se cumplió la meta */ done: string }
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];
export const cleanDays = (d: unknown): number[] => (Array.isArray(d) ? ALL_DAYS.filter((x) => d.includes(x)) : [...ALL_DAYS]);
export const cleanTime = (t: unknown): string => (typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : '18:00');

export function reminderOf(u: User, s: Settings, p: Progress, many: boolean, day = today()): Reminder | null {
  const days = cleanDays(s.days);
  if (!s.remind || !days.length) return null;
  const ins = instrument(s.instrument), voice = ins.family === 'voz', what = voice ? tr('Hora de cantar') : tr`Hora de practicar ${low(ins.name)}`;
  const sec = Object.values(p.days[day] ?? {}).reduce((a, b) => a + b, 0);
  return { id: u.id || 'primero', at: cleanTime(s.remindAt), days, title: many && u.name ? `${u.name}: ${what[0].toLowerCase()}${what.slice(1)}` : what, text: tr`Tu meta de hoy: ${s.goal} minutos. Un rato corto también cuenta.`, done: sec >= s.goal * 60 ? day : '' };
}
/** Los avisos de todos los que usan el equipo, con los textos que el sistema mostrará. */
export function reminderList(): string {
  const many = users.value.length > 1;
  const list = users.value.map((u) => { const x = peekUser(u.id); return reminderOf(u, x.settings, x.progress, many); }).filter((x) => x !== null);
  return JSON.stringify({ lang, channel: tr('Recordatorios de práctica'), open: tr('Abrir'), quit: tr('Salir'), list });
}

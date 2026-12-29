// Dice si lo que llega del micrófono alcanza para reconocer notas, y qué cambiar si no.
import type { Frame } from './pitch';
import { median } from './judge';

export interface Sound { /** lectura del cuarto en silencio */ quiet: Frame[]; /** lectura mientras se toca una nota larga */ note: Frame[]; info: MicInfo }
export interface MicInfo { label: string; /** muestras por segundo que entrega el equipo */ rate: number; /** arreglos del sistema que siguen encendidos */ changes: string[]; muted: boolean }
export type Grade = 'bien' | 'aviso' | 'mal';
export interface Check { id: string; grade: Grade; title: string; text: string }
export interface Report { grade: Grade; checks: Check[]; /** sensibilidad aconsejada; null si no se pudo medir */ gate: number | null }

const dB = (x: number) => 20 * Math.log10(Math.max(x, 1e-7));
const top = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0; };

export function assess({ quiet, note, info }: Sound): Report {
  const checks: Check[] = [], put = (id: string, grade: Grade, title: string, text: string) => checks.push({ id, grade, title, text });
  const room = median(quiet.map((f) => f.rms)), loud = top(note.map((f) => f.rms), 0.8), peak = Math.max(0, ...note.map((f) => f.peak ?? 0));
  if (info.muted || (loud < 1e-5 && room < 1e-5)) {
    put('senal', 'mal', 'No llega ningún sonido', 'El micrófono está silenciado o apagado. Revisa su botón, el volumen de entrada del sistema y que otra app no lo esté usando.');
    return { grade: 'mal', checks, gate: null };
  }
  // volumen de la nota frente al ruido del cuarto
  const gap = dB(loud) - dB(room);
  if (gap < 6) put('senal', 'mal', 'No distingo tu nota del ruido', 'Acércate a unos 30 cm del micrófono y vuelve a probar, con la nota sonando durante toda la medida.');
  else if (loud < 0.0012) put('senal', 'aviso', 'Te oigo muy bajo', 'Acerca el instrumento o sube el volumen de entrada del micrófono en el sistema.');
  else put('senal', 'bien', 'Te oigo con buen volumen', `Tu nota suena ${Math.round(gap)} decibeles por encima del cuarto.`);
  if (gap >= 6) {
    if (gap < 15) put('ruido', 'aviso', 'Hay bastante ruido de fondo', 'Apaga ventiladores, televisor o música, o acércate más al micrófono.');
    else put('ruido', 'bien', 'El cuarto está tranquilo', 'El ruido de fondo no estorba.');
  }
  const cut = note.filter((f) => (f.peak ?? 0) > 0.985).length / Math.max(1, note.length);
  if (cut > 0.05) put('tope', 'aviso', 'El sonido llega saturado', 'Aléjate un poco o baja el volumen de entrada: las notas fuertes se están deformando.');
  else if (peak > 0) put('tope', 'bien', 'El sonido llega sin deformarse', 'Las notas fuertes caben enteras.');
  if (gap >= 6) {
    const heard = note.filter((f) => f.rms > loud * 0.35), clear = heard.filter((f) => f.f > 0 && f.clarity > 0.86), mid = median(clear.map((f) => Math.log2(f.f)));
    const steady = clear.filter((f) => Math.abs(Math.log2(f.f) - mid) < 1 / 24).length / Math.max(1, heard.length);
    if (steady > 0.7) put('altura', 'bien', 'Reconozco la nota con claridad', 'La altura se lee estable, que es lo que hace falta para calificar tu afinación.');
    else if (steady > 0.35) put('altura', 'aviso', 'La nota se lee a ratos', 'Toca una sola cuerda o tecla, sin acordes, y deja que suene parejo.');
    else put('altura', 'mal', 'No logro leer la nota', 'Prueba con una sola nota larga. Si sigue igual, elige otro micrófono.');
  }
  if (/bluetooth|hands-?free|manos libres|airpods|buds|headset \(/i.test(info.label) || (info.rate > 0 && info.rate <= 16000)) put('tipo', 'aviso', 'Es un micrófono inalámbrico o de llamada', 'Reconoce notas, pero llega con retardo y sin los sonidos más agudos. Funciona mejor el micrófono del equipo o uno con cable.');
  if (info.changes.length) put('sistema', 'aviso', 'El sistema está modificando el sonido', `Sigue encendido: ${info.changes.join(', ')}. Puede cortar las notas largas. Apágalo en los ajustes de sonido del equipo.`);
  const grade: Grade = checks.some((c) => c.grade === 'mal') ? 'mal' : checks.some((c) => c.grade === 'aviso') ? 'aviso' : 'bien';
  // entre el ruido y la nota, más cerca del ruido para no perder las notas suaves
  const gate = gap >= 6 ? Math.min(0.03, Math.max(0.002, Math.exp(Math.log(room) * 0.55 + Math.log(loud) * 0.45))) : null;
  return { grade, checks, gate };
}

// Ajustes, biblioteca y diario. Todo se guarda en el equipo (localStorage e IndexedDB).
import { effect, signal } from '@preact/signals';
import type { AccMode, NameSystem, Spelling } from './music';
import type { Finger } from './fingering';
import type { ClickSound } from './audio';

export interface Settings {
  instrument: string; theme: 'auto' | 'claro' | 'oscuro'; names: NameSystem; spelling: Spelling; acc: AccMode; octaves: boolean;
  a4: number; tolerance: number; /** ms que tarda el sonido en ir y volver */ latency: number; echo: boolean; micId: string; gate: number;
  /** dentro del punto del diapasón */ dot: 'dedo' | 'nota'; /** número bajo cada nota de la partitura */ under: 'dedo' | 'traste'; labels: boolean; tapes: boolean; click: ClickSound; goal: number; leftHanded: boolean; scoreScale: number;
  onboarded: boolean; name: string; /** alcance cómodo de quienes cantan, en notas MIDI */ voices: { name: string; lo: number; hi: number }[];
}
const DEFAULTS: Settings = {
  instrument: 'violin', theme: 'auto', names: 'letras', spelling: 'tonalidad', acc: 'siempre', octaves: false, a4: 440, tolerance: 15,
  latency: 60, echo: false, micId: '', gate: 0.006, dot: 'dedo', under: 'dedo', labels: true, tapes: true, click: 'madera', goal: 15, leftHanded: false, scoreScale: 46,
  onboarded: false, name: '', voices: [],
};
const read = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio */ } };

export const settings = signal<Settings>(typeof localStorage === 'undefined' ? DEFAULTS : read('cn.ajustes', DEFAULTS));
// hasta la versión 1.0 el diapasón mostraba el traste, que ahora solo va escrito en su borde
if ((settings.value.dot as string) === 'traste') settings.value = { ...settings.value, dot: 'dedo' };
export const set = (p: Partial<Settings>) => { settings.value = { ...settings.value, ...p }; };
effect(() => write('cn.ajustes', settings.value));

// ───── Diario y progreso ─────
export interface Session { day: string; kind: string; minutes: number }
export interface Take { at: number; song: string; title: string; instrument: string; score: number; tendency: number; speed: number; notes: { midi: number; cents: number; verdict: string }[] }
export interface Progress {
  days: Record<string, Record<string, number>>; // día -> actividad -> segundos
  takes: Take[]; lessons: Record<string, number>; ear: Record<string, { ok: number; total: number; level: number; streak: number }>;
}
export const progress = signal<Progress>(typeof localStorage === 'undefined' ? { days: {}, takes: [], lessons: {}, ear: {} } : read('cn.progreso', { days: {}, takes: [], lessons: {}, ear: {} }));
effect(() => write('cn.progreso', progress.value));

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addTime(kind: string, seconds: number) {
  const d = today(), p = progress.value;
  progress.value = { ...p, days: { ...p.days, [d]: { ...p.days[d], [kind]: (p.days[d]?.[kind] ?? 0) + seconds } } };
}
export const secondsOn = (day: string) => Object.values(progress.value.days[day] ?? {}).reduce((a, b) => a + b, 0);
export function streak(): number {
  let n = 0;
  const d = new Date();
  if (secondsOn(today(d)) < 60) d.setDate(d.getDate() - 1);
  while (secondsOn(today(d)) >= 60) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const addTake = (t: Take) => { progress.value = { ...progress.value, takes: [t, ...progress.value.takes].slice(0, 200) }; };
export const finishLesson = (id: string) => { progress.value = { ...progress.value, lessons: { ...progress.value.lessons, [id]: Date.now() } }; };

// Partes A, B, C y D de cada canción: compás donde empieza cada una
export const cutsBySong = signal<Record<string, number[]>>(typeof localStorage === 'undefined' ? {} : read('cn.partes', {}));
effect(() => write('cn.partes', cutsBySong.value));

// ───── Biblioteca (IndexedDB) ─────
export interface Piece {
  id: string; title: string; composer: string; xml: string; source: 'foto' | 'archivo' | 'internet' | 'copia' | 'nueva'; added: number;
  fingers?: Record<string, Finger>; octave?: number; /** una imagen por hoja */ photos?: Blob[]; /** foto única de las versiones anteriores */ photo?: Blob; /** aún no se ha revisado lo leído de la foto */ review?: boolean;
}
export const photosOf = (p: Piece): Blob[] => p.photos ?? (p.photo ? [p.photo] : []);
let dbp: Promise<IDBDatabase> | null = null;
const db = () => (dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open('cuerdas-novatas', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('piezas', { keyPath: 'id' }); r.result.createObjectStore('tomas', { keyPath: 'id' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
}));
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((ok, no) => { const r = fn(d.transaction(store, mode).objectStore(store)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
export const library = signal<Piece[]>([]);
export async function refreshLibrary() { library.value = ((await tx('piezas', 'readonly', (s) => s.getAll())) as Piece[]).sort((a, b) => b.added - a.added); }
export async function savePiece(p: Piece) { await tx('piezas', 'readwrite', (s) => s.put(p)); await refreshLibrary(); }
export async function deletePiece(id: string) { await tx('piezas', 'readwrite', (s) => s.delete(id)); await refreshLibrary(); }
export const getPiece = (id: string) => tx('piezas', 'readonly', (s) => s.get(id)) as Promise<Piece | undefined>;

export interface Recording { id: string; at: number; seconds: number; blob: Blob; name: string }
export const recordings = signal<Recording[]>([]);
export async function refreshRecordings() { recordings.value = ((await tx('tomas', 'readonly', (s) => s.getAll())) as Recording[]).sort((a, b) => b.at - a.at); }
export async function saveRecording(r: Recording) { await tx('tomas', 'readwrite', (s) => s.put(r)); await refreshRecordings(); }
export async function deleteRecording(id: string) { await tx('tomas', 'readwrite', (s) => s.delete(id)); await refreshRecordings(); }
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Ajustes, biblioteca y diario. Todo se guarda en el equipo (localStorage e IndexedDB).
import { batch, effect, signal } from '@preact/signals';
import type { AccMode, NameSystem, Spelling } from './music';
import type { Finger } from './fingering';
import type { ClickSound } from './audio';
import { INSTRUMENTS } from './instruments';
import type { Sheet } from './tabview';
import { tr } from '../i18n';

export interface Settings {
  instrument: string; theme: 'auto' | 'claro' | 'oscuro'; names: NameSystem; spelling: Spelling; acc: AccMode; octaves: boolean;
  a4: number; tolerance: number; /** ms que tarda el sonido en ir y volver */ latency: number; /** quitar del micrófono el sonido de la propia app */ ignore: boolean; micId: string; gate: number;
  /** dentro del punto del diapasón */ dot: 'dedo' | 'nota'; /** número bajo cada nota de la partitura */ under: 'dedo' | 'traste'; labels: boolean; /** cómo se ve la música en guitarra, bajo y parecidos */ sheet: Sheet; tapes: boolean; click: ClickSound; /** minutos por día */ goal: number; /** avisar a la hora de practicar, a qué hora y qué días (0 es domingo) */ remind: boolean; remindAt: string; days: number[]; leftHanded: boolean; scoreScale: number;
  /** pulso, volumen de la melodía (0 a 2) y cuenta previa al practicar */ metro: boolean; guide: number; countIn: boolean;
  onboarded: boolean; /** ya vio el tutorial de la partitura, o lo descartó */ toured: boolean; /** versión de los ajustes guardados */ v: number; /** alcance cómodo de quienes cantan, en notas MIDI */ voices: { name: string; lo: number; hi: number }[];
}
const DEFAULTS: Settings = {
  instrument: 'violin', theme: 'oscuro', names: 'letras', spelling: 'tonalidad', acc: 'siempre', octaves: false, a4: 440, tolerance: 15,
  latency: 60, ignore: true, micId: '', gate: 0.006, dot: 'dedo', under: 'dedo', labels: true, sheet: 'partitura', tapes: true, click: 'madera', goal: 15, remind: false, remindAt: '18:00', days: [1, 2, 3, 4, 5, 6, 0], leftHanded: false, scoreScale: 46,
  metro: true, guide: 1, countIn: true, onboarded: false, toured: false, v: 2, voices: [],
};
const read = <T>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin espacio */ } };

// ───── Usuarios ─────
// Cada quien tiene sus ajustes, avances, partes y grabaciones. Las partituras son de todos los que usan el equipo.
// El primer usuario conserva las claves sin apellido, que son las de la versión 1.0.
export interface User { id: string; name: string }
const known = read<{ active: string; list: User[] }>('cn.usuarios', { active: '', list: [{ id: '', name: '' }] });
export const users = signal<User[]>(known.list);
export const userId = signal(known.list.some((u) => u.id === known.active) ? known.active : known.list[0].id);
effect(() => write('cn.usuarios', { active: userId.value, list: users.value }));
const KEYS = ['cn.ajustes', 'cn.progreso', 'cn.partes'];
const keyOf = (k: string, id = userId.peek()) => (id ? `${k}.${id}` : k);

function readSettings(id?: string): Settings {
  const s = read<Settings>(keyOf('cn.ajustes', id), { ...DEFAULTS, v: 0 }), fresh = typeof localStorage === 'undefined' || !localStorage.getItem(keyOf('cn.ajustes', id));
  if (s.v < 2) {
    // hasta la versión 1.0 el diapasón mostraba el traste, que ahora solo va escrito en su borde
    if (fresh || (s.dot as string) === 'traste') s.dot = 'dedo';
    if (s.theme === 'auto') s.theme = 'oscuro';
    s.v = 2;
  }
  return s;
}
export const settings = signal<Settings>(readSettings());
export const set = (p: Partial<Settings>) => { settings.value = { ...settings.value, ...p }; };
effect(() => write(keyOf('cn.ajustes'), settings.value));

// ───── Diario y progreso ─────
export interface Session { day: string; kind: string; minutes: number }
export interface Take { at: number; song: string; title: string; instrument: string; score: number; tendency: number; speed: number; notes: { midi: number; cents: number; verdict: string }[] }
export interface Progress {
  days: Record<string, Record<string, number>>; // día -> actividad -> segundos
  takes: Take[]; lessons: Record<string, number>; ear: Record<string, { ok: number; total: number; level: number; streak: number }>;
  /** test de nivel de cada instrumento */ tests: Record<string, TestResult>;
}
export interface TestResult {
  at: number; /** lección donde conviene empezar; vacío si ya domina el curso */ start: string;
  /** etapa tocada -> resultado */ skill: { id: string; title: string; ok: boolean | null; detail: string }[];
  theory: { id: string; title: string; ok: boolean | null; detail: string }[];
}
const BLANK: Progress = { days: {}, takes: [], lessons: {}, ear: {}, tests: {} };
export const progress = signal<Progress>(read(keyOf('cn.progreso'), BLANK));
effect(() => write(keyOf('cn.progreso'), progress.value));

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addTime(kind: string, seconds: number) {
  const d = today(), p = progress.value;
  progress.value = { ...p, days: { ...p.days, [d]: { ...p.days[d], [kind]: (p.days[d]?.[kind] ?? 0) + seconds } } };
}
export const secondsOn = (day: string) => Object.values(progress.value.days[day] ?? {}).reduce((a, b) => a + b, 0);
export function streak(): number {
  let n = 0;
  const d = new Date(), plan = settings.value.days;
  if (secondsOn(today(d)) < 60) d.setDate(d.getDate() - 1);
  // un día de descanso del plan no suma ni corta la racha
  for (let rest = 0; rest < 7; d.setDate(d.getDate() - 1)) if (secondsOn(today(d)) >= 60) { n++; rest = 0; } else if (Array.isArray(plan) && plan.length && !plan.includes(d.getDay())) rest++; else break;
  return n;
}
export const addTake = (t: Take) => { progress.value = { ...progress.value, takes: [t, ...progress.value.takes].slice(0, 200) }; };
export const finishLesson = (id: string) => { progress.value = { ...progress.value, lessons: { ...progress.value.lessons, [id]: Date.now() } }; };

// Partes A, B, C y D de cada canción: compás donde empieza cada una
export const cutsBySong = signal<Record<string, number[]>>(read(keyOf('cn.partes'), {}));
effect(() => write(keyOf('cn.partes'), cutsBySong.value));

// ───── Biblioteca (IndexedDB) ─────
export interface Piece {
  id: string; title: string; composer: string; xml: string; source: 'foto' | 'archivo' | 'internet' | 'copia' | 'nueva'; added: number;
  /** tablatura o acordes tal como se pegaron; si `xml` está vacío, aún no se ha pasado a partitura */ text?: string;
  /** de dónde salió y con qué licencia */ credit?: string;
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

export interface Recording { id: string; at: number; seconds: number; blob: Blob; name: string; /** usuario que la grabó */ user?: string }
export const recordings = signal<Recording[]>([]);
const allRecordings = () => tx('tomas', 'readonly', (s) => s.getAll()) as Promise<Recording[]>;
export async function refreshRecordings() { recordings.value = (await allRecordings()).filter((r) => (r.user ?? '') === userId.value).sort((a, b) => b.at - a.at); }
export async function saveRecording(r: Recording) { await tx('tomas', 'readwrite', (s) => s.put({ ...r, user: userId.value })); await refreshRecordings(); }
export async function deleteRecording(id: string) { await tx('tomas', 'readwrite', (s) => s.delete(id)); await refreshRecordings(); }
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ───── Cambiar de usuario ─────
/** Lo que depende del equipo y no de quien lo usa. */
const device = ({ micId, latency, gate, ignore, a4 }: Settings) => ({ micId, latency, gate, ignore, a4 });
export const userName = (u = users.value.find((x) => x.id === userId.value)) => u?.name || tr('Sin nombre');
export function useUser(id: string) {
  if (id === userId.value || !users.value.some((u) => u.id === id)) return;
  const own = device(settings.value);
  batch(() => {
    userId.value = id;
    settings.value = { ...readSettings(id), ...own };
    progress.value = read(keyOf('cn.progreso', id), BLANK);
    cutsBySong.value = read(keyOf('cn.partes', id), {});
  });
  void refreshRecordings().catch(() => {});
}
export function addUser(name = ''): string {
  const id = newId();
  users.value = [...users.value, { id, name }];
  useUser(id);
  return id;
}
export const renameUser = (id: string, name: string) => { users.value = users.value.map((u) => (u.id === id ? { ...u, name } : u)); };
/** Lo guardado de un usuario, sin cambiar a él. */
export const peekUser = (id: string) => (id === userId.value ? { settings: settings.value, progress: progress.value } : { settings: readSettings(id), progress: read(keyOf('cn.progreso', id), BLANK) });
export async function removeUser(id: string) {
  if (users.value.length < 2) return;
  if (id === userId.value) useUser(users.value.find((u) => u.id !== id)!.id);
  users.value = users.value.filter((u) => u.id !== id);
  for (const k of KEYS) localStorage.removeItem(keyOf(k, id));
  for (const r of await allRecordings()) if ((r.user ?? '') === id) await tx('tomas', 'readwrite', (s) => s.delete(r.id));
}

// ───── Copias ─────
interface Backup { app: string; user?: string; settings: Settings; progress: Progress; cuts?: Record<string, number[]>; pieces: Piece[] }
export async function backup(): Promise<string> {
  await refreshLibrary();
  const b: Backup = { app: 'cuerdas-novatas', user: users.value.find((u) => u.id === userId.value)?.name, settings: settings.value, progress: progress.value, cuts: cutsBySong.value, pieces: library.value.map(({ photo: _, photos: _f, ...p }) => p) };
  return JSON.stringify(b);
}
/** De un archivo ajeno solo se toma lo que la app conoce y con la forma que espera. */
function sameShape<T extends object>(model: T, from: unknown): Partial<T> {
  const out: Partial<T> = {}, x = (from ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(model) as (keyof T & string)[]) if (Object.hasOwn(x, k) && typeof x[k] === typeof model[k] && Array.isArray(x[k]) === Array.isArray(model[k]) && x[k] !== null) out[k] = x[k] as T[typeof k];
  return out;
}
/** Trae una copia: la suma a los avances de quien la abre o, con `asNew`, crea un usuario con ella. */
export async function restore(text: string, asNew = false): Promise<string> {
  let d: Backup;
  try { d = JSON.parse(text) as Backup; } catch { throw new Error(tr('Ese archivo no es una copia de Cuerdas Novatas.')); }
  if (d?.app !== 'cuerdas-novatas' || !d.settings || !d.progress) throw new Error(tr('Ese archivo no es una copia de Cuerdas Novatas.'));
  const own = device(settings.value);
  if (asNew) addUser(d.user ?? '');
  const p = progress.value, q = { ...BLANK, ...sameShape(BLANK, d.progress) };
  set({ ...sameShape(DEFAULTS, d.settings), ...(INSTRUMENTS.some((i) => i.id === d.settings.instrument) ? {} : { instrument: settings.value.instrument }), ...own });
  progress.value = { days: { ...p.days, ...q.days }, takes: [...q.takes, ...p.takes].filter((t, i, a) => a.findIndex((x) => x.at === t.at) === i).sort((a, b) => b.at - a.at), lessons: { ...p.lessons, ...q.lessons }, ear: { ...p.ear, ...q.ear }, tests: { ...p.tests, ...q.tests } };
  cutsBySong.value = { ...cutsBySong.value, ...d.cuts };
  await refreshLibrary();
  const have = new Set(library.value.map((x) => x.id));
  for (const x of Array.isArray(d.pieces) ? d.pieces : []) if (typeof x?.id === 'string' && typeof x.title === 'string' && typeof x.xml === 'string' && (x.xml.includes('<score-partwise') || (!x.xml && typeof x.text === 'string' && x.text)) && !have.has(x.id)) await savePiece({ ...x, ...(x.text === undefined ? {} : { text: String(x.text).slice(0, 200000) }), composer: String(x.composer ?? ''), added: Number(x.added) || Date.now() });
  return d.user ?? '';
}

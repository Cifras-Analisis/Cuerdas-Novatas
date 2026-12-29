// Buscadores de partituras libres que usan otras apps de código abierto. Solo se consultan cuando el usuario pulsa Buscar.
// Reglas de seguridad: direcciones fijas y con https, sin cookies ni remitente, sin seguir desvíos a otros sitios,
// con límite de tamaño y de tiempo, y lo recibido se lee siempre como datos.
import { abcToXml } from './abc';
import { cleanXml, importFile } from './files';
import { tr } from '../i18n';

const HOSTS = new Set(['thesession.org', 'raw.githubusercontent.com', 'library.segno.band']);
export interface Found { id: string; title: string; by: string; info: string; from: Source; get: () => Promise<Got> }
export interface Got { xml: string; title: string; composer: string; credit: string }
export type Source = 'keyframe' | 'segno' | 'session';
export const SOURCES: Record<Source, { name: string; text: string; url: string }> = {
  keyframe: { name: tr('Piano, de MuseScore'), text: tr('1602 piezas de dominio público publicadas en MuseScore y reunidas por el proyecto PDMX. Es la biblioteca de la app Keyframe. Licencia CC BY 4.0.'), url: 'https://github.com/NobiDevs/keyframe-library' },
  segno: { name: tr('Cuartetos y trompeta'), text: tr('Cuartetos de cuerda de OpenScore, con la parte de violín, viola y violonchelo, y estudios de trompeta. Catálogo abierto de Segno. Licencia CC0.'), url: 'https://library.segno.band/' },
  session: { name: tr('Música irlandesa y celta'), text: tr('Miles de melodías tradicionales escritas por la comunidad de The Session. Ideales para violín y mandolina.'), url: 'https://thesession.org/' },
};

/** Descarga con los límites de arriba. `any` admite otro sitio: solo para el enlace que escribe el propio usuario. */
export async function download(url: string, max: number, any = false): Promise<Uint8Array> {
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.username || u.password || (!any && !HOSTS.has(u.hostname))) throw new Error(tr('Esa dirección no está permitida.'));
  let r: Response;
  try { r = await fetch(u.href, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: any ? 'follow' : 'error', signal: AbortSignal.timeout(30000) }); }
  catch (e) { throw new Error((e as Error).name === 'TimeoutError' ? tr('La página tarda demasiado en responder. Inténtalo más tarde.') : any ? tr('No pude descargarla. Revisa tu conexión; algunas páginas bloquean la descarga directa: bájala con el navegador y ábrela como archivo.') : tr('No pude conectarme. Revisa tu conexión; lo demás de la app funciona sin internet.')); }
  if (!r.ok) throw new Error(r.status === 404 ? tr('Esa partitura ya no está en la página.') : tr`La página respondió con el error ${r.status}.`);
  const big = () => new Error(tr('El archivo es demasiado grande para ser una partitura.'));
  if (Number(r.headers.get('content-length') ?? 0) > max) { void r.body?.cancel(); throw big(); }
  const parts: Uint8Array[] = []; let n = 0;
  const rd = r.body!.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { void rd.cancel(); throw big(); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const json = async (url: string, max: number): Promise<unknown> => { try { return JSON.parse(new TextDecoder().decode(await download(url, max))); } catch (e) { throw e instanceof SyntaxError ? new Error(tr('La página respondió algo que no entiendo.')) : e; } };
const str = (v: unknown, n = 160) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Cuántas palabras de la búsqueda aparecen; 0 si falta alguna. */
export function match(q: string, text: string): number {
  const w = plain(q).split(' ').filter(Boolean), t = ` ${plain(text)} `;
  if (!w.length || !w.every((x) => t.includes(x))) return 0;
  return w.reduce((a, x) => a + (t.includes(` ${x} `) ? 2 : t.includes(` ${x}`) ? 1.5 : 1), 0) + (t.startsWith(` ${plain(q)}`) ? 2 : 0);
}
const cache = new Map<string, Promise<unknown>>();
/** Los catálogos se piden una vez por sesión y se busca en ellos dentro del equipo. */
const catalogue = (url: string, max: number) => { let p = cache.get(url); if (!p) { p = json(url, max); cache.set(url, p); p.catch(() => cache.delete(url)); } return p as Promise<Record<string, unknown>>; };
const file = async (url: string, name: string, title: string, composer: string, credit: string, sha = ''): Promise<Got> => {
  const b = await download(url, 12e6);
  if (sha && [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('') !== sha) throw new Error(tr('El archivo llegó dañado o cambiado y no se abrió.'));
  const r = await importFile(new File([b as BlobPart], name));
  return { ...r, title: title || r.title, composer: composer || r.composer, credit };
};

const KEYFRAME = 'https://raw.githubusercontent.com/NobiDevs/keyframe-library/main/';
async function keyframe(q: string): Promise<Found[]> {
  const d = await catalogue(`${KEYFRAME}index.json`, 4e6);
  return list(d.pieces).flatMap((p) => {
    const title = str(p.title), sub = str(p.subtitle), composer = str(p.composer), path = str(p.path), nick = Array.isArray(p.nicknames) ? p.nicknames.map((x) => str(x)).join(' ') : '', m = match(q, `${title} ${sub} ${nick} ${composer}`);
    if (!m || !title || !/^scores\/[\w-]+\/[\w-]+\.mxl$/.test(path)) return [];
    return [{ m: m + (Number(p.rank) || 0) / 10, f: { id: `keyframe:${str(p.id)}`, title: sub ? `${title}, ${sub}` : title, by: composer, info: tr`Piano, ${Number(p.bars) || 0} compases`, from: 'keyframe' as const, get: () => file(KEYFRAME + path, 'pieza.mxl', sub ? `${title}, ${sub}` : title, composer, tr`Publicada en MuseScore, reunida por PDMX (Long y otros, 2024) y la biblioteca de Keyframe. Licencia CC BY 4.0.`) } }];
  }).sort((a, b) => b.m - a.m).slice(0, 30).map((x) => x.f);
}

const SEGNO = 'https://library.segno.band/';
const INST: Record<string, string> = { 'strings.violin': tr('violín'), 'strings.viola': 'viola', 'strings.cello': 'violonchelo', 'strings.contrabass': 'contrabajo', 'keyboard.piano': 'piano', 'brass.trumpet': tr('trompeta') };
async function segno(q: string): Promise<Found[]> {
  const d = await catalogue(`${SEGNO}catalogue.json`, 4e6), people = new Map(list(d.people).map((p) => [str(p.id), str(p.display) || str(p.name)])), works = new Map(list(d.works).map((w) => [str(w.id), w]));
  return list(d.versions).flatMap((v) => {
    const w = works.get(str(v.work)), path = str(v.file, 200), sha = str(v.sha256);
    if (!w || !/^files\/[0-9a-f]{64}\.mxl$/.test(path)) return [];
    const title = str(w.title), by = (Array.isArray(w.composers) ? w.composers : []).map((c) => people.get(str(c)) ?? '').filter(Boolean).join(', '), who = [...new Set((Array.isArray(w.instrumentation) ? w.instrumentation : []).map((x) => INST[str(x)] ?? ''))].filter(Boolean).join(', '), m = match(q, `${title} ${by} ${str(w.genre)} ${who} cuarteto`);
    if (!m) return [];
    return [{ m, f: { id: `segno:${str(v.id)}`, title, by, info: tr`${who || tr('Conjunto')}, ${Number(v.bars) || 0} compases`, from: 'segno' as const, get: () => file(SEGNO + path, 'obra.mxl', title, by, `${str(v.attribution) || 'Segno'}. Licencia ${str((v.licence as { name?: unknown } | undefined)?.name) || 'CC0 1.0'}.`, sha) } }];
  }).sort((a, b) => b.m - a.m).slice(0, 30).map((x) => x.f);
}

const DANCE: Record<string, [string, number, string]> = { reel: ['4/4', 100, 'Reel'], jig: ['6/8', 165, tr('Jiga')], 'slip jig': ['9/8', 165, 'Slip jig'], hornpipe: ['4/4', 88, 'Hornpipe'], polka: ['2/4', 110, tr('Polca')], slide: ['12/8', 170, 'Slide'], waltz: ['3/4', 120, tr('Vals')], barndance: ['4/4', 96, 'Barndance'], strathspey: ['4/4', 84, 'Strathspey'], 'three-two': ['3/2', 110, 'Three-two'], mazurka: ['3/4', 120, tr('Mazurca')], march: ['4/4', 92, tr('Marcha')] };
async function session(q: string): Promise<Found[]> {
  const d = await json(`https://thesession.org/tunes/search?q=${encodeURIComponent(q.slice(0, 80))}&format=json&perpage=30`, 1e6) as Record<string, unknown>;
  return list(d.tunes).flatMap((t) => {
    const id = Number(t.id), title = str(t.name), type = str(t.type), [meter, tempo, word] = DANCE[type] ?? ['4/4', 100, tr('Melodía')];
    if (!Number.isInteger(id) || id < 1 || !title) return [];
    return [{ id: `session:${id}`, title, by: str(t.alias) && str(t.alias) !== title ? tr`También ${str(t.alias)}` : tr('Tradicional'), info: word, from: 'session' as const, get: async () => {
      const x = await json(`https://thesession.org/tunes/${id}?format=json`, 3e6) as Record<string, unknown>;
      let last: unknown = new Error(tr('Esa melodía todavía no tiene notas.'));
      // cada melodía tiene varias versiones; si la primera no se entiende, se prueba la siguiente
      for (const v of list(x.settings).slice(0, 4)) try {
        const abc = typeof v.abc === 'string' ? v.abc.slice(0, 50000).replace(/!/g, '\n') : '', r = cleanXml(abcToXml(abc, { title, composer: str(x.composer) || tr('Tradicional'), meter, key: str(v.key), tempo }).xml, { tidy: true });
        return { ...r, credit: tr`The Session, melodía ${id}: thesession.org/tunes/${id}.` };
      } catch (e) { last = e; }
      throw last;
    } }];
  });
}
/** Busca en los tres sitios a la vez. Si uno falla, los demás siguen. */
export const searchAll = (q: string): Record<Source, Promise<Found[]>> => ({ keyframe: keyframe(q), segno: segno(q), session: session(q) });

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { songXml } from '../src/core/dsl';
import { download, match, searchAll, type Source } from '../src/core/sources';

const XML = songXml({ id: 'x', title: 'x', fifths: 0, beats: 4, beatType: 4, tempo: 90, notes: 'C4q D4 E4 F4 |' }), MXL = zipSync({ 'a.musicxml': strToU8(XML) }), P = `scores/x1/abc.mxl`;
const sha = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('');
let calls: [string, RequestInit][] = [], files: Record<string, unknown> = {};
beforeEach(async () => {
  const h = await sha(MXL);
  files = {
    'https://raw.githubusercontent.com/NobiDevs/keyframe-library/main/index.json': { pieces: [{ id: '1', title: 'Für Elise', composer: 'Beethoven', nicknames: [], bars: 100, path: P, rank: 5 }, { id: '2', title: 'Für malo', composer: 'x', path: '../../otra/cosa.mxl' }] },
    [`https://raw.githubusercontent.com/NobiDevs/keyframe-library/main/${P}`]: MXL,
    'https://library.segno.band/catalogue.json': { people: [{ id: 'p', display: 'Joseph Haydn' }], works: [{ id: 'w', title: 'Quartet Op. 76', composers: ['p'], instrumentation: ['strings.violin', 'strings.viola'] }], versions: [{ id: 'v', work: 'w', file: `files/${h}.mxl`, sha256: h, bars: 10, attribution: 'OpenScore', licence: { name: 'CC0 1.0' } }, { id: 'u', work: 'w', file: `files/${'0'.repeat(64)}.mxl`, sha256: '0'.repeat(64) }] },
    [`https://library.segno.band/files/${h}.mxl`]: MXL, [`https://library.segno.band/files/${'0'.repeat(64)}.mxl`]: MXL,
    'https://thesession.org/tunes/search?q=cooley&format=json&perpage=30': { tunes: [{ id: 1, name: "Cooley's", type: 'reel' }, { id: 'x"', name: 'mala' }] },
    'https://thesession.org/tunes/1?format=json': { settings: [{ key: 'Gmajor', abc: 'sin notas ???' .replace(/[a-g]/gi, 'z') }, { key: 'Edorian', abc: '|:D2|EBBA B2 EB|B2 AB dBAG|! FDAD BDAD:|' }] },
  };
  vi.stubGlobal('fetch', async (u: string, o: RequestInit) => { calls.push([u, o]); const f = files[u]; return f === undefined ? new Response('no', { status: 404 }) : new Response((f instanceof Uint8Array ? f : JSON.stringify(f)) as BodyInit); });
});
afterEach(() => { vi.unstubAllGlobals(); calls = []; });

const one = (q: string, k: Source) => { const r = searchAll(q); for (const p of Object.values(r)) p.catch(() => { /* cada sitio falla por su cuenta */ }); return r[k]; };
describe('buscadores de partituras libres', () => {
  it('encuentra por palabras sin tildes ni orden', () => { expect(match('fur elise', 'Für Elise Beethoven')).toBeGreaterThan(0); expect(match('beethoven elise', 'Für Elise Beethoven')).toBeGreaterThan(0); expect(match('elise mozart', 'Für Elise Beethoven')).toBe(0); expect(match('', 'x')).toBe(0); });
  it('piano: trae la pieza con su crédito y descarta rutas raras', async () => {
    const r = await one('fur', 'keyframe'); expect(r.map((x) => x.title)).toEqual(['Für Elise']);
    const g = await r[0].get(); expect(g).toMatchObject({ title: 'Für Elise', composer: 'Beethoven' }); expect(g.credit).toContain('CC BY 4.0'); expect(g.xml).toContain('<score-partwise');
  });
  it('cuartetos: comprueba la huella del archivo', async () => {
    const r = await one('haydn viola', 'segno'); expect(r.length).toBe(2); expect(r[0].info).toContain('violín, viola');
    expect((await r[0].get()).composer).toBe('Joseph Haydn'); await expect(r[1].get()).rejects.toThrow(/dañado/);
  });
  it('The Session: pasa ABC a partitura y salta la versión sin notas', async () => {
    const r = await one('cooley', 'session'); expect(r.length).toBe(1);
    const g = await r[0].get(); expect(g.title).toBe("Cooley's"); expect(g.credit).toContain('thesession.org/tunes/1'); expect(g.xml).toContain('<fifths>2</fifths>');
  });
  it('solo https, solo sitios conocidos, sin cookies ni desvíos y con límite', async () => {
    for (const u of ['http://thesession.org/x', 'https://ejemplo.org/x', 'https://thesession.org.malo.com/x', 'https://a:b@thesession.org/x', 'file:///c:/x', 'javascript:alert(1)']) await expect(download(u, 100)).rejects.toThrow(/permitida/);
    expect(calls.length).toBe(0); await expect(download('http://ejemplo.org/x', 100, true)).rejects.toThrow(/permitida/);
    await expect(download(`https://raw.githubusercontent.com/NobiDevs/keyframe-library/main/${P}`, 50)).rejects.toThrow(/demasiado grande/);
    expect(calls[0][1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  });
});

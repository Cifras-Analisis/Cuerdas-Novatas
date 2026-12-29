// Reparte la lectura de una foto entre varios trabajadores. Todo ocurre en el dispositivo.
import type { OmrApi } from './omr-worker';
import { tr } from '../i18n';

type Fn = keyof OmrApi;
class Client {
  private w = new Worker(new URL('./omr-worker.ts', import.meta.url), { type: 'module' });
  private next = 1;
  private wait = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>();
  constructor() {
    this.w.onmessage = (e: MessageEvent<{ id: number; r?: unknown; error?: string }>) => {
      const p = this.wait.get(e.data.id);
      this.wait.delete(e.data.id);
      if (e.data.error !== undefined) p?.no(new Error(tr(e.data.error))); else p?.ok(e.data.r);
    };
    this.w.onerror = (e) => { const err = new Error(e.message || tr('El lector se detuvo. Prueba con una foto más pequeña.')); this.wait.forEach((p) => p.no(err)); this.wait.clear(); };
  }
  call<F extends Fn>(fn: F, ...args: Parameters<OmrApi[F]>): ReturnType<OmrApi[F]> {
    const id = this.next++;
    const move = args.filter((a) => a instanceof Uint8Array).map((a) => (a as Uint8Array).buffer as ArrayBuffer);
    return new Promise((ok, no) => { this.wait.set(id, { ok: ok as (v: unknown) => void, no }); this.w.postMessage({ id, fn, args }, move); }) as ReturnType<OmrApi[F]>;
  }
  close() { this.w.terminate(); this.wait.forEach((p) => p.no(new Error(tr('Lectura cancelada')))); this.wait.clear(); }
}

export interface Progress { step: 'modelos' | 'buscando' | 'leyendo' | 'uniendo' | 'titulo'; done: number; total: number }
export interface OmrJob { result: Promise<{ xml: string; /** píxeles desde arriba hasta el primer pentagrama */ top: number }>; cancel: () => void }

/** Cada lector ocupa ~400 MB, así que se usan pocos en equipos modestos. */
function readers(): number {
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 4;
  return Math.max(1, Math.min(mem >= 8 ? 4 : mem >= 4 ? 2 : 1, cores - 1));
}

export interface OmrOptions { /** MusicXML de la hoja anterior, si esta la continúa */ previous?: string; readers?: number; /** fuerza la variante para navegadores antiguos */ strict?: boolean }
export function readPhoto(img: ImageData, onProgress: (p: Progress) => void, { previous, readers: count = readers(), strict = false }: OmrOptions = {}): OmrJob {
  const all: Client[] = [];
  const base = new URL('omr/', document.baseURI).href;
  const open = () => { const c = new Client(); all.push(c); return c; };
  const cancel = () => all.forEach((c) => c.close());

  const pool = async (cs: Client[], n: number, job: (c: Client, i: number) => Promise<void>) => {
    let i = 0;
    await Promise.all(cs.map(async (c) => { while (i < n) await job(c, i++); }));
  };

  const run = async () => {
    onProgress({ step: 'modelos', done: 0, total: 1 });
    const page = open();
    const team = Array.from({ length: count }, open);
    await Promise.all(all.map((c) => c.call('init', base, strict)));
    await page.call('load', 'trozos', 'relaciones');
    const tiles = await page.call('begin', new Uint8Array(img.data.buffer.slice(0)), img.width, img.height);
    let done = 0;
    onProgress({ step: 'buscando', done, total: tiles });
    await Promise.all(team.map((c) => c.call('load', 'segmentacion')));
    await pool(team, tiles, async (c, i) => {
      const cls = await c.call('readTile', await page.call('tile', i));
      await page.call('setTile', i, cls);
      onProgress({ step: 'buscando', done: ++done, total: tiles });
    });
    const staffs = await page.call('analyse'), top = await page.call('top');
    done = 0;
    onProgress({ step: 'leyendo', done, total: staffs });
    const crew = team.slice(0, staffs);
    team.slice(staffs).forEach((c) => c.close());
    await Promise.all(crew.map(async (c) => { await c.call('dropSegmentation'); await c.call('load', 'codificador', 'decodificador'); }));
    await pool(crew, staffs, async (c, i) => {
      const steps = await c.call('readStaff', await page.call('staff', i));
      await page.call('setStaff', i, steps);
      onProgress({ step: 'leyendo', done: ++done, total: staffs });
    });
    onProgress({ step: 'uniendo', done: 1, total: 1 });
    return { xml: await page.call('xml', previous), top };
  };
  const result = run().catch((e: Error) => {
    if (/No staffs|staff/i.test(e.message)) throw new Error(tr('No encontré pentagramas en la foto. Acércate más, con buena luz y la hoja derecha.'));
    if (/No noteheads|clefs/i.test(e.message)) throw new Error(tr('Encontré líneas, pero no notas ni claves. Prueba con una foto más nítida o más cercana.'));
    throw e;
  }).finally(cancel);
  return { result, cancel };
}

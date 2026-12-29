// Trabajador del lector: responde a llamadas {id, fn, args} sobre su propia instancia.
import { Omr, type Model } from './omr-wasm';

let omr: Promise<Omr> | null = null;
let base = '';
const get = async (name: string) => {
  const r = await fetch(base + name);
  if (!r.ok) throw new Error(`Falta el archivo ${name} del lector de partituras.`);
  return r.arrayBuffer();
};
const api = {
  async init(url: string, strict = false) { base = url; omr = Omr.create(get, strict); await omr; },
  async load(...names: Model[]) { const o = await omr!; for (const n of names) o.load(n, new Uint8Array(await get(`${n}.onnx`))); },
  async begin(rgba: Uint8Array, w: number, h: number) { return (await omr!).begin(rgba, w, h); },
  async tile(i: number) { return (await omr!).tile(i); },
  async setTile(i: number, d: Uint8Array) { (await omr!).setTile(i, d); },
  async analyse() { return (await omr!).analyse(); },
  async top() { return (await omr!).top(); },
  async staff(i: number) { return (await omr!).staff(i); },
  async setStaff(i: number, d: Uint8Array) { (await omr!).setStaff(i, d); },
  async xml(previous?: string) { const o = await omr!; if (previous) o.follow(previous); return o.xml(); },
  async end() { (await omr!).end(); },
  async dropSegmentation() { (await omr!).dropSegmentation(); },
  async readTile(d: Uint8Array) { return (await omr!).readTile(d); },
  async readStaff(d: Uint8Array) { return (await omr!).readStaff(d); },
};
export type OmrApi = typeof api;

let queue = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; fn: keyof OmrApi; args: unknown[] }>) => {
  const { id, fn, args } = e.data;
  queue = queue.then(async () => {
    try {
      const r = await (api[fn] as (...a: unknown[]) => Promise<unknown>)(...args);
      (self as unknown as Worker).postMessage({ id, r }, r instanceof Uint8Array ? [r.buffer] : []);
    } catch (err) {
      (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : String(err) });
    }
  });
};

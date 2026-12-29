// Capa fina sobre el módulo WebAssembly del lector (omr/src/lib.rs). Sirve en worker y en Node.
interface Exports {
  memory: WebAssembly.Memory;
  omr_alloc(n: number): number; omr_free(p: number, n: number): void; omr_out_ptr(): number; omr_out_len(): number;
  omr_load(kind: number, p: number, n: number): number; omr_drop_segnet(): void;
  page_begin(p: number, w: number, h: number): number; page_tile(i: number): number; page_set_tile(i: number, p: number, n: number): void;
  page_analyse(): number; page_top(): number; page_staff(i: number): number; page_set_staff(i: number, p: number, n: number): void; page_continue(p: number, n: number): void; page_xml(): number; page_end(): void;
  read_tile(p: number, n: number): number; read_staff(p: number, n: number): number; encoder_fused_simd_supported(): number; encoder_set_unfused(on: number): void;
}
export type Model = 'segmentacion' | 'trozos' | 'relaciones' | 'codificador' | 'decodificador';
const KIND: Record<Model, number> = { segmentacion: 0, trozos: 1, relaciones: 2, codificador: 3, decodificador: 4 };

export class Omr {
  private constructor(private e: Exports) {}

  /** Usa la variante rápida si la CPU funde multiplicación y suma igual que la referencia. */
  static async create(get: (name: string) => Promise<ArrayBuffer>, strict = false): Promise<Omr> {
    if (!strict) try {
      const b = await get('omr-rapida.wasm');
      if (WebAssembly.validate(b)) {
        const { instance } = await WebAssembly.instantiate(b, {});
        const e = instance.exports as unknown as Exports;
        if (e.encoder_fused_simd_supported()) return new Omr(e);
      }
    } catch { /* navegador sin relaxed SIMD */ }
    const { instance } = await WebAssembly.instantiate(await get('omr-estricta.wasm'), {});
    const e = instance.exports as unknown as Exports;
    // sin esta opción emula la suma fundida por software y tarda minutos por pentagrama
    e.encoder_set_unfused(1);
    return new Omr(e);
  }

  private with<T>(data: Uint8Array, fn: (p: number, n: number) => T): T {
    const p = this.e.omr_alloc(data.length);
    if (!p) throw new Error('No hay memoria suficiente para leer la partitura.');
    new Uint8Array(this.e.memory.buffer, p, data.length).set(data);
    try { return fn(p, data.length); } finally { this.e.omr_free(p, data.length); }
  }
  private out(): Uint8Array { return new Uint8Array(this.e.memory.buffer, this.e.omr_out_ptr(), this.e.omr_out_len()).slice(); }
  private check(r: number): number { if (r < 0) throw new Error(new TextDecoder().decode(this.out())); return r; }

  load(m: Model, data: Uint8Array) { this.check(this.with(data, (p, n) => this.e.omr_load(KIND[m], p, n))); }
  dropSegmentation() { this.e.omr_drop_segnet(); }
  begin(rgba: Uint8Array, w: number, h: number) { return this.check(this.with(rgba, (p) => this.e.page_begin(p, w, h))); }
  tile(i: number) { this.e.page_tile(i); return this.out(); }
  setTile(i: number, d: Uint8Array) { this.with(d, (p, n) => this.e.page_set_tile(i, p, n)); }
  analyse() { return this.check(this.e.page_analyse()); }
  /** píxeles desde arriba hasta el primer pentagrama */
  top() { return this.e.page_top(); }
  staff(i: number) { this.e.page_staff(i); return this.out(); }
  setStaff(i: number, d: Uint8Array) { this.with(d, (p, n) => this.e.page_set_staff(i, p, n)); }
  /** La hoja sigue a otra ya leída: hereda su compás. */
  follow(xml: string) { this.with(new TextEncoder().encode(xml), (p, n) => this.e.page_continue(p, n)); }
  xml() { this.check(this.e.page_xml()); return new TextDecoder().decode(this.out()); }
  end() { this.e.page_end(); }
  readTile(d: Uint8Array) { this.check(this.with(d, (p, n) => this.e.read_tile(p, n / 4))); return this.out(); }
  readStaff(d: Uint8Array) { this.check(this.with(d, (p, n) => this.e.read_staff(p, n / 4))); return this.out(); }
}

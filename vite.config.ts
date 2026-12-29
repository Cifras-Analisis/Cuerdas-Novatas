import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { build } from 'rolldown';
import { readdirSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { Plugin } from 'vite';

/** El detector de altura corre en el hilo de audio, donde no hay módulos ni `URL`: se sirve como un archivo suelto. */
const detector = (): Plugin => {
  const code = async () => (await build({ input: 'src/core/pitch-worklet.ts', write: false, output: { format: 'iife', minify: true } })).output[0].code;
  return {
    name: 'detector',
    configureServer(s) { s.middlewares.use('/detector.js', (_q, r) => { void code().then((c) => { r.setHeader('content-type', 'text/javascript'); r.setHeader('cache-control', 'no-store'); r.end(c); }); }); },
    async generateBundle() { this.emitFile({ type: 'asset', fileName: 'detector.js', source: await code() }); },
  };
};

/** Tablas, fuentes y descompresores que pdf.js pide aparte: se sirven con la app para abrir PDF sin internet. */
const pdf = (): Plugin => {
  const root = 'node_modules/pdfjs-dist', files = ['cmaps', 'iccs', 'standard_fonts', 'wasm'].flatMap((d) => readdirSync(join(root, d)).filter((f) => !/\.js$|^quickjs/.test(f)).map((f) => `${d}/${f}`));
  return {
    name: 'pdf',
    configureServer(s) { s.middlewares.use('/pdf', (q, r, next) => { const f = normalize(q.url!.slice(1).split('?')[0]).replace(/\\/g, '/'); if (!files.includes(f)) { next(); return; } r.setHeader('content-type', f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'); r.end(readFileSync(join(root, f))); }); },
    generateBundle() { for (const f of files) this.emitFile({ type: 'asset', fileName: `pdf/${f}`, source: readFileSync(join(root, f)) }); },
  };
};

/** Lector de texto (Tesseract) para el título de las hojas, con su modelo de español. Va con la app: no descarga nada. */
const text = (): Plugin => {
  const js = { 'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js', 'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js' } as Record<string, string>;
  const get = (f: string) => (js[f] ? readFileSync(js[f]) : f === 'spa.traineddata' ? gunzipSync(readFileSync('node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz')) : null);
  return {
    name: 'texto',
    configureServer(s) { s.middlewares.use('/texto', (q, r, next) => { const f = q.url!.slice(1).split('?')[0], b = get(f); if (!b) { next(); return; } r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'); r.end(b); }); },
    generateBundle() { for (const f of [...Object.keys(js), 'spa.traineddata']) this.emitFile({ type: 'asset', fileName: `texto/${f}`, source: get(f)! }); },
  };
};

export default defineConfig({
  base: './',
  plugins: [preact(), detector(), pdf(), text()],
  build: { target: 'es2022', chunkSizeWarningLimit: 9000, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20000 /* el proceso de sonido tarda si el equipo está ocupado */ },
});

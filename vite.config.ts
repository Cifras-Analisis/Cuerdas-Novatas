import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { build } from 'rolldown';
import { readdirSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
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

export default defineConfig({
  base: './',
  plugins: [preact(), detector(), pdf()],
  build: { target: 'es2022', chunkSizeWarningLimit: 9000, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});

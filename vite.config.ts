import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { build } from 'rolldown';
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

export default defineConfig({
  base: './',
  plugins: [preact(), detector()],
  build: { target: 'es2022', chunkSizeWarningLimit: 9000, assetsInlineLimit: 0 },
  worker: { format: 'es' },
  server: { port: 5173, strictPort: true },
  test: { include: ['tests/**/*.test.ts'] },
});

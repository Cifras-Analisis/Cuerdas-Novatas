import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
// @ts-expect-error generador sin tipos
import { pages } from '../tools/pagina.mjs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const files: [string, string][] = Object.entries(pages(version));

it('la página web corresponde a esta versión (si falla: npm run pagina)', () => {
  for (const [file, text] of files) expect(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'), file).toBe(text);
});
it('la página no pide nada a otros sitios y todo lo que usa existe', () => {
  for (const [file, text] of files.filter(([f]) => f.endsWith('.html'))) {
    const used = [...text.matchAll(/(?:src|<link rel="(?:icon|preload|stylesheet)"[^>]*href)="([^"]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(5);
    for (const u of used) { expect(u).not.toMatch(/^(https?:)?\/\//); expect(existsSync(new URL(u, `file:///${process.cwd().replaceAll('\\', '/')}/${file}`)), u).toBe(true); }
    expect(text.match(/<meta name="description" content="([^"]+)"/)![1].length).toBeLessThan(200);
    expect(existsSync(`docs/${text.match(/og:image" content="[^"]+\/(pagina\/[^"]+)"/)![1]}`)).toBe(true);
  }
});

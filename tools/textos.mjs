// Reúne los textos en español que pasan por el traductor: los de las pantallas y los del contenido ya armado.
// Uso: node tools/textos.mjs            dice qué falta y qué sobra en src/i18n/en.json
//      node tools/textos.mjs --faltan   escribe los que faltan, uno por línea, como JSON
import { parse } from '@babel/parser';
import babel from '@babel/traverse';
import { build } from 'rolldown';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const traverse = babel.default ?? babel;
/** Claves escritas en el código: tr('…') y tr`…${x}…`. */
export function codeKeys(src, worker = false) {
  const out = [];
  traverse(parse(src, { sourceType: 'module', plugins: ['typescript', 'jsx'] }), {
    // los workers no conocen el idioma: sus avisos se traducen al llegar a la app
    StringLiteral(p) { if (worker && /^[A-ZÁÉÍÓÚ][^/]* .*\.$/.test(p.node.value)) out.push(p.node.value); },
    CallExpression(p) { const a = p.node.arguments[0]; if (p.node.callee.name === 'tr' && a?.type === 'StringLiteral') out.push(a.value.trim()); },
    TaggedTemplateExpression(p) { if (p.node.tag.name === 'tr') out.push(p.node.quasi.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join('').trim()); },
  });
  return out;
}
export async function allKeys(root = '.') {
  const keys = new Map(), add = (k, f) => { if (/\p{L}{2}|(^|\s)[aeoy](\s|$)/u.test(k) && !keys.has(k)) keys.set(k, f); };
  for (const f of readdirSync(join(root, 'src'), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/i18n\.ts$/.test(f))) codeKeys(readFileSync(join(root, 'src', f), 'utf8'), /worker|omr-wasm/.test(f)).forEach((k) => add(k, f.replaceAll('\\', '/')));
  const dir = mkdtempSync(join(tmpdir(), 'textos-')), file = join(dir, 'c.mjs');
  try {
    await build({ input: join(root, 'src/content/todo.ts'), output: { file, format: 'esm', codeSplitting: false }, platform: 'neutral', logLevel: 'silent' });
    // cada texto que el contenido pide al diccionario queda anotado; la respuesta va entre ⟦⟧ para no contarla otra vez
    globalThis.DICT = new Proxy({}, { get: (_, k) => { if (typeof k !== 'string' || k.includes('⟦')) return undefined; add(k, 'contenido'); return `⟦${k}⟧`; } });
    await import(pathToFileURL(file));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return keys;
}
if (process.argv[1]?.endsWith('textos.mjs')) {
  const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')), keys = await allKeys();
  const no = [...keys.keys()].filter((k) => !(k in en)), extra = Object.keys(en).filter((k) => !keys.has(k));
  if (process.argv[2] === '--faltan') no.forEach((k) => console.log(JSON.stringify([keys.get(k), k])));
  else { console.log(`${keys.size} textos, ${no.length} sin traducir, ${extra.length} que ya no se usan.`); no.slice(0, 40).forEach((k) => console.log('  falta:', keys.get(k), JSON.stringify(k))); extra.slice(0, 40).forEach((k) => console.log('  sobra:', JSON.stringify(k))); }
}

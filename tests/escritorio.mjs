// Prueba la app de escritorio ya compilada: la abre, la maneja por el protocolo de depuración y la cierra.
// Uso: node tests/escritorio.mjs [ruta del ejecutable]   (sin ruta usa electron sobre este proyecto)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const exe = process.argv[2], bin = exe ?? createRequire(import.meta.url)('electron'), data = mkdtempSync(join(tmpdir(), 'cuerdas-'));
const app = spawn(bin, [...(exe ? [] : ['.']), '--remote-debugging-port=9333', `--user-data-dir=${data}`, '--use-fake-device-for-media-stream'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, bad = 0;
const check = (name, pass, extra = '') => { pass ? ok++ : bad++; console.log(`${pass ? 'bien ' : 'FALLO'} ${name} ${extra}`); };
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await wait(500); page = await fetch('http://127.0.0.1:9333/json').then((r) => r.json()).then((l) => l.find((x) => x.type === 'page'), () => null); }
  if (!page) throw new Error('la ventana no abrió');
  const ws = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map(), errors = [];
  let id = 0;
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) waiting.get(d.id)?.(d); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`); };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  await send('Runtime.enable'); await send('Log.enable');
  await wait(1500);
  check('origen seguro', await js('return isSecureContext && location.origin'), await js('return location.href'));
  check('pantalla inicial', (await js('return document.body.innerText')).length > 40);
  // el asistente de bienvenida solo aparece la primera vez
  await js(`for (let i = 0; i < 6; i++) { const b = [...document.querySelectorAll('button')].find((x) => /^(Empezar|Continuar|Siguiente|Listo)/.test(x.textContent.trim())); if (!b || !document.body.innerText.match(/Bienven|instrumento/i)) break; b.click(); await new Promise((r) => setTimeout(r, 300)); }`);
  await js(`location.hash = '#/practicar/incluida:estrellita'; for (let i = 0; i < 60 && !document.querySelector('.score svg g.note'); i++) await new Promise((r) => setTimeout(r, 250));`);
  check('partitura dibujada', (await js(`return document.querySelectorAll('.score svg g.note').length`)) === 42);
  const mic = await js(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Escucharme'); b.click(); await new Promise((r) => setTimeout(r, 1500)); return b.getAttribute('aria-pressed')`);
  check('permiso de micrófono y detector', mic === 'true', `(${mic})`);
  await js(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Tocar').click(); await new Promise((r) => setTimeout(r, 3500));`);
  check('la canción suena', !!(await js(`return [...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Pausar')`)));
  check('modelos del lector', (await js(`const t = await Promise.all(['segmentacion','trozos','relaciones','codificador','decodificador'].map(async (n) => (await fetch('./omr/' + n + '.onnx')).arrayBuffer().then((b) => b.byteLength))); return t.every((x) => x > 1e6)`)));
  check('sin errores', !errors.length, errors.join('\n'));
  ws.close();
} catch (e) { check('prueba completa', false, String(e)); }
app.kill();
await wait(1500);
try { rmSync(data, { recursive: true, force: true }); } catch { /* Windows aún usa la carpeta temporal */ }
console.log(`${ok} bien, ${bad} mal`);
process.exit(bad ? 1 : 0);

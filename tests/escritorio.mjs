// Prueba la app de escritorio ya compilada: la abre, la maneja por el protocolo de depuración y la cierra.
// Uso: node tests/escritorio.mjs [ruta del ejecutable]   (sin ruta usa electron sobre este proyecto)
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const exe = process.argv[2], bin = exe ?? createRequire(import.meta.url)('electron'), data = mkdtempSync(join(tmpdir(), 'cuerdas-'));
const app = spawn(bin, [...(exe ? [] : ['.']), '--remote-debugging-port=9333', `--user-data-dir=${data}`, '--use-fake-device-for-media-stream'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, bad = 0;
const check = (name, pass, extra = '') => { pass ? ok++ : bad++; console.log(`${pass ? 'bien ' : 'FALLO'} ${name} ${extra}`); };
try {
  const find = async (tries) => { let p; for (let i = 0; i < tries && !p; i++) { await wait(500); p = await fetch('http://127.0.0.1:9333/json').then((r) => r.json()).then((l) => l.find((x) => x.type === 'page'), () => null); } return p; };
  const page = await find(60);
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
  // el asistente de bienvenida solo aparece la primera vez. Cambiar de idioma vuelve a cargar la página
  const say = () => js(`return [document.documentElement.lang, document.querySelector('h2').textContent, document.querySelectorAll('.langs .flag').length].join('|')`);
  const pick = async (l) => { await js(`setTimeout(() => document.querySelector('.langs [lang=${l}]').click(), 50)`); await wait(3000); return say(); };
  const langs = [await say(), await pick('en'), await pick('es')].join(' ');
  check('español de fábrica e inglés', langs === 'es|¿Qué vas a tocar?|8 en|What will you play?|8 es|¿Qué vas a tocar?|8', `(${langs})`);
  const run = () => { try { return execFileSync('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'Cuerdas Novatas'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).includes('--recordatorio'); } catch { return false; } };
  const saved = () => { try { const x = JSON.parse(readFileSync(join(data, 'avisos.json'), 'utf8')); return `${x.back} ${x.list.map((r) => `${r.at} ${r.days.length} ${r.title}`)}`; } catch { return 'sin archivo'; } };
  await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)), b = (t) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === t), sw = (n) => document.querySelectorAll('.switch input')[n];
    b('Continuar').click(); await wait(400); b('20').click(); sw(0).click(); await wait(400); const t = document.querySelector('input[type=time]'); t.value = '07:30'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelectorAll('.days button')[6].click(); await wait(300); sw(1).click(); await wait(600)`);
  const plan = saved(); check('plan y recordatorio guardados', plan === 'true 07:30 6 Hora de practicar violín', `(${plan})`);
  if (exe && process.platform === 'win32') check('avisa con la app cerrada solo si se pide', run());
  await js(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Empezar').click(); await new Promise((r) => setTimeout(r, 400));`);
  const tour = await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)), b = (t) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === t), step = () => document.querySelector('.tour h3')?.textContent, seen = [];
    const until = async (t) => { for (let i = 0; i < 80 && step() !== t; i++) await wait(100); seen.push(step() === t); };
    seen.push(location.hash); await until('Empieza a tocar'); b('Tocar').click(); await until('Pausa'); b('Pausar').click(); await until('Avanza o regresa'); b('Adelante').click(); await until('Ve a cualquier nota');
    document.querySelectorAll('.score g.note')[9].querySelector('.notehead').dispatchEvent(new MouseEvent('click', { bubbles: true })); await until('Empieza de nuevo'); b('Reiniciar').click(); await until('Repite una parte');
    b('Repetir').click(); await wait(400); document.querySelectorAll('.part')[1].click(); await until('Deja de repetir'); b('Repetir').click(); await until('Más despacio');
    const v = document.querySelector('.speed input'); v.value = 70; v.dispatchEvent(new Event('input', { bubbles: true })); await until('Deja que te escuche'); b('Entendido').click(); await wait(500); seen.push(!!document.querySelector('.modal a[href="#/prueba"]')); return seen.join()`);
  check('tutorial del primer usuario', tour === '#/tutorial,' + Array(10).fill('true').join(), `(${tour})`);
  const gone = await js(`location.hash = '#/practicar/incluida:no-existe'; await new Promise((r) => setTimeout(r, 700)); return document.querySelector('main').innerText.replace(/\\n+/g, ' ')`);
  check('avisa si una partitura ya no está y deja salir', /No se pudo abrir.*Volver/s.test(gone), `(${gone.replace(/\s+/g, ' ')})`);
  await js(`location.hash = '#/practicar/incluida:estrellita'; for (let i = 0; i < 60 && !document.querySelector('.score svg g.note'); i++) await new Promise((r) => setTimeout(r, 250));`);
  check('partitura dibujada', (await js(`return document.querySelectorAll('.score svg g.note').length`)) === 42);
  const mic = await js(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Escucharme'); b.click(); await new Promise((r) => setTimeout(r, 1500)); return b.getAttribute('aria-pressed')`);
  check('permiso de micrófono y detector', mic === 'true', `(${mic})`);
  await js(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Tocar').click(); await new Promise((r) => setTimeout(r, 3500));`);
  check('la canción suena', !!(await js(`return [...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Pausar')`)));
  check('modelos del lector', (await js(`const t = await Promise.all(['segmentacion','trozos','relaciones','codificador','decodificador'].map(async (n) => (await fetch('./omr/' + n + '.onnx')).arrayBuffer().then((b) => b.byteLength))); return t.every((x) => x > 1e6)`)));
  check('catálogo en línea', (await js(`return (await (await fetch('https://raw.githubusercontent.com/Cifras-Analisis/Cuerdas-Novatas/main/catalogo/index.json')).json()).length`).catch(() => 0)) >= 10);
  // Lee una imagen con el lector completo: la partitura en pantalla se convierte en PNG y se suelta en la vista de foto.
  const t0 = Date.now();
  const read = await js(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Pausar')?.click();
    const svg = document.querySelector('.score svg').cloneNode(true), box = document.querySelector('.score svg').getBoundingClientRect(), k = 1500 / box.width;
    svg.setAttribute('width', 1500); svg.setAttribute('height', Math.round(box.height * k)); svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const img = new Image(); img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })); await img.decode();
    const c = document.createElement('canvas'); c.width = 1660; c.height = Math.round(box.height * k) + 460;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 80, 360, 1500, Math.round(box.height * k));
    g.fillStyle = '#111'; g.textAlign = 'center'; g.font = '64px Georgia, serif'; g.fillText('Canción del Puente', 830, 130); g.textAlign = 'right'; g.font = '34px Georgia, serif'; g.fillText('Ana Rivera', 1580, 215);
    const dt = new DataTransfer(); const png = await new Promise((r) => c.toBlob(r, 'image/png'));
    for (const n of ['hoja 1.png', 'hoja 2.png']) dt.items.add(new File([png], n, { type: 'image/png' }));
    location.hash = '#/foto'; await wait(800);
    document.querySelector('.split .card').dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: dt })); await wait(1500);
    [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Leer la partitura')).click();
    for (let i = 0; i < 400 && !location.hash.startsWith('#/editar'); i++) await wait(500);
    for (let i = 0; i < 20 && !document.querySelector('.score svg g.note'); i++) await wait(250);
    return document.querySelectorAll('.score svg g.note').length + '|' + document.querySelector('main').innerText.slice(0, 200);`);
  check('lee una partitura de dos hojas', read.split('|')[0] === '84', `(${read.split('|')[0]} de 84 notas en ${Math.round((Date.now() - t0) / 1000)} s)`);
  const piece = await js(`const db = await new Promise((r) => { const q = indexedDB.open('cuerdas-novatas'); q.onsuccess = () => r(q.result); }); const all = await new Promise((r) => { const q = db.transaction([...db.objectStoreNames]).objectStore('piezas').getAll(); q.onsuccess = () => r(q.result); }); return all.map((p) => p.title + ' / ' + p.composer).join()`);
  check('toma el título de la hoja', piece === 'Canción del Puente / Ana Rivera', `(${piece})`);
  const level = await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)), back = () => [...document.querySelectorAll('.head a')].find((a) => a.textContent.includes('Volver'));
    location.hash = '#/lecciones'; await wait(700); document.querySelector('a[href="#/prueba"]').click(); await wait(700); const title = document.querySelector('h1').textContent;
    document.querySelector('p.note a[href="#/afinador"]').click(); await wait(700); const text = back().textContent; back().click(); await wait(700); return [title, text, document.querySelector('h1').textContent].join(' / ')`);
  check('test de nivel y regreso desde el afinador', level === 'Test de nivel / Volver al test de nivel / Test de nivel', `(${level})`);
  // una tablatura pegada se guarda, se pasa a partitura y se puede ver de las dos formas
  const tab = await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)), b = (t) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === t || x.getAttribute('aria-label') === t);
    location.hash = '#/tablatura'; await wait(600); const t = document.querySelector('textarea'); t.value = ['e|-0-1-3-1-|-0-------|', 'B|---------|---3-1---|', 'G|---------|---------|', 'D|---------|---------|', 'A|---------|---------|', 'E|---------|---------|'].join(String.fromCharCode(10)); t.dispatchEvent(new Event('input', { bubbles: true })); await wait(400);
    [...document.querySelectorAll('button')].find((x) => /partitura/i.test(x.textContent)).click(); for (let i = 0; i < 80 && !document.querySelector('.score svg g.note'); i++) await wait(150); return document.querySelectorAll('.score svg g.note').length + ' ' + location.hash.split('/')[1]`);
  check('pasa una tablatura a partitura', /^7 /.test(tab), `(${tab} de 7 notas)`);
  // Guitar Pro se lee en un proceso aparte, que la política de seguridad de la app empaquetada debe permitir
  const gp = await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)), raw = Uint8Array.from(atob('${readFileSync(new URL('./prueba.gp', import.meta.url)).toString('base64')}'), (c) => c.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([raw], 'prueba.gp'));
    const b = (t) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === t), click = HTMLInputElement.prototype.click, until = async (f) => { for (let k = 0; k < 100 && !f(); k++) await wait(150); return f(); };
    location.hash = '#/tablatura'; await until(() => b('Abrir un archivo')); HTMLInputElement.prototype.click = function () { if (this.type === 'file') { this.files = dt.files; this.onchange(); } else click.call(this); };
    b('Abrir un archivo').click(); HTMLInputElement.prototype.click = click; const parts = document.querySelectorAll('.list .item').length || (await until(() => b('Abrir para tocar')), document.querySelectorAll('.list .item').length);
    b('Abrir para tocar')?.click(); await until(() => location.hash.startsWith('#/practicar') && document.querySelector('.score svg g.note')); return document.querySelectorAll('.score svg g.note').length + ' notas dibujadas, ' + parts + ' pistas'`);
  check('abre un archivo de Guitar Pro', parseInt(gp) > 0, `(${gp})`);
  const found = await js(`const wait = (ms) => new Promise((r) => setTimeout(r, ms)); location.hash = '#/tocar'; await wait(700); [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Internet').click(); await wait(400);
    const i = document.querySelector('main input'); i.value = 'haydn'; i.dispatchEvent(new Event('input', { bubbles: true })); await wait(100); (i.form ? i.form.requestSubmit() : [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Buscar').click()); for (let k = 0; k < 150 && !/Haydn/.test(document.querySelector('main').innerText); k++) await wait(200); return (document.querySelector('main').innerText.match(/Haydn/g) ?? []).length`);
  check('busca partituras libres en internet', found > 5, `(${found} de Haydn)`);
  check('no ejecuta código insertado', await js(`const s = document.createElement('script'); s.textContent = 'window.colado = 1'; document.body.append(s); await new Promise((r) => setTimeout(r, 200)); return window.colado === undefined`));
  // Tesseract cuenta su avance como error, y el bloqueo del código insertado es justo lo que se busca
  const real = errors.filter((e) => !/Estimating resolution|Detected \d+ diacritics|inline script violates/.test(e));
  check('sin errores', !real.length, real.join('\n'));
  // con los avisos de fondo, cerrar la ventana no cierra la app; al abrirla otra vez vuelve la misma
  await send('Page.enable'); void send('Page.close'); await wait(2500);
  const alive = () => fetch('http://127.0.0.1:9333/json/version').then((r) => r.ok, () => false), closed = await alive() && !(await find(1));
  spawn(bin, [...(exe ? [] : ['.']), `--user-data-dir=${data}`], { stdio: 'ignore' });
  const again = await find(20); check('sigue avisando sin ventana y vuelve a abrir', closed && !!again, `(${closed} ${!!again})`);
  const w2 = new WebSocket(again.webSocketDebuggerUrl); await new Promise((r) => { w2.onopen = r; }); await wait(1500);
  w2.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'escritorio.fondo(false)' } })); await wait(1200);
  check('se puede apagar', saved().startsWith('false') && !run(), `(${saved()})`);
  w2.send(JSON.stringify({ id: 2, method: 'Page.close' })); await wait(3000); check('sin avisos de fondo, cerrar la ventana cierra la app', !(await alive()));
  ws.close(); w2.close();
} catch (e) { check('prueba completa', false, String(e)); }
app.kill();
await wait(1500);
try { rmSync(data, { recursive: true, force: true }); } catch { /* Windows aún usa la carpeta temporal */ }
console.log(`${ok} bien, ${bad} mal`);
process.exit(bad ? 1 : 0);

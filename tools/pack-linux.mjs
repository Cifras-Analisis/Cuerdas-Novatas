// Empaqueta Linux desde cualquier sistema: .deb para Debian, Ubuntu y Mint, y .tar.gz para los demás.
// electron-builder necesita Linux para el .deb, y al comprimir desde Windows se pierden los permisos de ejecución;
// aquí se escriben a mano. Uso: npm run dist:linux
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createGzip, gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), release = join(root, 'release'), app = join(release, 'linux-unpacked');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')), bin = 'cuerdas-novatas', opt = 'opt/Cuerdas Novatas';
if (!existsSync(join(app, bin))) throw new Error('Falta release/linux-unpacked. Ejecuta antes: npx electron-builder --linux dir --x64');

const time = Math.floor(Date.now() / 1000);
/** Cabecera ustar de 512 bytes; las rutas largas se parten entre prefijo y nombre. */
function header(name, { mode, size = 0, type = '0', link = '' }) {
  const b = Buffer.alloc(512);
  let prefix = '', short = name;
  if (Buffer.byteLength(short) > 100) { const i = name.indexOf('/', name.length - 100); prefix = name.slice(0, i); short = name.slice(i + 1); if (i < 0 || Buffer.byteLength(short) > 100 || Buffer.byteLength(prefix) > 155) throw new Error(`Ruta demasiado larga: ${name}`); }
  const oct = (v, at, n) => b.write(`${v.toString(8).padStart(n - 1, '0')}\0`, at, 'latin1');
  b.write(short, 0, 'utf8'); oct(mode, 100, 8); oct(0, 108, 8); oct(0, 116, 8); oct(size, 124, 12); oct(time, 136, 12);
  b.write('        ', 148); b.write(type, 156); b.write(link, 157, 'utf8'); b.write('ustar\x0000', 257, 'latin1'); b.write('root', 265); b.write('root', 297); b.write(prefix, 345, 'utf8');
  b.write(`${b.reduce((a, x) => a + x, 0).toString(8).padStart(6, '0')}\0 `, 148, 'latin1');
  return b;
}
async function* tar(entries) {
  for (const e of entries) {
    const size = e.file ? statSync(e.file).size : e.data?.length ?? 0;
    yield header(e.name, { ...e, size });
    if (e.file) for await (const c of createReadStream(e.file)) yield c; else if (e.data) yield e.data;
    if (size % 512) yield Buffer.alloc(512 - (size % 512));
  }
  yield Buffer.alloc(1024);
}
const mode = (f, sandbox) => (/(^|\/)(cuerdas-novatas|chrome_crashpad_handler)$/.test(f) || /\.so(\.\d+)*$/.test(f) ? 0o755 : /(^|\/)chrome-sandbox$/.test(f) ? sandbox : 0o644);
const list = readdirSync(app, { recursive: true, withFileTypes: true }).map((d) => ({ dir: d.isDirectory(), path: join(d.parentPath, d.name) })).sort((a, b) => (a.path < b.path ? -1 : 1));
const tree = (prefix, sandbox) => [{ name: `${prefix}/`, mode: 0o755, type: '5' }, ...list.map((x) => { const rel = x.path.slice(app.length + 1).replaceAll('\\', '/'); return x.dir ? { name: `${prefix}/${rel}/`, mode: 0o755, type: '5' } : { name: `${prefix}/${rel}`, mode: mode(rel, sandbox), file: x.path }; })];
const desktop = Buffer.from(`[Desktop Entry]\nType=Application\nName=Cuerdas Novatas\nComment=Aprende violín, guitarra y piano\nExec="/${opt}/${bin}" %U\nIcon=${bin}\nTerminal=false\nCategories=Education;Music;Audio;\nStartupWMClass=Cuerdas Novatas\n`);
const icons = readdirSync(join(root, 'electron', 'iconos')).map((f) => ({ size: f.replace('.png', ''), file: join(root, 'electron', 'iconos', f) }));

// ---------- tar.gz ----------
const folder = `Cuerdas-Novatas-${pkg.version}-Linux`;
const readme = Buffer.from('Cuerdas Novatas para Linux de 64 bits\n\nAbre la app con ./cuerdas-novatas\n\nSi la ventana no abre y la terminal habla de "sandbox", tu sistema limita los espacios de nombres.\nActiva el aislamiento de Chromium una sola vez, dentro de esta carpeta:\n\n  sudo chown root:root chrome-sandbox && sudo chmod 4755 chrome-sandbox\n\nEn Debian, Ubuntu y Mint es más fácil instalar el archivo .deb.\n');
const tgz = join(release, `${folder}.tar.gz`);
await pipeline(Readable.from(tar([...tree(folder, 0o755), { name: `${folder}/LEEME.txt`, mode: 0o644, data: readme }])), createGzip({ level: 6 }), createWriteStream(tgz));

// ---------- deb ----------
const dirs = (...d) => d.map((name) => ({ name: `./${name}/`, mode: 0o755, type: '5' }));
const sizes = icons.map((i) => i.size), deb = join(release, `Cuerdas-Novatas-${pkg.version}-Linux.deb`), dataFile = join(release, 'data.tar.gz');
const files = [
  ...dirs('opt'), ...tree(`./${opt}`, 0o4755),
  ...dirs('usr', 'usr/bin', 'usr/share', 'usr/share/applications', 'usr/share/icons', 'usr/share/icons/hicolor', ...sizes.flatMap((s) => [`usr/share/icons/hicolor/${s}`, `usr/share/icons/hicolor/${s}/apps`])),
  { name: `./usr/bin/${bin}`, mode: 0o777, type: '2', link: `/${opt}/${bin}` },
  { name: `./usr/share/applications/${bin}.desktop`, mode: 0o644, data: desktop },
  ...icons.map((i) => ({ name: `./usr/share/icons/hicolor/${i.size}/apps/${bin}.png`, mode: 0o644, file: i.file })),
];
await pipeline(Readable.from(tar(files)), createGzip({ level: 6 }), createWriteStream(dataFile));
const kb = Math.ceil(files.reduce((a, f) => a + (f.file ? statSync(f.file).size : f.data?.length ?? 0), 0) / 1024);
const md5 = (await Promise.all(files.filter((f) => f.file || f.data).map(async (f) => { const h = createHash('md5'); if (f.file) for await (const c of createReadStream(f.file)) h.update(c); else h.update(f.data); return `${h.digest('hex')}  ${f.name.slice(2)}\n`; }))).join('');
const control = `Package: ${bin}\nVersion: ${pkg.version}\nArchitecture: amd64\nMaintainer: Cifras-Analisis <Cifras-Analisis@users.noreply.github.com>\nInstalled-Size: ${kb}\nDepends: libgtk-3-0t64 | libgtk-3-0, libnss3, libxss1, libxtst6, libasound2t64 | libasound2, libatspi2.0-0t64 | libatspi2.0-0, libnotify4, libuuid1, libgbm1, xdg-utils\nRecommends: libsecret-1-0\nSection: education\nPriority: optional\nHomepage: ${pkg.homepage}\nDescription: Aprende violín, guitarra y piano\n Afinador, partituras desde una foto, afinación en tiempo real,\n lecciones y entrenamiento auditivo. Funciona sin internet.\n`;
const chunks = [];
for await (const c of tar([{ name: './', mode: 0o755, type: '5' }, { name: './control', mode: 0o644, data: Buffer.from(control) }, { name: './md5sums', mode: 0o644, data: Buffer.from(md5) }])) chunks.push(c);
const ctl = gzipSync(Buffer.concat(chunks), { level: 9 });
const ar = (name, size) => Buffer.from(`${name.padEnd(16)}${String(time).padEnd(12)}${'0'.padEnd(6)}${'0'.padEnd(6)}${'100644'.padEnd(8)}${String(size).padEnd(10)}\x60\n`, 'latin1');
const dsize = statSync(dataFile).size;
async function* pack() {
  yield Buffer.from('!<arch>\n'); yield ar('debian-binary', 4); yield Buffer.from('2.0\n');
  yield ar('control.tar.gz', ctl.length); yield ctl; if (ctl.length % 2) yield Buffer.from('\n');
  yield ar('data.tar.gz', dsize); for await (const c of createReadStream(dataFile)) yield c; if (dsize % 2) yield Buffer.from('\n');
}
await pipeline(Readable.from(pack()), createWriteStream(deb));
rmSync(dataFile);
for (const f of [tgz, deb]) console.log(`${f}  ${(statSync(f).size / 1048576).toFixed(1)} MB`);

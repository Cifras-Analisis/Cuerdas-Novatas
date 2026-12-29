// Ventana de escritorio (Windows y Linux). La app se sirve desde un origen propio y seguro, sin servidor ni puertos.
const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const path = require('node:path');
const { Readable } = require('node:stream');

const ROOT = path.join(__dirname, '..', 'dist');
const ORIGIN = 'app://cuerdas';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const CSP = [
  "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:", "media-src 'self' blob:", "font-src 'self' data:", "connect-src 'self' blob: data: https:", "object-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'",
].join('; ');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);

async function serve(request) {
  const url = new URL(request.url);
  const file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (url.host !== 'cuerdas' || !file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
  try {
    const s = await stat(file);
    return new Response(Readable.toWeb(createReadStream(file)), {
      headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': String(s.size), 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' },
    });
  } catch { return new Response('', { status: 404 }); }
}

let win = null;
function open() {
  win = new BrowserWindow({
    width: 1240, height: 840, minWidth: 380, minHeight: 560, show: false, autoHideMenuBar: true, title: 'Cuerdas Novatas',
    icon: path.join(__dirname, 'icono.png'), backgroundColor: '#080706',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  // los enlaces externos van al navegador; la ventana nunca sale de la app
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(`${ORIGIN}/`)) e.preventDefault(); });
  void win.loadURL(`${ORIGIN}/index.html`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', serve);
    // solo la propia app puede pedir micrófono, cámara o mantener la pantalla encendida
    const allowed = new Set(['media', 'screen-wake-lock', 'clipboard-sanitized-write', 'fullscreen']);
    const mine = (o) => o === ORIGIN || String(o ?? '').startsWith(`${ORIGIN}/`);
    session.defaultSession.setPermissionRequestHandler((wc, permission, done, d) => done(allowed.has(permission) && mine(d.requestingUrl ?? wc?.getURL())));
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => allowed.has(permission) && mine(origin || wc?.getURL()));
    open();
    app.on('activate', () => { if (!win) open(); });
  });
  app.on('window-all-closed', () => app.quit());
}

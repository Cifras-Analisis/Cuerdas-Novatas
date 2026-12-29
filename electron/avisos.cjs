// Recordatorios de práctica en Windows y Linux. Los textos llegan de la página ya traducidos y todo queda en el equipo.
const { app, Menu, nativeImage, Notification, Tray } = require('electron');
const { mkdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const FLAG = '--recordatorio', NAME = 'Cuerdas Novatas', LATE = 3 * 3600e3;
const icon = path.join(__dirname, 'icono.png'), file = () => path.join(app.getPath('userData'), 'avisos.json');
const text = (x, max, d = '') => (typeof x === 'string' ? x.slice(0, max) : d);
const clean = (x) => ({
  channel: text(x?.channel, 80), open: text(x?.open, 40, 'Abrir'), quit: text(x?.quit, 40, 'Salir'),
  list: (Array.isArray(x?.list) ? x.list : []).slice(0, 50).map((r) => ({
    id: text(r?.id, 40), at: /^([01]\d|2[0-3]):[0-5]\d$/.test(r?.at) ? r.at : '', days: (Array.isArray(r?.days) ? r.days : []).filter((d) => Number.isInteger(d) && d >= 0 && d < 7), title: text(r?.title, 120), text: text(r?.text, 240), done: text(r?.done, 10),
  })).filter((r) => r.at && r.days.length),
});
const dayOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** La última vez que tocaba avisar, en milisegundos; cero si no hay ninguna en la semana. */
function lastTime(r, now) {
  const [h, m] = r.at.split(':').map(Number);
  for (let k = 0; k <= 7; k++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k, h, m); if (d <= now && r.days.includes(d.getDay())) return d.getTime(); }
  return 0;
}
/** Los que hay que mostrar entre la revisión anterior y ahora. Si ya se cumplió la meta del día, ninguno. */
const due = (list, before, now) => list.filter((r) => { const t = lastTime(r, now); return t > before && now - t < LATE && r.done !== dayOf(now); });

let state = { back: false, ...clean(null) }, before = Date.now(), tray = null, openWindow = () => {};
const save = () => { try { mkdirSync(path.dirname(file()), { recursive: true }); writeFileSync(file(), JSON.stringify(state)); } catch { /* disco lleno: avisará mientras la app siga abierta */ } };
const shown = new Set();
function notify(title, body) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon });
  shown.add(n); // si no se guarda, el aviso puede perderse antes de que lo pulsen
  n.on('click', () => { shown.delete(n); openWindow(); });
  n.on('close', () => shown.delete(n));
  n.show();
}
function check() { const now = new Date(); for (const r of due(state.list, before, now)) notify(r.title, r.text); before = now.getTime(); }

/** Abrir la app sin ventana al encender el equipo. Solo si el usuario lo activó. */
function atLogin(on) {
  if (!app.isPackaged) return;
  if (process.platform === 'win32') { app.setLoginItemSettings({ openAtLogin: on, name: NAME, path: process.execPath, args: [FLAG] }); return; }
  const f = path.join(process.env.XDG_CONFIG_HOME || path.join(app.getPath('home'), '.config'), 'autostart', 'org.cuerdasnovatas.app.desktop');
  try {
    if (!on) { rmSync(f, { force: true }); return; }
    mkdirSync(path.dirname(f), { recursive: true });
    writeFileSync(f, `[Desktop Entry]\nType=Application\nName=${NAME}\nExec="${process.execPath.replace(/(["`$\\])/g, '\\$1')}" ${FLAG}\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`);
  } catch { /* sin permiso para escribir ahí */ }
}
/** Ícono junto al reloj: deja ver que la app sigue abierta y permite cerrarla. */
function showTray() {
  if (!state.back || !state.list.length) { tray?.destroy(); tray = null; return; }
  if (!tray) { try { tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 32, height: 32 })); tray.setToolTip(NAME); tray.on('click', () => openWindow()); } catch { return; /* escritorio sin bandeja */ } }
  tray.setContextMenu(Menu.buildFromTemplate([{ label: state.open, click: () => openWindow() }, { type: 'separator' }, { label: state.quit, click: () => app.quit() }]));
}

module.exports = {
  FLAG, due, clean,
  start(open) {
    openWindow = open;
    try { const x = JSON.parse(readFileSync(file(), 'utf8')); state = { back: x?.back === true, ...clean(x) }; } catch { /* aún no hay */ }
    setInterval(check, 20000);
    showTray();
  },
  /** La página manda la lista completa cada vez que cambia. */
  take(json) {
    if (typeof json !== 'string' || json.length > 60000) return;
    let x;
    try { x = JSON.parse(json); } catch { return; }
    const had = state.list.length > 0;
    state = { back: state.back, ...clean(x) };
    if (state.back && had !== state.list.length > 0) atLogin(state.list.length > 0);
    save(); showTray();
  },
  background(on) {
    if (typeof on === 'boolean' && on !== state.back) { state.back = on; atLogin(on && state.list.length > 0); save(); showTray(); }
    return state.back;
  },
  /** Si debe seguir abierta sin ventana. */
  stays: () => state.back && state.list.length > 0,
  test: (title, body) => notify(text(title, 120), text(body, 240)),
};

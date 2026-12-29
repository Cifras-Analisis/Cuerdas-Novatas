// Convierte public/icono.svg en los iconos de escritorio. Uso: npx electron electron/iconos.cjs
const { app, BrowserWindow } = require('electron');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

app.disableHardwareAcceleration();
void app.whenReady().then(async () => {
  const root = path.join(__dirname, '..'), svg = readFileSync(path.join(root, 'public', 'icono.svg'), 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await w.loadURL('data:text/html,<canvas></canvas>');
  const png = async (n) => Buffer.from((await w.webContents.executeJavaScript(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${Buffer.from(svg.replace('<svg ', '<svg width="1024" height="1024" ')).toString('base64')}';await i.decode();const c=document.createElement('canvas');c.width=c.height=${n};const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(i,0,0,${n},${n});return c.toDataURL('image/png')})()`)).split(',')[1], 'base64');
  mkdirSync(path.join(__dirname, 'iconos'), { recursive: true });
  for (const n of [16, 24, 32, 48, 64, 128, 256, 512]) writeFileSync(path.join(__dirname, 'iconos', `${n}x${n}.png`), await png(n));
  writeFileSync(path.join(__dirname, 'icono.png'), await png(256));
  // .ico con los PNG dentro, válido desde Windows Vista
  const sizes = [16, 24, 32, 48, 64, 128, 256], imgs = await Promise.all(sizes.map(png)), head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((n, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n & 255; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += imgs[i].length; });
  writeFileSync(path.join(__dirname, 'icono.ico'), Buffer.concat([head, ...imgs]));
  console.log('iconos listos');
  app.exit(0);
});

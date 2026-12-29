// «Fotografía» una canción incluida: hoja con perspectiva, curva, sombra, ruido y compresión JPEG.
import { SONGS } from '../src/content/songs';
import { songXml } from '../src/core/dsl';
import { engrave } from '../src/core/engrave';
import { readScore, tidy, xmlOf } from '../src/core/score';

export async function photoBlob(id: string, level: number): Promise<Blob> {
  const song = SONGS.find((s) => s.id === id)!;
  const s = readScore(songXml(song));
  tidy(s.doc);
  const svg = await engrave(xmlOf(s), { width: 1500, scale: 70 });
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg.replace('<svg ', '<svg style="background:#fff" ')], { type: 'image/svg+xml' }));
  await img.decode();
  const W = 1700, H = Math.max(1100, img.height + 260);
  const page = new OffscreenCanvas(W, H), p = page.getContext('2d')!;
  p.fillStyle = '#fbf8f1'; p.fillRect(0, 0, W, H);
  p.fillStyle = '#111'; p.font = '44px serif'; p.textAlign = 'center'; p.fillText(song.title, W / 2, 90);
  p.drawImage(img, 100, 150);
  const c = new OffscreenCanvas(W + 200, H + 200), x = c.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = level ? '#6d5a45' : '#fff'; x.fillRect(0, 0, c.width, c.height);
  if (!level) x.drawImage(page, 100, 100);
  else {
    // perspectiva + hoja curva: se copia columna a columna
    x.filter = level > 1 ? 'blur(0.8px)' : 'none';
    for (let i = 0; i < W; i++) {
      const u = i / W;
      const shrink = 1 - 0.05 * level * u;
      const dy = 100 + (H * (1 - shrink)) / 2 + Math.sin(u * Math.PI) * 10 * level + u * 14 * level;
      x.drawImage(page, i, 0, 1, H, 100 + i, dy, 1.6, H * shrink);
    }
    x.filter = 'none';
    const g = x.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, 'rgba(255,240,200,.12)'); g.addColorStop(1, `rgba(30,20,10,${0.25 * level})`);
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 16 * level; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
    x.putImageData(d, 0, 0);
  }
  return c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
}

// Prueba de extremo a extremo: dibuja una canción, la «fotografía» y compara lo leído con el original.
// Abrir con: npm run dev  ->  http://localhost:5173/tests/lector.html?cancion=alegria&foto=2
import { SONGS } from '../src/content/songs';
import { songXml } from '../src/core/dsl';
import { engrave } from '../src/core/engrave';
import { readPhoto } from '../src/core/omr';
import { readScore, tidy, xmlOf } from '../src/core/score';

const q = new URLSearchParams(location.search);
const log = document.getElementById('log')!;
const w = window as unknown as { __r: unknown; __xml: string };

async function photo(id: string, level: number): Promise<ImageData> {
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
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
  const el = new Image(); el.src = URL.createObjectURL(blob); el.style.width = '420px';
  document.getElementById('fotos')!.append(el);
  const b = await createImageBitmap(blob);
  x.drawImage(b, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}

/** Fracción de notas correctas (altura y duración) según la alineación óptima. */
function compare(a: string[], b: string[]): number {
  const t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  return t[0][0] / Math.max(a.length, b.length);
}

(async () => {
  const id = q.get('cancion') ?? 'alegria', level = Number(q.get('foto') ?? 1);
  const img = await photo(id, level);
  const t0 = performance.now();
  const marks: Record<string, number> = {};
  const xml = await readPhoto(img, (p) => { marks[p.step] ??= Math.round(performance.now() - t0); log.textContent = `${p.step} ${p.done}/${p.total}`; }, Number(q.get('n') ?? 2)).result;
  w.__xml = xml;
  const truth = readScore(songXml(SONGS.find((s) => s.id === id)!)), got = readScore(xml);
  const key = (withDur: boolean) => (n: { midi: number; dur: number }) => (withDur ? `${n.midi}:${n.dur.toFixed(2)}` : String(n.midi));
  w.__r = {
    id, level, seconds: Math.round((performance.now() - t0) / 100) / 10, marks, notes: truth.notes.length, read: got.notes.length,
    pitch: compare(truth.notes.map(key(false)), got.notes.map(key(false))), pitchAndDuration: compare(truth.notes.map(key(true)), got.notes.map(key(true))),
    fifths: [truth.measures[0].fifths, got.measures[0].fifths], time: [truth.measures[0], got.measures[0]].map((m) => `${m.beats}/${m.beatType}`), measures: [truth.measures.length, got.measures.length], photo: got.notes[0]?.photo,
  };
  log.textContent = JSON.stringify(w.__r, null, 1);
})().catch((e) => { w.__r = { error: String(e) }; log.textContent = String(e.stack ?? e); });

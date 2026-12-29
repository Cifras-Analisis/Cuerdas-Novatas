// Prueba de extremo a extremo: dibuja una canción, la «fotografía» y compara lo leído con el original.
// Abrir con: npm run dev  ->  http://localhost:5173/tests/lector.html?cancion=alegria&foto=2
import { SONGS } from '../src/content/songs';
import { songXml } from '../src/core/dsl';
import { readPhoto } from '../src/core/omr';
import { readScore } from '../src/core/score';
import { photoBlob } from './foto';

const q = new URLSearchParams(location.search);
const log = document.getElementById('log')!;
const w = window as unknown as { __r: unknown; __xml: string };

async function photo(id: string, level: number): Promise<ImageData> {
  const blob = await photoBlob(id, level), el = new Image(); el.src = URL.createObjectURL(blob); el.style.width = '420px';
  document.getElementById('fotos')!.append(el);
  const b = await createImageBitmap(blob), x = new OffscreenCanvas(b.width, b.height).getContext('2d')!;
  x.drawImage(b, 0, 0);
  return x.getImageData(0, 0, b.width, b.height);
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
  const { xml } = await readPhoto(img, (p) => { marks[p.step] ??= Math.round(performance.now() - t0); log.textContent = `${p.step} ${p.done}/${p.total}`; }, { readers: Number(q.get('n') ?? 2), strict: q.has('estricta') }).result;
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

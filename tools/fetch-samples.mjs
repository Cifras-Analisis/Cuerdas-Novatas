// Descarga las muestras de FluidR3 (CC BY 3.0, vía gleitz/midi-js-soundfonts) y guarda una
// de cada tres notas en public/sounds/<instrumento>/<midi>.mp3; la app afina las demás.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sounds');
const BASE = 'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/';
const WANT = { // la muestra 60 del contrabajo viene en silencio
  violin: [55, 100], viola: [48, 90], cello: [36, 78], contrabass: [26, 57], acoustic_guitar_nylon: [40, 84],
  acoustic_guitar_steel: [40, 92], electric_bass_finger: [26, 62], acoustic_grand_piano: [21, 108],
};
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const index = {};
await Promise.all(Object.entries(WANT).map(async ([name, [lo, hi]]) => {
  const js = await (await fetch(`${BASE}${name}-mp3.js`)).text();
  const dir = join(out, name);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  index[name] = [];
  for (const m of js.matchAll(/"([A-G])(b?)(-?\d)":\s*"data:audio\/mp3;base64,([^"]+)"/g)) {
    const midi = (Number(m[3]) + 1) * 12 + PC[m[1]] - (m[2] ? 1 : 0);
    if (midi < lo || midi > hi || midi % 3) continue;
    writeFileSync(join(dir, `${midi}.mp3`), Buffer.from(m[4], 'base64'));
    index[name].push(midi);
  }
  index[name].sort((a, b) => a - b);
}));
writeFileSync(join(out, 'index.json'), JSON.stringify(index));
console.log(Object.entries(index).map(([k, v]) => `${k}: ${v.length}`).join('\n'));

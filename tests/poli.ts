// Mide el reconocimiento de varias notas a la vez con sonidos muestreados.
// Consola: const p = await import('/tests/poli.ts'); await p.run('alegria-piano', 'piano')
import { loadSound } from '../src/core/audio';
import { songXml } from '../src/core/dsl';
import { instrument } from '../src/core/instruments';
import { presence, spectrum, WINDOW } from '../src/core/poly';
import { timeline } from '../src/core/player';
import { readScore } from '../src/core/score';
import { SONGS } from '../src/content/songs';

export async function run(id: string, insId: string, noise = 0) {
  const ins = instrument(insId), song = SONGS.find((s) => s.id === id)!, line = timeline(readScore(songXml(song))), bank = await loadSound(ins.sound), spq = 60 / song.tempo, rate = 48000;
  const c = new OfflineAudioContext(1, Math.ceil((line.length * spq + 1) * rate), rate);
  for (const p of line.plays) {
    const s = bank.reduce((a, b) => (Math.abs(b.midi - p.midi) < Math.abs(a.midi - p.midi) ? b : a)), t = p.on * spq + 0.2, n = new AudioBufferSourceNode(c, { buffer: s.buf, playbackRate: 2 ** ((p.midi - s.midi) / 12) }), g = new GainNode(c, { gain: 0.6 });
    g.gain.setValueAtTime(0.6, t + p.dur * spq * 0.93); g.gain.setTargetAtTime(0, t + p.dur * spq * 0.93, 0.09); n.connect(g).connect(c.destination); n.start(t);
  }
  const x = (await c.startRendering()).getChannelData(0);
  if (noise) for (let i = 0; i < x.length; i++) x[i] += (Math.random() * 2 - 1) * noise;
  const groups = new Map<number, typeof line.plays>();
  for (const p of line.plays) groups.set(p.on, [...(groups.get(p.on) ?? []), p]);
  const yes: number[] = [], no: Record<string, number[]> = { '-1': [], '1': [], '-2': [], '2': [], '-12': [], '12': [] }, miss: string[] = [];
  for (const [on, g] of groups) {
    const sounding = new Set(line.plays.filter((p) => p.on <= on + 1e-6 && p.on + p.dur > on + 1e-6).map((p) => p.midi)), end = Math.min(0.42, g[0].dur * spq), best = new Map<string, number>();
    for (let d = 0.12; d <= Math.max(0.14, end); d += 0.04) {
      const e = Math.round((on * spq + 0.2 + d) * rate);
      if (e < WINDOW || e > x.length) continue;
      const db = spectrum(x.subarray(e - WINDOW, e)), put = (k: string, v: number) => best.set(k, Math.max(best.get(k) ?? 0, v));
      presence(db, rate, g.map((p) => p.midi)).forEach((v, i) => put(`y${i}`, v));
      for (const s of Object.keys(no)) presence(db, rate, g.map((p) => p.midi + Number(s))).forEach((v, i) => { if (!sounding.has(g[i].midi + Number(s))) put(`${s}/${i}`, v); });
    }
    best.forEach((v, k) => { if (k[0] === 'y') { yes.push(v); if (v < 0.5) miss.push(`${on}:${g[Number(k.slice(1))].midi} ${v.toFixed(2)}`); } else no[k.split('/')[0]].push(v); });
  }
  const rate2 = (a: number[], t: number) => `${a.filter((v) => v >= t).length}/${a.length}`;
  return { reconoce: [0.4, 0.5, 0.6].map((t) => `${t}: ${rate2(yes, t)}`), falsos: Object.fromEntries(Object.entries(no).map(([k, a]) => [k, [0.4, 0.5, 0.6].map((t) => rate2(a, t)).join('  ')])), miss: miss.slice(0, 10) };
}

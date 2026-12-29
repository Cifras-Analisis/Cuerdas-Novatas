// Micrófono simulado para probar la app sin instrumento: toca la canción con una desafinación conocida.
// En la consola del navegador, con la app abierta en una práctica:
//   const t = await import('/tests/simulado.ts'); await t.practice('estrellita', [0, 25, -25])
import { audio, loadSound, playLoaded } from '../src/core/audio';
import { songXml } from '../src/core/dsl';
import { Player, timeline } from '../src/core/player';
import { readScore } from '../src/core/score';
import { progress, set, settings } from '../src/core/store';
import { instrument } from '../src/core/instruments';
import { SONGS } from '../src/content/songs';

const button = (t: string) => [...document.querySelectorAll<HTMLElement>('button')].find((x) => x.textContent?.trim() === t || x.getAttribute('aria-label') === t);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export let dest: MediaStreamAudioDestinationNode;
export async function mic() {
  const c = audio();
  await c.resume();
  dest ??= new MediaStreamAudioDestinationNode(c);
  navigator.mediaDevices.getUserMedia = async () => dest.stream.clone();
  set({ latency: 0 });
}
/** Toca notas sueltas por el micrófono simulado: [midi, segundos][] */
export async function notes(list: [number, number][], sound = settings.value.instrument) {
  await mic();
  const s = instrument(sound).sound, bank = await loadSound(s);
  let t = audio().currentTime + 0.2;
  for (const [m, d] of list) { playLoaded(bank, s, m, { when: t, dur: d * 0.93, out: dest, gain: 0.9 }); t += d; }
  await wait((t - audio().currentTime) * 1000 + 300);
}
/** Devuelve cuántas notas calificó la app como se esperaba. */
export async function practice(id: string, cents: number[], opts: { noise?: number; seconds?: number; speed?: number } = {}) {
  await mic();
  const ins = instrument(settings.value.instrument), bank = await loadSound(ins.sound), line = timeline(readScore(songXml(SONGS.find((s) => s.id === id)!)));
  const heads = [...new Set(line.plays.map((p) => p.on))];
  const want = line.plays.map((p) => cents[heads.indexOf(p.on) % cents.length]);
  if (opts.noise) { const c = audio(), b = new AudioBuffer({ length: c.sampleRate * 2, sampleRate: c.sampleRate }), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * opts.noise; const n = new AudioBufferSourceNode(c, { buffer: b, loop: true }); n.connect(dest); n.start(); }
  const play = Player.prototype.play;
  Player.prototype.play = async function (this: Player, at?: number) {
    await play.call(this, at);
    line.plays.forEach((p, i) => { const from = this.timeOf(p.on); playLoaded(bank, ins.sound, p.midi + want[i] / 100, { when: from + 0.01, dur: (this.timeOf(p.on + p.dur) - from) * 0.93, out: dest, gain: 0.9 }); });
  } as typeof play;
  if (button('Escucharme')?.getAttribute('aria-pressed') !== 'true') button('Escucharme')!.click();
  await wait(150);
  if (button('La app toca la melodía')?.getAttribute('aria-pressed') === 'true') button('La app toca la melodía')!.click();
  await wait(150);
  const before = progress.value.takes.length;
  button('Tocar')!.click();
  const end = performance.now() + (opts.seconds ?? 90) * 1000;
  while (performance.now() < end && progress.value.takes.length === before) await wait(250);
  Player.prototype.play = play;
  const t = progress.value.takes[0];
  if (progress.value.takes.length === before) return { termino: false, dice: document.querySelector('.live')?.textContent, marcas: document.querySelectorAll('.v-bien,.v-alto,.v-bajo,.v-otra,.v-falta').length };
  const tol = settings.value.tolerance, exp = want.map((c) => (Math.abs(c) <= tol ? 'bien' : c > 0 ? 'alto' : 'bajo')), byOn = line.plays.map((p, i) => ({ on: p.on, exp: exp[i], c: want[i] }));
  const got = t.notes, ok = got.filter((n, i) => n.verdict === byOn[i]?.exp).length;
  return { termino: true, notas: got.length, esperadas: exp.length, aciertos: ok, errorMedioCents: +(got.reduce((a, n, i) => a + Math.abs(n.cents - byOn[i].c), 0) / got.length).toFixed(1), fallos: got.flatMap((n, i) => (n.verdict === byOn[i]?.exp ? [] : [`${i}: ${n.midi} ${n.verdict} ${n.cents} (era ${byOn[i]?.exp} ${byOn[i]?.c})`])).slice(0, 12) };
}

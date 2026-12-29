// De Guitar Pro a partitura. Aquí solo se leen los datos que ya sacó alphaTab.
import type { model } from '@coderline/alphatab/core';
import { DIV } from './dsl';
import { writeXml, type Hit, type HitBar } from './tab';
import { tr } from '../i18n';

export interface GpTrack { name: string; /** cuerdas al aire de aguda a grave, sin cejilla */ strings: number[]; capo: number; notes: number; bars: HitBar[] }
export interface GpFile { title: string; artist: string; tempo: number; tracks: GpTrack[] }
const TICK = 960 / DIV;

export function convert(s: model.Score): GpFile {
  return { title: s.title.slice(0, 200), artist: s.artist.slice(0, 200), tempo: Math.min(300, Math.max(20, Math.round(s.tempo) || 90)), tracks: s.tracks.flatMap((t) => {
    const st = t.staves[0];
    // la percusión no tiene notas que afinar ni cuerdas que pisar
    if (!st || st.isPercussion) return [];
    const strings = [...st.stringTuning.tunings], n = strings.length;
    let count = 0;
    const bars = st.bars.map((b): HitBar => {
      const m = s.masterBars[b.index], at = new Map<number, Hit>(), full = (m.timeSignatureNumerator * 4 * DIV) / m.timeSignatureDenominator;
      let end = 0;
      for (const v of b.voices) for (const x of v.beats) {
        if (x.graceType !== 0) continue;
        const on = Math.round(x.displayStart / TICK), dur = Math.max(1, Math.round(x.displayDuration / TICK));
        end = Math.max(end, on + dur);
        const notes = x.notes.filter((q) => !q.isDead && !q.isPercussion).map((q) => ({ midi: q.realValue, ...(q.isStringed && n ? { string: n - q.string + 1, fret: q.fret } : {}), ...(q.isTieDestination ? { hold: true } : {}), ...(q.hammerPullOrigin || q.slideOrigin ? { tied: true } : {}) }));
        if (!notes.length) continue;
        count += notes.length;
        const h = at.get(on);
        if (!h) at.set(on, { at: on, dur, notes }); else { h.dur = Math.max(h.dur!, dur); for (const q of notes) if (!h.notes.some((o) => o.midi === q.midi)) h.notes.push(q); }
      }
      const hits = [...at.values()].filter((h) => h.at < full).sort((a, c) => a.at - c.at);
      for (const h of hits) h.notes.sort((a, c) => a.midi - c.midi);
      const ends = m.alternateEndings ? [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => m.alternateEndings & (1 << i)).map((i) => i + 1).join(',') : '';
      return { hits, beats: m.timeSignatureNumerator, beatType: m.timeSignatureDenominator, fifths: b.keySignature, ...(m.isAnacrusis && end && end < full ? { len: end } : {}), ...(m.isRepeatStart ? { open: true } : {}), ...(m.repeatCount > 1 ? { close: m.repeatCount } : {}), ...(ends ? { ending: ends } : {}) };
    });
    // una pista terminada en compases vacíos se acorta
    while (bars.length > 1 && !bars[bars.length - 1].hits.length && !bars[bars.length - 1].close) bars.pop();
    return count ? [{ name: t.name.trim().slice(0, 80) || tr('Pista'), strings, capo: st.capo, notes: count, bars }] : [];
  }) };
}
export const gpXml = (f: GpFile, t: GpTrack, title: string): string => writeXml(t.bars, { title: title || f.title || tr('Tablatura'), composer: f.artist, tempo: f.tempo, strings: t.strings, capo: t.capo, octaveDown: t.strings.length > 5 || (t.strings.length > 0 && t.strings[0] < 55), ...(t.strings.length ? { clef: t.strings[t.strings.length - 1] <= 33 && t.strings.length <= 5 ? 'F' as const : 'G' as const } : {}) });

/** Reconoce el archivo por sus primeros bytes, no por el nombre. */
export function isGuitarPro(b: Uint8Array): boolean {
  const s = String.fromCharCode(...b.subarray(0, 64));
  // GP3 a GP5 empiezan por su nombre; GPX, por BCFZ o BCFS; GP7 y GP8 son un ZIP que empieza por VERSION o Content
  return /^.FICHIER GUITAR PRO/.test(s) || /^BCF[ZS]/.test(s) || (s.startsWith('PK') && /^.{26,30}(?:VERSION|Content\/)/s.test(s));
}
export function openGuitarPro(b: Uint8Array): Promise<GpFile> {
  if (b.length > 20e6) return Promise.reject(new Error(tr('El archivo es demasiado grande para ser una tablatura.')));
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./gp-worker.ts', import.meta.url), { type: 'module' });
    const end = (f: () => void) => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => no(new Error(tr('El archivo tarda demasiado en abrirse. Puede estar dañado.')))), 30000);
    w.onmessage = (e: MessageEvent<{ ok?: GpFile; error?: string }>) => end(() => (e.data.ok?.tracks.length ? ok(e.data.ok) : no(new Error(e.data.error ? tr(e.data.error) : tr('El archivo no tiene notas para tocar.')))));
    w.onerror = () => end(() => no(new Error(tr('No pude abrir este archivo de Guitar Pro.'))));
    w.postMessage(b);
  });
}

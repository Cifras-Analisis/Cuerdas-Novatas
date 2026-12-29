// Notación compacta para canciones y ejercicios -> MusicXML.
//   "D4q E4 F#4h | r D4e E4 [C4 E4 G4]q |"   w h q e s = redonda…semicorchea, «.» puntillo, «t» tresillo.
// La duración se mantiene hasta que se escriba otra. «~» liga con la nota siguiente, «(» «)» ligadura de arco.
import { readChord, type Chord } from './harmony';
import { LETTERS, parsePitch, type Mode, type Spelled } from './music';
import { tr } from '../i18n';

export interface SongDef {
  id: string; title: string; composer?: string; fifths: number; beats: number; beatType: number; tempo: number;
  notes: string; clef?: 'G' | 'F' | 'C'; /** guitarra: `notes` va como se lee y suena una octava abajo (clave con un 8) */ octaveDown?: boolean;
  /** segundo pentagrama (mano izquierda del piano) */ left?: string;
  /** acordes cifrados: compases separados por «|», repartidos por igual si hay varios */ harmony?: string;
  /** si falta se deduce por la última nota */ mode?: Mode;
}

export const DIV = 24; // divisiones por negra: admite tresillos y semifusas
const TYPES: Record<string, [string, number]> = {
  w: ['whole', 96], h: ['half', 48], q: ['quarter', 24], e: ['eighth', 12], s: ['16th', 6], x: ['32nd', 3],
};
export interface Tok { pitches: Spelled[]; type: string; dots: number; triplet: boolean; dur: number; tie: boolean; slurOn: boolean; slurOff: boolean }

export function parseTokens(src: string): Tok[][] {
  const bars: Tok[][] = [[]];
  let d = 'q';
  const re = /\s*(\||(\(?)(?:(r)|\[([^\]]+)\]|([A-G](?:##|bb|#|b)?\d))([whqesx]\.{0,2}t?)?(~?)(\)?))/gy;
  re.lastIndex = 0;
  let last = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    last = re.lastIndex;
    if (m[1] === '|') { bars.push([]); continue; }
    if (m[6]) d = m[6];
    const [type, base] = TYPES[d[0]];
    const dots = (d.match(/\./g) ?? []).length;
    const triplet = d.endsWith('t');
    let dur = base * (2 - 2 ** -dots);
    if (triplet) dur = (dur * 2) / 3;
    const pitches = m[3] ? [] : (m[4] ? m[4].trim().split(/\s+/) : [m[5]]).map(parsePitch);
    bars[bars.length - 1].push({ pitches, type, dots, triplet, dur, tie: !!m[7], slurOn: !!m[2], slurOff: !!m[8] });
  }
  if (src.slice(last).trim()) throw new Error(tr`No entiendo: «${src.slice(last).trim().slice(0, 20)}»`);
  if (!bars[bars.length - 1].length) bars.pop();
  return bars;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

const KIND: Record<string, string> = { '': 'major', m: 'minor', '7': 'dominant', maj7: 'major-seventh', m7: 'minor-seventh', dim: 'diminished', sus4: 'suspended-fourth', sus2: 'suspended-second' };
export function harmonyXml(name: string): string {
  const c: Chord | null = readChord(name), m = /^([A-G])([#b]?)/.exec(name);
  if (!c || !m || KIND[c.suffix] === undefined) throw new Error(tr`No entiendo el acorde «${name}»`);
  return `<harmony><root><root-step>${m[1]}</root-step>${m[2] ? `<root-alter>${m[2] === '#' ? 1 : -1}</root-alter>` : ''}</root><kind${c.suffix ? ` text="${c.suffix}"` : ''}>${KIND[c.suffix]}</kind></harmony>`;
}
function barXml(bar: Tok[], voice: number, staff: number, ids: { n: number }, state: { tie: boolean }, oct = 0, chords: string[] = []): string {
  let x = '', at = 0, k = 0;
  const step = bar.reduce((a, t) => a + t.dur, 0) / Math.max(1, chords.length);
  for (const t of bar) {
    while (k < chords.length && k * step <= at) x += harmonyXml(chords[k++]);
    at += t.dur;
    const list: (Spelled | null)[] = t.pitches.length ? t.pitches : [null];
    list.forEach((p, i) => {
      const nots = [
        state.tie && p ? '<tied type="stop"/>' : '', t.tie && p ? '<tied type="start"/>' : '',
        i === 0 && t.slurOn ? '<slur type="start" number="1"/>' : '', i === 0 && t.slurOff ? '<slur type="stop" number="1"/>' : '',
      ].join('');
      x += `<note id="n${ids.n++}">${i ? '<chord/>' : ''}${p
        ? `<pitch><step>${LETTERS[p.step]}</step>${p.alter ? `<alter>${p.alter}</alter>` : ''}<octave>${p.octave + oct}</octave></pitch>`
        : '<rest/>'}<duration>${t.dur}</duration>${state.tie && p ? '<tie type="stop"/>' : ''}${t.tie && p ? '<tie type="start"/>' : ''}`
        + `<voice>${voice}</voice><type>${t.type}</type>${'<dot/>'.repeat(t.dots)}`
        + `${t.triplet ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : ''}`
        + `<staff>${staff}</staff>${nots ? `<notations>${nots}</notations>` : ''}</note>`;
    });
    state.tie = t.tie;
  }
  return x;
}

export function songXml(s: SongDef): string {
  const right = parseTokens(s.notes);
  const left = s.left ? parseTokens(s.left) : null;
  const full = (s.beats * 4 * DIV) / s.beatType;
  const len = (b: Tok[]) => b.reduce((a, t) => a + t.dur, 0);
  const pickup = right.length > 1 && len(right[0]) < full;
  const ids = { n: 1 };
  const st1 = { tie: false }, st2 = { tie: false };
  const clefs = { G: ['G', 2], F: ['F', 4], C: ['C', 3] } as const;
  const clef = (c: 'G' | 'F' | 'C', n: number) =>
    `<clef number="${n}"><sign>${clefs[c][0]}</sign><line>${clefs[c][1]}</line>${s.octaveDown && n === 1 ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>`;
  const chords = s.harmony?.split('|').map((c) => c.trim().split(/\s+/).filter(Boolean)) ?? [];
  const bars = right.map((b, i) => {
    const attrs = i ? '' : `<attributes><divisions>${DIV}</divisions><key><fifths>${s.fifths}</fifths>${s.mode ? `<mode>${{ mayor: 'major', menor: 'minor', dórico: 'dorian' }[s.mode]}</mode>` : ''}</key><time><beats>${s.beats}</beats><beat-type>${s.beatType}</beat-type></time>`
      + `${left ? '<staves>2</staves>' : ''}${clef(s.clef ?? 'G', 1)}${left ? clef('F', 2) : ''}</attributes>`
      + `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${s.tempo}</per-minute></metronome></direction-type><sound tempo="${s.tempo}"/></direction>`;
    const back = left?.[i] ? `<backup><duration>${len(b)}</duration></backup>${barXml(left[i], 5, 2, ids, st2)}` : '';
    const end = i === right.length - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : '';
    const no = pickup ? i : i + 1;
    return `<measure number="${no}"${pickup && !i ? ' implicit="yes"' : ''}>${attrs}${barXml(b, 1, 1, ids, st1, s.octaveDown ? -1 : 0, chords[i - (pickup ? 1 : 0)])}${back}${end}</measure>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${esc(s.title)}</work-title></work>`
    + `<identification>${s.composer ? `<creator type="composer">${esc(s.composer)}</creator>` : ''}</identification>`
    + `<part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${bars.join('')}</part></score-partwise>`;
}

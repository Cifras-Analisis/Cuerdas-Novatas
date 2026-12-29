// Importar MusicXML, MXL y MIDI.
import { unzipSync, strFromU8 } from 'fflate';
import { DIV } from './dsl';
import { isGuitarPro, openGuitarPro, type GpFile } from './gp';
import { LETTERS, spell } from './music';
import { parseXml, readScore, setComposer, setTitle, tidy, xmlOf, type Score } from './score';
import { tr } from '../i18n';

/** Valida y ordena una partitura. Conserva el dibujo original si ya trae barras de corchea. `name` es el título si el archivo no trae uno. */
export function cleanXml(xml: string, o: { photo?: boolean; tidy?: boolean; name?: string; composer?: string } = {}): { xml: string; title: string; composer: string } {
  const doc = parseXml(xml);
  const s = readScore(doc);
  if (!s.notes.length) throw new Error(tr('El archivo no contiene notas.'));
  if (o.photo || o.tidy || !doc.getElementsByTagName('beam').length) tidy(doc);
  // el lector de fotos llama «Voice» o «Piano» a cada parte: no está escrito en la hoja
  if (o.photo) doc.querySelectorAll('part-name, part-abbreviation').forEach((e) => { e.textContent = ''; });
  const title = s.title === tr('Sin título') && o.name ? o.name : s.title;
  if (title !== s.title) setTitle(s, title);
  const composer = s.composer || o.composer || '';
  if (composer !== s.composer) setComposer(s, composer);
  return { xml: xmlOf(s), title, composer };
}

/** Partitura escrita como texto o de Guitar Pro: necesita que se elija qué hacer con ella. */
export interface TabSource { name: string; text?: string; gp?: GpFile }
/** Devuelve la tablatura del archivo, o null si es una partitura normal. */
export async function openTab(f: File): Promise<TabSource | null> {
  if (f.size > MAX) throw new Error(tr('El archivo es demasiado grande para ser una partitura.'));
  const b = new Uint8Array(await f.arrayBuffer()), name = f.name.replace(/\.[^.]+$/, '');
  if (isGuitarPro(b)) return { name, gp: await openGuitarPro(b) };
  if (/\.(txt|tab|crd|abc)$/i.test(f.name) || f.type === 'text/plain') {
    // los textos antiguos no suelen venir en UTF-8
    let text = new TextDecoder('utf-8').decode(b.subarray(0, 400000));
    if (text.includes('\ufffd')) text = new TextDecoder('windows-1252').decode(b.subarray(0, 400000));
    // sin caracteres de control: el texto es solo texto
    text = text.replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
    if (!text.includes('<score-partwise')) return { name, text };
  }
  return null;
}

export async function importFile(f: File): Promise<{ xml: string; title: string; composer: string }> {
  if (f.size > MAX) throw new Error(tr('El archivo es demasiado grande para ser una partitura.'));
  const b = new Uint8Array(await f.arrayBuffer());
  const name = f.name.replace(/\.[^.]+$/, '');
  if (b[0] === 0x50 && b[1] === 0x4b) return cleanXml(unpackMxl(b), { name });
  if (strFromU8(b.subarray(0, 4)) === 'MThd') return cleanXml(midiToXml(b, name), { name });
  const utf16 = (b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff);
  const t = new TextDecoder(utf16 ? (b[0] === 0xff ? 'utf-16le' : 'utf-16be') : 'utf-8').decode(b);
  if (!t.includes('<score-partwise')) throw new Error(tr('Formato no reconocido. Usa MusicXML (.musicxml, .xml, .mxl), MIDI (.mid), Guitar Pro, ABC, una tablatura de texto, PDF o una imagen.'));
  return cleanXml(t, { name });
}
/** Abre una partitura incluida en la app, que ya viene limpia. */
export function openMxl(b: Uint8Array): Score {
  const s = readScore(unpackMxl(b));
  if (!s.doc.getElementsByTagName('beam').length) tidy(s.doc);
  return s;
}
/** Ninguna partitura real se acerca a esto. Evita que un archivo hecho para dañar llene la memoria. */
const MAX = 40e6;
function unpackMxl(b: Uint8Array): string {
  const z = unzipSync(b, { filter: (f) => { if (f.originalSize > MAX) throw new Error(tr('El archivo comprimido es demasiado grande para ser una partitura.')); return /\.(musicxml|xml)$/i.test(f.name); } });
  const c = z['META-INF/container.xml'];
  const path = c && /full-path="([^"]+)"/.exec(strFromU8(c))?.[1];
  const key = path && z[path] ? path : Object.keys(z).find((k) => /\.(musicxml|xml)$/i.test(k) && !k.startsWith('META-INF'));
  if (!key) throw new Error(tr('El archivo comprimido no contiene una partitura. Si es de MuseScore (.mscz), ábrelo en ese programa, que es gratuito, y expórtalo como MusicXML.'));
  return strFromU8(z[key]);
}

interface MNote { midi: number; on: number; off: number; ch: number; track: number }
/** Convierte un MIDI en una partitura de una voz, ajustada a semicorcheas. */
export function midiToXml(b: Uint8Array, title: string): string {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ppq = v.getUint16(12);
  if (ppq & 0x8000) throw new Error(tr('Este MIDI usa tiempo SMPTE, que no se admite.'));
  let p = 14, tempo = 120, beats = 4, beatType = 4, fifths = 0;
  const notes: MNote[] = [];
  for (let tr = 0; p + 8 <= b.length; tr++) {
    const id = strFromU8(b.subarray(p, p + 4)), end = p + 8 + v.getUint32(p + 4);
    p += 8;
    if (id !== 'MTrk') { p = end; continue; }
    let t = 0, st = 0;
    const open = new Map<number, MNote>();
    const vlq = () => { let n = 0, c; do { c = b[p++]; n = (n << 7) | (c & 127); } while (c & 128); return n; };
    while (p < end) {
      t += vlq();
      if (b[p] & 128) st = b[p++];
      if (st === 0xff) {
        const type = b[p++], len = vlq();
        if (type === 0x51 && t === 0) tempo = Math.round(60000000 / ((b[p] << 16) | (b[p + 1] << 8) | b[p + 2]));
        if (type === 0x58 && t === 0) { beats = b[p]; beatType = 2 ** b[p + 1]; }
        if (type === 0x59 && t === 0) fifths = v.getInt8(p);
        p += len;
      } else if (st >= 0xf0) p += vlq();
      else {
        const k = st >> 4, a = b[p++], d = k === 12 || k === 13 ? 0 : b[p++], key = (st & 15) * 128 + a;
        if (k === 9 && d) { const n = { midi: a, on: t / ppq, off: t / ppq, ch: st & 15, track: tr }; open.get(key) && (open.get(key)!.off = t / ppq); open.set(key, n); notes.push(n); }
        else if (k === 8 || (k === 9 && !d)) { const n = open.get(key); if (n) { n.off = t / ppq; open.delete(key); } }
      }
    }
    p = end;
  }
  const melodic = notes.filter((n) => n.ch !== 9 && n.off > n.on);
  if (!melodic.length) throw new Error(tr('El MIDI no contiene notas.'));
  // la pista con la melodía: la de más notas entre las más agudas
  const tracks = new Map<string, MNote[]>();
  for (const n of melodic) { const k = `${n.track}/${n.ch}`; tracks.set(k, [...(tracks.get(k) ?? []), n]); }
  const pick = [...tracks.values()].sort((a, c) => score(c) - score(a))[0];
  function score(a: MNote[]) { return Math.min(200, a.length) + (a.reduce((s, n) => s + n.midi, 0) / a.length) * 2; }
  const G = 4; // semicorcheas por negra
  const at = new Map<number, { set: Set<number>; off: number }>();
  for (const n of pick) { const on = Math.round(n.on * G), off = Math.max(on + 1, Math.round(n.off * G)); const e = at.get(on) ?? { set: new Set<number>(), off }; e.set.add(n.midi); e.off = Math.max(e.off, off); at.set(on, e); }
  const ons = [...at.keys()].sort((a, c) => a - c);
  const bar = (beats * 4 * G) / beatType;
  const total = Math.ceil(Math.max(...ons.map((o) => at.get(o)!.off)) / bar) * bar;
  const T: [number, string, number][] = [[16, 'whole', 0], [12, 'half', 1], [8, 'half', 0], [6, 'quarter', 1], [4, 'quarter', 0], [3, 'eighth', 1], [2, 'eighth', 0], [1, '16th', 0]];
  let out = '', cur = 0;
  const emit = (ms: number[], from: number, to: number) => {
    let q = from;
    while (q < to) {
      if (q % bar === 0) out += `${q ? '</measure>' : ''}<measure number="${q / bar + 1}">${q ? '' : `<attributes><divisions>${DIV}</divisions><key><fifths>${fifths}</fifths></key><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time><clef><sign>${pick.reduce((s, n) => s + n.midi, 0) / pick.length < 55 ? 'F</sign><line>4' : 'G</sign><line>2'}</line></clef></attributes><direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute></metronome></direction-type><sound tempo="${tempo}"/></direction>`}`;
      const room = Math.min(to - q, bar - (q % bar));
      const [len, type, dot] = T.find(([l]) => l <= room)!;
      const stop = q > from, start = q + len < to;
      (ms.length ? ms : [-1]).forEach((m, i) => {
        const s = m < 0 ? null : spell(m, fifths);
        out += `<note>${i ? '<chord/>' : ''}${s ? `<pitch><step>${LETTERS[s.step]}</step>${s.alter ? `<alter>${s.alter}</alter>` : ''}<octave>${s.octave}</octave></pitch>` : '<rest/>'}<duration>${(len * DIV) / G}</duration>${s && stop ? '<tie type="stop"/>' : ''}${s && start ? '<tie type="start"/>' : ''}<voice>1</voice><type>${type}</type>${dot ? '<dot/>' : ''}${s && (stop || start) ? `<notations>${stop ? '<tied type="stop"/>' : ''}${start ? '<tied type="start"/>' : ''}</notations>` : ''}</note>`;
      });
      q += len;
    }
  };
  ons.forEach((o, i) => {
    if (o > cur) emit([], cur, o);
    const next = ons[i + 1] ?? total;
    let off = Math.min(at.get(o)!.off, next);
    if (next - off <= 1 && next <= total) off = next; // cierra huecos de interpretación
    emit([...at.get(o)!.set].sort((a, c) => a - c), o, off);
    cur = off;
  });
  if (cur < total) emit([], cur, total);
  const esc = title.replace(/[&<>]/g, ' ');
  return `<?xml version="1.0"?><score-partwise version="4.0"><work><work-title>${esc}</work-title></work><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${out}</measure></part></score-partwise>`;
}

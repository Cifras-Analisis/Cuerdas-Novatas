// Lee tablaturas escritas como texto, de las que circulan en internet, y las convierte en partitura.
// El texto se trata solo como datos: nada de lo que traiga se ejecuta ni se muestra como página.
import { DIV, harmonyXml } from './dsl';
import type { Instrument } from './instruments';
import { LETTERS, mod, spell, type Spelled } from './music';
import { tr } from '../i18n';

export interface TabNote { /** 0 = cuerda de arriba del dibujo, la más aguda */ line: number; fret: number; /** ligado con la nota anterior de la cuerda: h, p o deslizado */ tied?: boolean }
export interface TabEvent { /** columna dentro del compás */ col: number; notes: TabNote[] }
export interface TabBar { width: number; events: TabEvent[]; /** negras escritas encima (letras o cuenta), por evento */ beat?: number[]; open?: boolean; close?: number }
export interface Tab {
  /** cuerdas al aire de arriba abajo, sin cejilla */ tuning: number[]; capo: number; bars: TabBar[];
  /** el texto trae el ritmo */ rhythm: boolean; /** golpes apagados «x», que no tienen altura */ muted: number;
  beats: number; beatType: number; tempo: number; title: string;
}

const STD: Record<number, number[]> = { 4: [43, 38, 33, 28], 5: [43, 38, 33, 28, 23], 6: [64, 59, 55, 50, 45, 40], 7: [64, 59, 55, 50, 45, 40, 35], 8: [64, 59, 55, 50, 45, 40, 35, 30] };
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (s: string) => mod(PC[s[0].toUpperCase()] + (s[1] === '#' || s[1] === '♯' ? 1 : s[1] === 'b' || s[1] === '♭' ? -1 : 0), 12);

/** Una cuerda dibujada: nombre opcional y muchos guiones. */
const LINE = /^\s*(?:([A-Ga-g][#b♯♭]?)\d?\s*)?([|:│║\-–—=].*)$/;
const BODY = /^[-–—=|│║:.\dhpbrsxtXHPBRSTvVoO/\\~()<>[\]*^+ ]*$/;
interface Raw { name: string; body: string; x: number }
function readLine(l: string): Raw | null {
  // un comentario al final («x2», «repetir») no es parte de la cuerda
  const m = LINE.exec(l.replace(/\t/g, '    ').replace(/([|│║])\s+(?:\(?[xX]\s?\d+\)?|\(?\d+\s?[xX]\)?|[^\d\s|-]{3,}).*$/, '$1'));
  if (!m) return null;
  const body = m[2].replace(/[–—=]/g, '-').replace(/[│║]/g, '|').trimEnd();
  if (!BODY.test(body) || (body.match(/-/g) ?? []).length < Math.max(3, body.length * 0.12)) return null;
  return { name: m[1] ?? '', body, x: l.replace(/\t/g, '    ').indexOf(m[2]) };
}

export const isTabLine = (l: string) => readLine(l) !== null;

/** Afinación según los nombres escritos; lo que falte sale de la habitual. */
function tuningOf(names: string[], text: string, prefer?: Instrument): number[] {
  const n = names.length, given = names.every(Boolean) ? names.map(pcOf) : null, key = given?.join();
  let base = STD[n] ?? STD[6].slice(0, n);
  if (n === 4) {
    if (key === [4, 9, 2, 7].join()) base = [76, 69, 62, 55]; // violín y mandolina
    else if (key === [9, 4, 0, 7].join()) base = [69, 64, 60, 67]; // ukelele
    else if (!given && prefer?.strings.length === 4) base = high(prefer);
  } else if (!given && n === 6 && prefer?.strings.length === 6) base = high(prefer);
  if (given) return base.map((m, i) => { const d = mod(given[i] - m, 12); return m + (d > 6 ? d - 12 : d); });
  const w = /(?:tuning|afinaci[oó]n|tuned to|standard)\s*[:=]?\s*((?:[A-Ga-g][#b♯♭]?[\s,-]*){4,8})(?:\r?\n|$|[^A-Za-z])/i.exec(text)?.[1]?.match(/[A-Ga-g][#b♯♭]?/g);
  if (w && w.length === n) return base.map((m, i) => { const d = mod(pcOf(w[n - 1 - i]) - m, 12); return m + (d > 6 ? d - 12 : d); });
  if (/drop[ -]?d\b/i.test(text) && n === 6) return [...base.slice(0, 5), base[5] - 2];
  return /half[ -]step down|1\/2 step down|medio tono (?:abajo|menos)|\bE(?:b|♭) tuning/i.test(text) ? base.map((m) => m - 1) : base;
}
const high = (i: Instrument) => [...i.strings].reverse();

interface Cell { col: number; wide: boolean; note: TabNote }
function readString(seg: string, line: number): { cells: Cell[]; muted: number } {
  const cells: Cell[] = [];
  let muted = 0, link = false;
  for (let i = 0; i < seg.length; i++) {
    const c = seg[i];
    if (/\d/.test(c)) {
      const two = /\d/.test(seg[i + 1] ?? '') && Number(seg.slice(i, i + 2)) <= 24, v = two ? seg.slice(i, i + 2) : c;
      cells.push({ col: i, wide: two, note: { line, fret: Number(v), ...(link ? { tied: true } : {}) } });
      if (two) i++;
      link = false;
      // «7b9r7»: los números que siguen dicen hasta dónde estirar, no son notas nuevas
      const bend = /^(?:[bB]\(?\d*\)?(?:[rR]\(?\d*\)?)?)/.exec(seg.slice(i + 1));
      if (bend) i += bend[0].length;
    } else if (/[xX]/.test(c)) { muted++; link = false; }
    else if (/[hpstHPST/\\]/.test(c)) link = cells.length > 0;
    else if (c === '-') link = link && seg[i - 1] !== '-';
  }
  return { cells, muted };
}

const BEAT: Record<string, number> = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 0.125 };
/** Figuras escritas sobre la tablatura: letras (W H Q E S) o la cuenta (1 e & a 2…). */
function readRhythm(l: string): { x: number; v: number }[] | null {
  const letters = [...l.matchAll(/([WHQESTwhqest])(\.?)(?=[\s|.]|$)/g)];
  if (letters.length >= 2 && /^[\sWHQESTwhqest.|:]+$/.test(l) && /[WHQwhq]/.test(l)) return letters.map((m) => ({ x: m.index, v: BEAT[m[1].toLowerCase()] * (m[2] ? 1.5 : 1) }));
  return null;
}
function readCount(l: string): { x: number; v: number }[] | null {
  if (!/^[\s\d&+yea|.]+$/i.test(l) || !/\b1\b/.test(l) || !/\b2\b/.test(l)) return null;
  const out: { x: number; v: number }[] = [];
  let beat = 0;
  for (const m of l.matchAll(/\d+|[&+yea]/gi)) { const t = m[0].toLowerCase(); if (/\d/.test(t)) { beat = Number(t); if (beat > 12) return null; out.push({ x: m.index, v: beat - 1 }); } else out.push({ x: m.index, v: beat - 1 + (t === 'e' ? 0.25 : t === 'a' ? 0.75 : 0.5) }); }
  return out;
}

/** Encuentra las tablaturas de un texto. Devuelve una por cada cantidad de cuerdas, primero la más larga. */
export function readTabs(text: string, prefer?: Instrument): Tab[] {
  if (text.length > 400000) throw new Error(tr('El texto es demasiado largo para ser una tablatura.'));
  const lines = text.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').split('\n'), found = new Map<number, { names: string[]; bars: TabBar[]; muted: number; timed: number }>();
  for (let i = 0; i < lines.length;) {
    const rows: Raw[] = [];
    let k = i;
    for (; k < lines.length && rows.length < 8; k++) { const r = readLine(lines[k]); if (!r) break; rows.push(r); }
    if (rows.length < 4) { i = Math.max(k, i + 1); continue; }
    const above = i > 0 ? lines[i - 1] : '', below = lines[k] ?? '';
    i = k;
    const e = found.get(rows.length) ?? { names: rows.map((r) => r.name), bars: [], muted: 0, timed: 0 };
    if (!e.names.every(Boolean)) e.names = rows.map((r) => r.name);
    found.set(rows.length, e);
    const letters = readRhythm(above) ?? readRhythm(below), count = readCount(above) ?? readCount(below);
    // cada cuerda se corta por sus propias barras: así no importa que alguna haya quedado corrida
    const cut = rows.map((r) => { const out: { s: string; x: number }[] = []; let x = r.x; for (const s of r.body.split('|')) { out.push({ s, x }); x += s.length + 1; } return out; });
    const same = cut.every((c) => c.length === cut[0].length), segs = same ? cut : splitByColumn(rows);
    for (let b = 0; b < segs[0].length; b++) {
      const raw = segs.map((s) => s[b] ?? { s: '', x: 0 });
      const dots = (f: (s: string) => boolean) => raw.some((r) => f(r.s));
      const open = dots((s) => /^[:*]/.test(s) || /^[oO]-/.test(s)), close = dots((s) => /[:*]$/.test(s) || /-[oO]$/.test(s));
      const width = Math.max(...raw.map((r) => r.s.length));
      if (!raw.some((r) => /-/.test(r.s))) { if (open && e.bars.length) e.bars[e.bars.length - 1].close = 2; continue; }
      const cells: Cell[] = [];
      raw.forEach((r, line) => { const q = readString(r.s, line); cells.push(...q.cells); e.muted += q.muted; });
      const at = new Map<number, Cell[]>();
      for (const c of cells) at.set(c.col, [...(at.get(c.col) ?? []), c]);
      // un «10» junto a un «9» alineado a la derecha es el mismo acorde
      for (const [col, a] of [...at].sort((x, y) => x[0] - y[0])) { const n = at.get(col + 1); if (n && a.every((c) => c.wide) && !n.some((c) => a.some((d) => d.note.line === c.note.line))) { a.push(...n); at.delete(col + 1); } }
      const events = [...at].sort((x, y) => x[0] - y[0]).map(([col, c]) => ({ col, notes: c.map((x) => x.note).sort((x, y) => y.line - x.line) }));
      const bar: TabBar = { width, events, ...(open ? { open } : {}), ...(close ? { close: 2 } : {}) }, x0 = raw[0].x;
      const near = (l: { x: number; v: number }[]) => events.map((v) => l.reduce<{ d: number; v: number } | null>((a, q) => { const d = Math.abs(q.x - x0 - v.col); return d <= 1 && (!a || d < a.d) ? { d, v: q.v } : a; }, null)?.v);
      if (letters && events.length) { const v = near(letters); if (v.every((q) => q !== undefined)) { let t = 0; bar.beat = v.map((q) => { const r = t; t += q!; return r; }); bar.beat.push(t); } }
      if (!bar.beat && count && events.length) { const v = near(count); if (v.every((q) => q !== undefined) && v.every((q, j) => !j || q! > v[j - 1]!)) bar.beat = v as number[]; }
      if (bar.beat) e.timed++;
      e.bars.push(bar);
    }
  }
  const time = /(?:^|[\s:(])((?:2|3|4|5|6|7|9|12)\/(?:2|4|8))(?=$|[\s,.)])/m.exec(text.split('\n').filter((l) => !readLine(l)).join('\n'))?.[1].split('/').map(Number) ?? [4, 4];
  const bpm = Number(/(?:tempo|bpm|velocidad|♩)\s*[:=]?\s*(\d{2,3})\b/i.exec(text)?.[1] ?? /\b(\d{2,3})\s*bpm/i.exec(text)?.[1] ?? 0), capo = Number(/(?:capo|cejilla|cejuela|transporte)[^\d\n]{0,16}?(\d{1,2})/i.exec(text)?.[1] ?? 0);
  return [...found.values()].filter((e) => e.bars.some((b) => b.events.length)).sort((a, b) => count(b.bars) - count(a.bars)).map((e) => ({
    tuning: tuningOf(e.names, text, prefer), capo: capo <= 12 ? capo : 0, bars: trim(e.bars), rhythm: e.timed > 0 && e.timed >= e.bars.filter((b) => b.events.length).length * 0.6, muted: e.muted,
    beats: time[0], beatType: time[1], tempo: bpm >= 30 && bpm <= 260 ? bpm : 90, title: titleOf(lines),
  }));
}
const count = (b: TabBar[]) => b.reduce((a, x) => a + x.events.length, 0);
/** Quita los compases vacíos del principio y del final. */
const trim = (b: TabBar[]) => { let i = 0, j = b.length; while (i < j && !b[i].events.length) i++; while (j > i && !b[j - 1].events.length) j--; return b.slice(i, j); };
function splitByColumn(rows: Raw[]) {
  const x0 = Math.min(...rows.map((r) => r.x)), w = Math.max(...rows.map((r) => r.x - x0 + r.body.length)), pad = rows.map((r) => (' '.repeat(r.x - x0) + r.body).padEnd(w)), at: number[] = [-1];
  for (let c = 0; c < w; c++) if (pad.filter((p) => p[c] === '|').length >= rows.length - 1) at.push(c);
  at.push(w);
  return pad.map((p) => at.slice(1).map((c, i) => ({ s: p.slice(at[i] + 1, c).trim(), x: x0 + at[i] + 1 })));
}
function titleOf(lines: string[]): string {
  for (const l of lines.slice(0, 25)) {
    const t = l.trim(), named = /^(?:title|song|t[ií]tulo|canci[oó]n)\s*[:=]\s*(.+)/i.exec(t);
    if (named) return named[1].slice(0, 90);
    if (readLine(l)) break;
  }
  const f = lines.map((l) => l.trim()).find((l) => l) ?? '';
  return f.length > 2 && f.length < 70 && !readLine(f) && !/^[[({*#=-]|https?:|tun|afin|capo|cejilla/i.test(f) ? f.replace(/\s+(?:tab|tabs|tablatura|chords|acordes)\b.*$/i, '') : '';
}

/** Momento de cada evento, en divisiones desde el comienzo del compás. Sin ritmo escrito se deduce de los espacios. */
export function timesOf(b: TabBar, full: number): number[] {
  const n = b.events.length, beat = DIV;
  if (!n) return [];
  if (b.beat) { const t = b.beat.slice(0, n).map((x) => Math.round(x * beat)), end = (b.beat[n] ?? 0) * beat; if (t[n - 1] < full && end <= full + 1) return t; }
  const lead = b.events[0].col, x = b.events.map((e) => e.col - lead), W = Math.max(x[n - 1] + 1, b.width - lead), q = full / beat;
  let best: number[] | null = null, low = Infinity;
  // se prueban semicorcheas, tresillos y fusas, con uno o dos guiones de más o de menos al final
  for (const [per, cost] of [[2, 0], [4, 0.02], [3, 0.12], [8, 0.3]]) for (const d of [0, 1, -1, 2, -2, 3]) {
    const G = q * per, T = W + d;
    if (T <= x[n - 1]) continue;
    const at = x.map((v) => Math.round((v * G) / T));
    if (at[n - 1] >= G || at.some((v, i) => i && v <= at[i - 1])) continue;
    const err = x.reduce((a, v, i) => a + Math.abs((v * G) / T - at[i]), 0) / n + cost + Math.abs(d) * 0.05;
    if (err < low - 1e-9) { low = err; best = at.map((v) => Math.round((v * beat) / per)); }
  }
  // más notas de las que caben: se reparten por igual
  return best ?? x.map((_, i) => Math.floor((i * full) / n));
}

const FIG: [number, string, number, boolean][] = [[96, 'whole', 0, false], [72, 'half', 1, false], [48, 'half', 0, false], [36, 'quarter', 1, false], [24, 'quarter', 0, false], [18, 'eighth', 1, false], [16, 'quarter', 0, true], [12, 'eighth', 0, false], [9, '16th', 1, false], [8, 'eighth', 0, true], [6, '16th', 0, false], [4, '16th', 0, true], [3, '32nd', 0, false], [2, '32nd', 0, true], [1, '64th', 0, false]];
/** Parte una duración en figuras escribibles, sin cruzar tiempos con figuras cortas. */
export function figures(from: number, len: number): { dur: number; type: string; dots: number; triplet: boolean }[] {
  const out: { dur: number; type: string; dots: number; triplet: boolean }[] = [];
  let t = from, left = len;
  while (left > 0) {
    const r = t % DIV, whole = !r && left >= DIV, room = whole ? left : Math.min(left, DIV - r);
    // dentro de un tiempo, lo que no es múltiplo de fusa va en tresillo
    const odd = whole ? false : r % 3 !== 0 || room % 3 !== 0, f = FIG.find(([d, , , tri]) => d <= room && tri === odd && !(whole && d % DIV && (left - d) % 3)) ?? FIG[FIG.length - 1];
    out.push({ dur: f[0], type: f[1], dots: f[2], triplet: f[3] }); t += f[0]; left -= f[0];
  }
  return out;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
export interface Hit { /** divisiones desde el comienzo del compás */ at: number; /** duración; si falta, hasta la siguiente */ dur?: number; /** acorde cifrado sobre la nota */ chord?: string; notes: { midi: number; /** ortografía, si el original la trae */ sp?: Spelled; string?: number; fret?: number; tied?: boolean; /** sigue sonando desde el compás o la figura anterior */ hold?: boolean }[] }
export interface HitBar { hits: Hit[]; beats: number; beatType: number; /** duración real si no llena el compás, como una anacrusa */ len?: number; /** casilla de repetición: «1», «2»… */ ending?: string; fifths?: number; open?: boolean; close?: number; tempo?: number }
/** Escribe la partitura. `strings` son las cuerdas al aire de aguda a grave, como se dibujan, sin contar la cejilla. */
export function writeXml(bars: HitBar[], o: { title: string; composer?: string; tempo: number; fifths?: number; strings: number[]; capo?: number; octaveDown?: boolean; clef?: 'G' | 'F' | 'C'; mode?: string }): string {
  let out = '', id = 1, slur = 0;
  const all = bars.flatMap((b) => b.hits.flatMap((h) => h.notes.map((n) => n.midi))), up = o.octaveDown ? 12 : 0, mean = all.reduce((a, m) => a + m, 0) / Math.max(1, all.length) + up;
  const clef = o.clef ?? (mean < 53 ? 'F' : 'G');
  let fifths = o.fifths ?? guessKey(all), prev = '';
  const pickup = bars.length > 1 && !!bars[0].len && bars[0].len < (bars[0].beats * 4 * DIV) / bars[0].beatType;
  bars.forEach((b, i) => {
    const full = b.len ?? (b.beats * 4 * DIV) / b.beatType, time = `${b.beats}/${b.beatType}`, key = b.fifths ?? fifths;
    let x = '';
    if (!i || time !== prev || key !== fifths) {
      x += `<attributes>${i ? '' : `<divisions>${DIV}</divisions>`}<key><fifths>${key}</fifths>${o.mode ? `<mode>${o.mode}</mode>` : ''}</key><time><beats>${b.beats}</beats><beat-type>${b.beatType}</beat-type></time>`;
      if (!i) x += `<clef><sign>${clef}</sign><line>${{ G: 2, F: 4, C: 3 }[clef]}</line>${o.octaveDown ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>${o.strings.length ? `<staff-details>${[...o.strings].reverse().map((m, k) => { const s = spell(m); return `<staff-tuning line="${k + 1}"><tuning-step>${LETTERS[s.step]}</tuning-step>${s.alter ? `<tuning-alter>${s.alter}</tuning-alter>` : ''}<tuning-octave>${s.octave}</tuning-octave></staff-tuning>`; }).join('')}${o.capo ? `<capo>${o.capo}</capo>` : ''}</staff-details>` : ''}`;
      x += '</attributes>';
    }
    prev = time; fifths = key;
    if (!i || b.tempo) x += `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${b.tempo ?? o.tempo}</per-minute></metronome></direction-type><sound tempo="${b.tempo ?? o.tempo}"/></direction>`;
    const enters = b.ending && b.ending !== bars[i - 1]?.ending, leaves = b.ending && b.ending !== bars[i + 1]?.ending;
    if (b.open || enters) x += `<barline location="left">${b.open ? '<bar-style>heavy-light</bar-style>' : ''}${enters ? `<ending number="${b.ending}" type="start"/>` : ''}${b.open ? '<repeat direction="forward"/>' : ''}</barline>`;
    const rest = (at: number, len: number) => { for (const f of figures(at, len)) x += `<note><rest/><duration>${f.dur}</duration><voice>1</voice><type>${f.type}</type>${'<dot/>'.repeat(f.dots)}${mods(f.triplet)}</note>`; };
    let t = 0;
    b.hits.forEach((h, k) => {
      const next = b.hits[k + 1]?.at ?? full, len = Math.max(1, Math.min(h.dur ?? next - h.at, next - h.at, full - h.at));
      if (h.at > t) rest(t, h.at - t);
      if (h.chord) try { x += harmonyXml(h.chord); } catch { /* un cifrado que no se entiende se omite */ }
      const figs = figures(h.at, len), last = figs.length - 1, goes = b.hits[k + 1]?.notes ?? bars[i + 1]?.hits[0]?.notes ?? [];
      figs.forEach((f, j) => {
        (h.notes.length ? h.notes : [null]).forEach((n, m) => {
          if (!n) { x += `<note><rest/><duration>${f.dur}</duration><voice>1</voice><type>${f.type}</type>${'<dot/>'.repeat(f.dots)}${mods(f.triplet)}</note>`; return; }
          const s = n.sp ?? spell(n.midi, key), back = j > 0 || !!n.hold, on = j < last || goes.some((g) => g.hold && g.midi === n.midi);
          // ligado de mano izquierda: une la nota anterior de la misma cuerda con esta
          const starts = j === last && goes.some((g) => g.tied && g.string === n.string) && !m, ends = j === 0 && n.tied && slur > 0;
          let extra = `${back ? '<tied type="stop"/>' : ''}${on ? '<tied type="start"/>' : ''}`;
          if (ends) { extra += '<slur type="stop" number="1"/>'; slur = 0; }
          if (starts && !slur) { extra += '<slur type="start" number="1"/>'; slur = 1; }
          if (n.string !== undefined) extra += `<technical><string>${n.string}</string><fret>${n.fret}</fret></technical>`;
          x += `<note id="n${id++}">${m ? '<chord/>' : ''}<pitch><step>${LETTERS[s.step]}</step>${s.alter ? `<alter>${s.alter}</alter>` : ''}<octave>${s.octave}</octave></pitch><duration>${f.dur}</duration>${back ? '<tie type="stop"/>' : ''}${on ? '<tie type="start"/>' : ''}<voice>1</voice><type>${f.type}</type>${'<dot/>'.repeat(f.dots)}${mods(f.triplet)}${extra ? `<notations>${extra}</notations>` : ''}</note>`;
        });
      });
      t = h.at + len;
    });
    if (t < full) rest(t, full - t);
    if (b.close || leaves || i === bars.length - 1) x += `<barline location="right">${b.close || i === bars.length - 1 ? '<bar-style>light-heavy</bar-style>' : ''}${leaves ? `<ending number="${b.ending}" type="${b.close ? 'stop' : 'discontinue'}"/>` : ''}${b.close ? '<repeat direction="backward"/>' : ''}</barline>`;
    out += `<measure number="${pickup ? i : i + 1}"${pickup && !i ? ' implicit="yes"' : ''}>${x}</measure>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${esc(o.title)}</work-title></work><identification>${o.composer ? `<creator type="composer">${esc(o.composer)}</creator>` : ''}</identification><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${out}</part></score-partwise>`;
}
const mods = (t: boolean) => (t ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>' : '');

/** Armadura que deja menos alteraciones sueltas; ante la duda, la más sencilla. */
export function guessKey(midis: number[]): number {
  const n = Array<number>(12).fill(0);
  for (const m of midis) n[mod(m, 12)]++;
  let best = 0, low = Infinity;
  for (const f of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const t = mod(f * 7, 12), scale = [0, 2, 4, 5, 7, 9, 11].map((x) => mod(x + t, 12)), out = n.reduce((a, c, p) => a + (scale.includes(p) ? 0 : c), 0) + Math.abs(f) * midis.length * 0.004; if (out < low) { low = out; best = f; } }
  return best;
}

export function tabToXml(t: Tab, o: { title?: string; composer?: string; beats?: number; beatType?: number; tempo?: number } = {}): string {
  const beats = o.beats ?? t.beats, beatType = o.beatType ?? t.beatType, full = (beats * 4 * DIV) / beatType, open = t.tuning.map((m) => m + t.capo), low = open.length > 5 || (open.length < 5 && open[0] < 55);
  const bars: HitBar[] = t.bars.map((b) => { const at = timesOf(b, full); return { beats, beatType, open: b.open, close: b.close, hits: b.events.map((e, i) => ({ at: at[i], notes: e.notes.map((n) => ({ midi: open[n.line] + n.fret, string: n.line + 1, fret: n.fret, tied: n.tied })) })) }; });
  // el bajo y la guitarra se leen una octava más arriba de lo que suenan
  return writeXml(bars, { title: o.title || t.title || tr('Tablatura'), composer: o.composer, tempo: o.tempo ?? t.tempo, strings: t.tuning, capo: t.capo, octaveDown: low, clef: open[open.length - 1] <= 33 && open.length <= 5 ? 'F' : 'G' });
}

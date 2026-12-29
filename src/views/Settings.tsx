import { useEffect, useState } from 'preact/hooks';
import { Field, Head, Icon, Seg, Switch, toast } from '../components/ui';
import { INSTRUMENTS } from '../core/instruments';
import { measureLatency } from '../core/latency';
import { listen } from '../core/mic';
import { openLink, pickFile, saveFile } from '../core/platform';
import { library, progress, refreshLibrary, savePiece, set, settings, today, type Piece, type Progress, type Settings } from '../core/store';

export const VERSION = '1.1.0';
const REPO = 'Cifras-Analisis/Cuerdas-Novatas';
const CREDITS: [string, string, string][] = [
  ['homr', 'Uses homr, licensed under AGPL-3.0. Lectura de partituras desde fotos.', 'https://github.com/liebharc/homr'],
  ['Modelos de homr', 'homr model weights by the homr contributors, licensed under CC BY-SA 4.0.', 'https://github.com/liebharc/homr'],
  ['homr-rs', 'Versión en Rust de homr, AGPL-3.0, con cambios propios.', 'https://github.com/pzfreo/homr-rs'],
  ['Verovio', 'Dibuja las partituras. LGPL-3.0.', 'https://www.verovio.org'],
  ['PDF.js', 'Abre los PDF. Mozilla, Apache-2.0.', 'https://github.com/mozilla/pdf.js'],
  ['MuseTrainer Library', 'Transcripciones de piano clásico de dominio público.', 'https://github.com/musetrainer/library'],
  ['OpenEWLD', 'Melodías con acordes de dominio público, recopiladas por Federico Simonetta. MIT.', 'https://github.com/00sapo/OpenEWLD'],
  ['FluidR3 GM', 'Sonidos de los instrumentos, de Frank Wen. CC BY 3.0.', 'https://github.com/gleitz/midi-js-soundfonts'],
  ['Bodoni Moda y Albert Sans', 'Tipografías, SIL Open Font License.', 'https://fontsource.org'],
];

export function SettingsView() {
  const s = settings.value;
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]), [busy, setBusy] = useState(false), [level, setLevel] = useState<number | null>(null);
  const [ver, setVer] = useState('');
  const devices = () => navigator.mediaDevices?.enumerateDevices().then((d) => setMics(d.filter((x) => x.kind === 'audioinput' && x.label))).catch(() => {});
  useEffect(() => { void devices(); }, []);
  const [testing, setTesting] = useState(false);
  useEffect(() => {
    if (!testing) { setLevel(null); return; }
    let off: (() => void) | undefined, dead = false, v = 0;
    listen((f) => { v = Math.max(f.rms, v * 0.9); setLevel(v); }, [60, 3000]).then((o) => { if (dead) o(); else { off = o; void devices(); } }).catch((e: Error) => { toast(e.message); setTesting(false); });
    return () => { dead = true; off?.(); };
  }, [testing, s.micId]);
  async function calibrate() { setBusy(true); setTesting(false); try { const ms = await measureLatency(); set({ latency: ms }); toast(`Listo: ${ms} milisegundos de retardo.`); } catch (e) { toast((e as Error).message); } finally { setBusy(false); } }
  async function backup() {
    await refreshLibrary();
    const pieces = library.value.map(({ photo: _, photos: _f, ...p }) => p);
    await saveFile(`cuerdas-novatas-${today()}.json`, new Blob([JSON.stringify({ app: 'cuerdas-novatas', settings: s, progress: progress.value, pieces })], { type: 'application/json' }));
    toast('Copia guardada. Las fotos y grabaciones no se incluyen.');
  }
  async function restore() {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    try {
      const d = JSON.parse(await f.text()) as { app: string; settings: Settings; progress: Progress; pieces: Piece[] };
      if (d.app !== 'cuerdas-novatas') throw new Error();
      const p = progress.value;
      set({ ...d.settings, micId: s.micId, latency: s.latency });
      progress.value = { days: { ...p.days, ...d.progress.days }, takes: [...d.progress.takes, ...p.takes].filter((t, i, a) => a.findIndex((x) => x.at === t.at) === i).sort((a, b) => b.at - a.at), lessons: { ...p.lessons, ...d.progress.lessons }, ear: { ...p.ear, ...d.progress.ear } };
      const have = new Set(library.value.map((x) => x.id));
      for (const x of d.pieces) if (!have.has(x.id)) await savePiece(x);
      toast('Copia recuperada.');
    } catch { toast('Ese archivo no es una copia de Cuerdas Novatas.'); }
  }
  async function check() {
    setVer('Buscando…');
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
      if (!r.ok) throw new Error();
      const tag = String((await r.json() as { tag_name: string }).tag_name).replace(/^v/, '');
      setVer(tag === VERSION ? 'Tienes la última versión.' : `Hay una versión nueva: ${tag}.`);
    } catch { setVer('No pude consultar. Revisa tu conexión.'); }
  }
  const section = (t: string, body: preact.ComponentChildren) => <section class="card stack"><h2>{t}</h2>{body}</section>;
  return <div class="view" style="max-width:860px">
    <Head title="Ajustes" />
    <div class="stack">
      {section('Instrumento y notas', <>
        <Field label="Instrumento"><select value={s.instrument} onChange={(e) => set({ instrument: e.currentTarget.value })}>{INSTRUMENTS.map((i) => <option value={i.id}>{i.name}</option>)}</select></Field>
        <Field label="Nombre de las notas"><Seg label="Nombre de las notas" value={s.names} options={[['letras', 'C D E'], ['solfeo', 'Do Re Mi']]} onChange={(names) => set({ names })} /></Field>
        <Field label="Sostenidos y bemoles junto al nombre" hint="«Solo fuera de la tonalidad» oculta los que ya marca la armadura."><Seg label="Alteraciones" value={s.acc} options={[['siempre', 'Siempre'], ['fuera', 'Solo fuera de la tonalidad'], ['nunca', 'No marcar']]} onChange={(acc) => set({ acc })} /></Field>
        <Field label="Al nombrar teclas negras" hint="Afecta al afinador, los diagramas y el oído. La partitura siempre respeta lo escrito."><Seg label="Ortografía" value={s.spelling} options={[['tonalidad', 'Según la tonalidad'], ['sostenidos', 'Sostenidos ♯'], ['bemoles', 'Bemoles ♭']]} onChange={(spelling) => set({ spelling })} /></Field>
      </>)}
      {section('Partitura y diapasón', <>
        <Field label="Dentro del punto del diapasón"><Seg label="Dentro del punto" value={s.dot} options={[['dedo', 'Dedo'], ['nota', 'Nombre de la nota']]} onChange={(dot) => set({ dot })} /></Field>
      <Field label="Número bajo las notas de la partitura"><Seg label="Número bajo las notas" value={s.under} options={[['dedo', 'Dedo'], ['traste', 'Traste']]} onChange={(under) => set({ under })} /></Field>
        <Switch on={s.labels} onChange={(labels) => set({ labels })}>Mostrar el nombre de las notas</Switch>
        <Switch on={s.tapes} onChange={(tapes) => set({ tapes })}>Mostrar cintas guía en instrumentos de arco</Switch>
        <Switch on={s.leftHanded} onChange={(leftHanded) => set({ leftHanded })}>Instrumento para zurdos</Switch>
        <Field label="Aspecto"><Seg label="Aspecto" value={s.theme} options={[['auto', 'Como el sistema'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]} onChange={(theme) => set({ theme })} /></Field>
      </>)}
      {section('Micrófono y afinación', <>
        {mics.length > 1 && <Field label="Micrófono"><select value={s.micId} onChange={(e) => set({ micId: e.currentTarget.value })}><option value="">El del sistema</option>{mics.map((m) => <option value={m.deviceId}>{m.label}</option>)}</select></Field>}
        <div class="stack"><div class="row"><button class="btn" onClick={() => setTesting(!testing)}><Icon n={testing ? 'stop' : 'mic'} />{testing ? 'Dejar de probar' : 'Probar el micrófono'}</button>{level !== null && <span class={`sm ${level > s.gate ? 'ok' : 'dim'}`}>{level > s.gate ? 'Te oigo bien' : 'Silencio o muy bajo'}</span>}</div>{level !== null && <div class="bar"><i style={`width:${Math.min(100, Math.sqrt(level / 0.3) * 100)}%;background:${level > s.gate ? 'var(--ok)' : 'var(--miss)'}`} /></div>}</div>
        <Field label="Sensibilidad" hint="Súbela si no te oye. Bájala si reacciona al ruido del cuarto."><input type="range" min="0" max="100" value={100 - ((Math.log10(s.gate) + 3) / 1.6) * 100} onInput={(e) => set({ gate: 10 ** (((100 - Number(e.currentTarget.value)) / 100) * 1.6 - 3) })} /></Field>
        <Field label={`Margen para contar como afinado: ${s.tolerance} cents`} hint="100 cents son un semitono. Empieza con 20 y baja a 10 cuando te sientas seguro."><input type="range" min="5" max="40" value={s.tolerance} onInput={(e) => set({ tolerance: Number(e.currentTarget.value) })} /></Field>
        <Field label={`La de referencia: ${s.a4} Hz`}><input type="range" min="415" max="466" value={s.a4} onInput={(e) => set({ a4: Number(e.currentTarget.value) })} /></Field>
        <Switch on={!s.echo} onChange={(v) => set({ echo: !v })}>Toco con audífonos <span class="sm dim">(sin ellos, la app intenta borrar su propio sonido del micrófono)</span></Switch>
        <div class="stack"><div class="row"><div class="grow"><b class="sm">Retardo del sonido: {s.latency} ms</b><p class="sm dim">Alinea lo que tocas con la partitura. Mídelo sin audífonos, con volumen medio y en silencio. Suenan seis pitidos.</p></div><button class="btn" disabled={busy} onClick={calibrate}>{busy ? 'Midiendo…' : 'Medir'}</button></div><input type="range" min="0" max="400" step="5" aria-label="Retardo en milisegundos" value={s.latency} onInput={(e) => set({ latency: Number(e.currentTarget.value) })} /></div>
      </>)}
      {section('Práctica', <>
        <Field label={`Meta diaria: ${s.goal} minutos`}><input type="range" min="5" max="90" step="5" value={s.goal} onInput={(e) => set({ goal: Number(e.currentTarget.value) })} /></Field>
        <Field label="Sonido del metrónomo"><Seg label="Metrónomo" value={s.click} options={[['madera', 'Madera'], ['clic', 'Clic'], ['campana', 'Campana']]} onChange={(click) => set({ click })} /></Field>
      </>)}
      {section('Tus datos', <><p class="dim">Todo está en este equipo. Guarda una copia para pasarlo a otro.</p><div class="row"><button class="btn" onClick={backup}><Icon n="bajar" />Guardar una copia</button><button class="btn" onClick={restore}><Icon n="abrir" />Recuperar una copia</button></div></>)}
      {section('Acerca de', <>
        <p>Cuerdas Novatas {VERSION}. Software libre con licencia AGPL-3.0.</p>
        <div class="row"><button class="btn" onClick={() => openLink(`https://github.com/${REPO}`)}><Icon n="web" />Código fuente</button><button class="btn" onClick={check}>Buscar actualizaciones</button>{ver.startsWith('Hay') && <button class="btn main" onClick={() => openLink(`https://github.com/${REPO}/releases/latest`)}>Descargar</button>}</div>{ver && <p class="dim" role="status">{ver}</p>}
        <h3>Hecho con</h3><div class="stack">{CREDITS.map(([n, t, u]) => <div><button class="btn small ghost" style="padding:0;min-height:0;color:var(--primary)" onClick={() => openLink(u)}>{n}</button><p class="sm dim">{t}</p></div>)}</div>
      </>)}
    </div>
  </div>;
}

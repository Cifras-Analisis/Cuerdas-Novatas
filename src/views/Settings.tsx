import { useEffect, useState } from 'preact/hooks';
import { MicCheck } from '../components/MicCheck';
import { Field, Head, Icon, Seg, Switch, toast } from '../components/ui';
import { measureLatency } from '../core/latency';
import { openLink, pickFile, saveFile } from '../core/platform';
import { backup, restore, set, settings, today, userName } from '../core/store';
import { tr } from '../i18n';
import { Languages } from '../components/Flags';
import { cleanTime } from '../core/remind';
import { planText } from './Plan';

export const VERSION = '1.3.1';
const REPO = 'Cifras-Analisis/Cuerdas-Novatas';
const CREDITS: [string, string, string][] = [
  ['homr', tr('Uses homr, licensed under AGPL-3.0. Lectura de partituras desde fotos.'), 'https://github.com/liebharc/homr'],
  [tr('Modelos de homr'), tr('homr model weights by the homr contributors, licensed under CC BY-SA 4.0.'), 'https://github.com/liebharc/homr'],
  ['homr-rs', tr('Versión en Rust de homr, AGPL-3.0, con cambios propios.'), 'https://github.com/pzfreo/homr-rs'],
  ['Verovio', tr('Dibuja las partituras. LGPL-3.0.'), 'https://www.verovio.org'],
  ['Tesseract', tr('Lee el título de las hojas. Apache-2.0, con tesseract.js.'), 'https://github.com/naptha/tesseract.js'],
  ['PDF.js', tr('Abre los PDF. Mozilla, Apache-2.0.'), 'https://github.com/mozilla/pdf.js'],
  ['alphaTab', tr('Abre los archivos de Guitar Pro. MPL-2.0.'), 'https://github.com/CoderLine/alphaTab'],
  [tr('Keyframe y PDMX'), tr('Biblioteca en línea de piano, con piezas de dominio público de MuseScore. CC BY 4.0.'), 'https://github.com/NobiDevs/keyframe-library'],
  [tr('Segno y OpenScore'), tr('Catálogo en línea de cuartetos de cuerda y trompeta. CC0.'), 'https://library.segno.band/'],
  ['The Session', tr('Melodías tradicionales en línea, escritas por su comunidad.'), 'https://thesession.org/'],
  ['MuseTrainer Library', tr('Transcripciones de piano clásico de dominio público.'), 'https://github.com/musetrainer/library'],
  ['OpenEWLD', tr('Melodías con acordes de dominio público, recopiladas por Federico Simonetta. MIT.'), 'https://github.com/00sapo/OpenEWLD'],
  ['FluidR3 GM', tr('Sonidos de los instrumentos, de Frank Wen. CC BY 3.0.'), 'https://github.com/gleitz/midi-js-soundfonts'],
  [tr('Bodoni Moda y Albert Sans'), tr('Tipografías, SIL Open Font License.'), 'https://fontsource.org'],
];

export function SettingsView() {
  const s = settings.value;
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]), [busy, setBusy] = useState(false);
  const [ver, setVer] = useState(''), [newer, setNewer] = useState(false);
  const devices = () => navigator.mediaDevices?.enumerateDevices().then((d) => setMics(d.filter((x) => x.kind === 'audioinput' && x.label))).catch(() => {});
  useEffect(() => { void devices(); navigator.mediaDevices?.addEventListener('devicechange', devices); return () => navigator.mediaDevices?.removeEventListener('devicechange', devices); }, []);
  async function calibrate() { setBusy(true); try { const ms = await measureLatency(); set({ latency: ms }); toast(tr`Listo: ${ms} milisegundos de retardo.`); } catch (e) { toast((e as Error).message); } finally { setBusy(false); } }
  async function save() {
    await saveFile(`cuerdas-novatas-${userName().toLowerCase().replace(/[^\p{L}\d]+/gu, '-')}-${today()}.json`, new Blob([await backup()], { type: 'application/json' }));
    toast(tr('Copia guardada. Las fotos y grabaciones no se incluyen.'));
  }
  async function load() {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    try { await restore(await f.text()); toast(tr('Copia recuperada.')); } catch (e) { toast((e as Error).message); }
  }
  async function check() {
    setVer(tr('Buscando…'));
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`);
      if (!r.ok) throw new Error();
      const tag = String((await r.json() as { tag_name: string }).tag_name).replace(/^v/, '');
      setNewer(tag !== VERSION);
      setVer(tag === VERSION ? tr('Tienes la última versión.') : tr`Hay una versión nueva: ${tag}.`);
    } catch { setVer(tr('No pude consultar. Revisa tu conexión.')); }
  }
  const section = (t: string, body: preact.ComponentChildren) => <section class="card stack"><h2>{t}</h2>{body}</section>;
  return <div class="view" style="max-width:860px">
    <Head title={tr('Ajustes')} />
    <div class="stack">
      {section(tr('Idioma'), <Languages />)}
      {section(tr('Notas'), <>
        <Field label={tr('Nombre de las notas')}><Seg label={tr('Nombre de las notas')} value={s.names} options={[['letras', 'C D E'], ['solfeo', tr('Do Re Mi')]]} onChange={(names) => set({ names })} /></Field>
        <Field label={tr('Sostenidos y bemoles junto al nombre')} hint={tr('«Solo fuera de la tonalidad» oculta los que ya marca la armadura.')}><Seg label={tr('Alteraciones')} value={s.acc} options={[['siempre', tr('Siempre')], ['fuera', tr('Solo fuera de la tonalidad')], ['nunca', tr('No marcar')]]} onChange={(acc) => set({ acc })} /></Field>
        <Field label={tr('Al nombrar teclas negras')} hint={tr('Afecta al afinador, los diagramas y el oído. La partitura siempre respeta lo escrito.')}><Seg label={tr('Ortografía')} value={s.spelling} options={[['tonalidad', tr('Según la tonalidad')], ['sostenidos', tr('Sostenidos ♯')], ['bemoles', tr('Bemoles ♭')]]} onChange={(spelling) => set({ spelling })} /></Field>
      </>)}
      {section(tr('Partitura y diapasón'), <>
        <Field label={tr('Dentro del punto del diapasón')}><Seg label={tr('Dentro del punto')} value={s.dot} options={[['dedo', tr('Dedo')], ['nota', tr('Nombre de la nota')]]} onChange={(dot) => set({ dot })} /></Field>
      <Field label={tr('Número bajo las notas de la partitura')}><Seg label={tr('Número bajo las notas')} value={s.under} options={[['dedo', tr('Dedo')], ['traste', tr('Traste')]]} onChange={(under) => set({ under })} /></Field>
        <Switch on={s.labels} onChange={(labels) => set({ labels })}>{tr('Mostrar el nombre de las notas')}</Switch>
        <Switch on={s.tapes} onChange={(tapes) => set({ tapes })}>{tr('Mostrar cintas guía en instrumentos de arco')}</Switch>
        <Switch on={s.leftHanded} onChange={(leftHanded) => set({ leftHanded })}>{tr('Instrumento para zurdos')}</Switch>
        <Field label={tr('Aspecto')}><Seg label={tr('Aspecto')} value={s.theme} options={[['oscuro', tr('Negro y oro')], ['claro', tr('Claro')], ['auto', tr('Como el sistema')]]} onChange={(theme) => set({ theme })} /></Field>
      </>)}
      {section(tr('Micrófono y afinación'), <>
        {mics.length > 1 && <Field label={tr('Micrófono')}><select value={s.micId} onChange={(e) => set({ micId: e.currentTarget.value })}><option value="">{tr('El del sistema')}</option>{mics.map((m) => <option value={m.deviceId}>{m.label}</option>)}</select></Field>}
        <MicCheck />
        <Field label={tr('Sensibilidad')} hint={tr('Súbela si no te oye. Bájala si reacciona al ruido del cuarto.')}><input type="range" min="0" max="100" value={100 - ((Math.log10(s.gate) + 3) / 1.6) * 100} onInput={(e) => set({ gate: 10 ** (((100 - Number(e.currentTarget.value)) / 100) * 1.6 - 3) })} /></Field>
        <Field label={tr`Margen para contar como afinado: ${s.tolerance} cents`} hint={tr('100 cents son un semitono. Empieza con 20 y baja a 10 cuando sientas confianza.')}><input type="range" min="5" max="40" value={s.tolerance} onInput={(e) => set({ tolerance: Number(e.currentTarget.value) })} /></Field>
        <Field label={tr`La de referencia: ${s.a4} Hz`}><input type="range" min="415" max="466" value={s.a4} onInput={(e) => set({ a4: Number(e.currentTarget.value) })} /></Field>
        <Switch on={s.ignore} onChange={(ignore) => set({ ignore })}>{tr('Ignorar el sonido de la app ')}<span class="sm dim">{tr('(quita del micrófono la melodía y el metrónomo que salen por el altavoz)')}</span></Switch>
        <div class="stack"><div class="row"><div class="grow"><b class="sm">{tr`Retardo del sonido: ${s.latency} ms`}</b><p class="sm dim">{tr('Alinea lo que tocas con la partitura. Mídelo sin audífonos, con volumen medio y en silencio. Suenan seis pitidos.')}</p></div><button class="btn" disabled={busy} onClick={calibrate}>{busy ? tr('Midiendo…') : tr('Medir')}</button></div><input type="range" min="0" max="400" step="5" aria-label={tr('Retardo en milisegundos')} value={s.latency} onInput={(e) => set({ latency: Number(e.currentTarget.value) })} /></div>
      </>)}
      {section(tr('Práctica'), <>
        <p>{planText(s.goal)}. {s.remind ? tr`Te aviso a las ${cleanTime(s.remindAt)}.` : tr('Sin recordatorios.')}</p><div><a class="btn" href="#/plan"><Icon n="diario" />{tr('Cambiar mi plan')}</a></div>
        <Field label={tr('Sonido del metrónomo')}><Seg label={tr('Metrónomo')} value={s.click} options={[['madera', tr('Madera')], ['clic', tr('Clic')], ['campana', tr('Campana')]]} onChange={(click) => set({ click })} /></Field>
      </>)}
      {section(tr('Tus datos'), <><p class="dim">{tr('Estás como ')}<b>{userName()}</b>{tr('. Todo queda en este equipo: guarda una copia para llevar tus avances y partituras a otro.')}</p><div class="row"><a class="btn" href="#/usuarios"><Icon n="usuario" />{tr('Usuarios')}</a><button class="btn" onClick={save}><Icon n="bajar" />{tr('Guardar una copia')}</button><button class="btn" onClick={load}><Icon n="abrir" />{tr('Recuperar una copia')}</button></div></>)}
      {section(tr('Ayuda'), <><p class="dim">{tr('Practica con una canción corta cómo pausar, avanzar, repetir una parte y empezar de nuevo.')}</p><div><a class="btn" href="#/tutorial"><Icon n="tocar" />{tr('Ver el tutorial')}</a></div></>)}
      {section(tr('Acerca de'), <>
        <p>{tr`Cuerdas Novatas ${VERSION}. Software libre con licencia AGPL-3.0.`}</p>
        <p class="dim">{tr('Sin cuentas, anuncios ni rastreadores. El micrófono y las fotos se procesan en este equipo. Solo se conecta cuando buscas partituras en la pestaña Internet, traes un enlace o buscas actualizaciones. Las tablaturas que pegas se quedan aquí.')}</p>
        <div class="row"><button class="btn" onClick={() => openLink(`https://github.com/${REPO}`)}><Icon n="web" />{tr('Código fuente')}</button>{import.meta.env.VITE_TIENDA !== 'fdroid' && <button class="btn" onClick={check}>{tr('Buscar actualizaciones')}</button>}{newer && <button class="btn main" onClick={() => openLink(`https://github.com/${REPO}/releases/latest`)}>{tr('Descargar')}</button>}</div>{ver && <p class="dim" role="status">{ver}</p>}
        <h3>{tr('Hecho con')}</h3><div class="stack">{CREDITS.map(([n, t, u]) => <div><button class="btn small ghost" style="padding:0;min-height:0;color:var(--primary)" onClick={() => openLink(u)}>{n}</button><p class="sm dim">{t}</p></div>)}</div>
      </>)}
    </div>
  </div>;
}

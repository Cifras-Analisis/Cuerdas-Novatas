import { useEffect, useState } from 'preact/hooks';
import { Head, Icon, toast } from '../components/ui';
import { instrument } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { saveFile } from '../core/platform';
import { deleteRecording, progress, recordings, refreshRecordings, settings, streak, today, type Recording } from '../core/store';
import { Week } from './Home';
import { comma, lang, low, pct, tr } from '../i18n';

const KIND: Record<string, string> = { tocar: tr('Partituras'), oido: tr('Oído'), lecciones: tr('Lecciones'), herramientas: tr('Herramientas') };
export function Diary() {
  const p = progress.value, s = settings.value;
  useEffect(() => { void refreshRecordings(); }, []);
  const total = Object.values(p.days).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + y, 0), 0);
  const month = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return p.days[today(d)] ?? {}; });
  const by = Object.keys(KIND).map((k) => ({ k, m: Math.round(month.reduce((a, d) => a + (d[k] ?? 0), 0) / 60) })).filter((x) => x.m);
  // notas que más cuestan, de las últimas 20 tomas
  const stat = new Map<number, { n: number; ok: number; c: number[] }>();
  p.takes.slice(0, 20).filter((t) => t.instrument === s.instrument).forEach((t) => t.notes.forEach((n) => { const x = stat.get(n.midi) ?? { n: 0, ok: 0, c: [] }; x.n++; if (n.verdict === 'bien') x.ok++; if (['bien', 'alto', 'bajo'].includes(n.verdict)) x.c.push(n.cents); stat.set(n.midi, x); }));
  const hard = [...stat].filter(([, x]) => x.n >= 4 && x.ok < x.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 6);
  return <div class="view">
    <Head title={tr('Diario')} back="#/">{tr`Llevas ${total >= 3600 ? tr`${(total / 3600).toFixed(1).replace('.', comma)} horas` : tr`${Math.round(total / 60)} minutos`} de práctica${streak() > 1 ? tr` y ${streak()} días seguidos` : ''}.`}</Head>
    <div class="split">
      <div class="card stack"><h3>{tr('Últimos siete días')}</h3><Week />{by.length > 0 && <table><thead><tr><th>{tr('Últimos 30 días')}</th><th>{tr('Minutos')}</th></tr></thead><tbody>{by.map((x) => <tr><td>{KIND[x.k]}</td><td class="num">{x.m}</td></tr>)}</tbody></table>}</div>
      <div class="card stack"><h3>{tr('Notas que más te cuestan')}</h3>{hard.length ? <table><thead><tr><th>{tr('Nota')}</th><th>{tr('Afinadas')}</th><th>{tr('Sueles tocarla')}</th></tr></thead><tbody>{hard.map(([m, x]) => { const c = x.c.length ? Math.round(x.c.reduce((a, b) => a + b, 0) / x.c.length) : 0; return <tr><td><b>{nameOf(spell(m, 0, s.spelling), { system: s.names, octave: true })}</b></td><td class="num">{pct(Math.round((x.ok / x.n) * 100))}</td><td class={c > 2 ? 'high' : c < -2 ? 'low' : 'dim'}>{c > 2 ? tr`↑ alta, ${c} cents` : c < -2 ? tr`↓ baja, ${-c} cents` : tr('centrada')}</td></tr>; })}</tbody></table> : <p class="dim">{tr('Toca varias partituras con «Escucharme» activado y aquí verás qué notas repasar.')}</p>}</div>
    </div>
    <div class="stack" style="margin-top:26px"><h2>{tr('Tomas')}</h2>{p.takes.length ? <div class="list">{p.takes.slice(0, 30).map((t) => <a class="item" href={t.song.startsWith('#/practicar/ejercicio') ? '#/diario' : t.song}><div class="t"><b>{t.title}</b><span>{new Date(t.at).toLocaleDateString(lang, { day: 'numeric', month: 'long' })}{tr`, ${low(instrument(t.instrument).name)}, al ${Math.round(t.speed * 100)} %`}</span></div><b class={`num ${t.score >= 85 ? 'ok' : ''}`}>{pct(t.score)}</b></a>)}</div> : <p class="dim">{tr('Todavía no hay tomas calificadas.')}</p>}</div>
    <div class="stack" style="margin-top:26px"><h2>{tr('Grabaciones')}</h2>{recordings.value.length ? <div class="list">{recordings.value.map((r) => <Rec r={r} key={r.id} />)}</div> : <p class="dim">{tr('Graba desde ')}<a href="#/herramientas/grabadora">{tr('la grabadora')}</a>{tr(' para comparar cómo suenas con el tiempo.')}</p>}</div>
  </div>;
}
export function Rec({ r }: { r: Recording }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(r.blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [r.id]);
  return <div class="item" style="flex-wrap:wrap"><div class="t"><b>{r.name}</b><span>{new Date(r.at).toLocaleString(lang, { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}{tr`, ${Math.round(r.seconds)} segundos`}</span></div>
    {url && <audio controls src={url} style="height:38px;max-width:100%" />}
    <button class="btn icon ghost" aria-label={tr('Guardar grabación')} onClick={() => void saveFile(`${r.name}.${r.blob.type.includes('mp4') ? 'm4a' : 'webm'}`, r.blob).then(() => toast(tr('Grabación guardada.')))}><Icon n="bajar" /></button><button class="btn icon ghost" aria-label={tr('Borrar grabación')} onClick={() => { if (confirm(tr('¿Borrar esta grabación?'))) void deleteRecording(r.id); }}><Icon n="borrar" /></button></div>;
}

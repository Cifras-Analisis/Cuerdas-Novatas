import { useState } from 'preact/hooks';
import { Head, Icon, Med, Seg } from '../components/ui';
import { COURSES, courseFor, lessonsOf, nextLesson } from '../content/lessons';
import { rich } from './Lesson';
import { instrument } from '../core/instruments';
import { progress, settings } from '../core/store';
import { tr } from '../i18n';

export function Lessons() {
  const ins = instrument(settings.value.instrument), [id, setId] = useState(ins.id), c = id === 'teoria' ? COURSES.find((x) => x.id === id)! : courseFor(ins.id), p = progress.value, done = p.lessons, test = p.tests[ins.id];
  const all = lessonsOf(c), n = all.filter((l) => done[l.id]).length, next = id === 'teoria' ? all.find((l) => !done[l.id]) : nextLesson(ins.id, done, test?.start)?.lesson, from = id !== 'teoria' && test ? (test.start ? all.findIndex((l) => l.id === test.start) : all.length) : 0;
  let k = 0;
  return <div class="view" style="max-width:900px">
    <Head title={tr('Lecciones')}>{c.text}</Head>
    <a class={test ? 'item card' : 'feature'} style="margin-bottom:22px" href="#/prueba">{test ? <><Med n="prueba" /><div class="t"><b>{test.start ? tr`Tu test de nivel dice que empieces en la lección ${from + 1}` : tr('Tu test de nivel dice que ya dominas este curso')}</b><span>{tr('Mira el detalle o repítelo.')}</span></div><Icon n="sigue" /></>
      : <><div class="stack" style="gap:6px"><h2>{tr('Empieza por el test de nivel')}</h2><p>{tr('Tocas y respondes unos minutos. La app mide afinación, pulso, lectura y teoría, y te dice en qué lección comenzar.')}</p></div><Med n="prueba" gold /></>}</a>
    <div class="row" style="margin-bottom:18px"><Seg label={tr('Curso')} value={id} options={[[ins.id, ins.name], ['teoria', tr('Leer música')]]} onChange={setId} /></div>
    <div class="row" style="margin-bottom:26px"><div class="bar grow"><i style={`width:${(n / all.length) * 100}%`} /></div><span class="num dim sm">{n}{tr(' de ')}{all.length}</span></div>
    <div class="stack lg">{c.units.map((u) => <section class="stack"><h2>{u.title}</h2><div class="list">{u.lessons.map((l) => { const known = k < from && !done[l.id]; k++; return <a class="item" href={`#/leccion/${l.id}`} aria-current={l === next ? 'step' : undefined} style={known ? 'opacity:.62' : ''}><span class={`lnum ${done[l.id] ? 'done' : l === next ? 'cur' : ''}`}>{done[l.id] ? <Icon n="ok" /> : k}</span><div class="t"><b>{rich(l.title)}</b><span>{rich(l.goal)}{known && tr(' Ya lo mostraste en el test de nivel.')}</span></div><Icon n="sigue" /></a>; })}</div></section>)}</div>
  </div>;
}

import { useState } from 'preact/hooks';
import { Head, Icon, Seg } from '../components/ui';
import { COURSES, courseFor } from '../content/lessons';
import { rich } from './Lesson';
import { instrument } from '../core/instruments';
import { progress, settings } from '../core/store';

export function Lessons() {
  const ins = instrument(settings.value.instrument), [id, setId] = useState(courseFor(ins.id).id), c = COURSES.find((x) => x.id === id)!, done = progress.value.lessons;
  const all = c.units.flatMap((u) => u.lessons), n = all.filter((l) => done[l.id]).length, next = all.find((l) => !done[l.id]);
  let k = 0;
  return <div class="view" style="max-width:900px">
    <Head title="Lecciones">{c.text}</Head>
    <div class="row" style="margin-bottom:18px"><Seg label="Curso" value={id} options={COURSES.map((x) => [x.id, x.id === 'teoria' ? x.title : x.id === 'violin' ? 'Violín' : x.id === 'guitarra' ? 'Guitarra' : 'Piano'] as [string, string])} onChange={setId} /></div>
    {!['violin', 'guitarra', 'piano'].includes(ins.id) && <p class="note" style="margin-bottom:18px">Los cursos paso a paso son para violín, guitarra y piano. Con {ins.name.toLowerCase()} tienes la teoría, el repertorio, el afinador, las escalas y el oído adaptados a tu instrumento.</p>}
    <div class="row" style="margin-bottom:26px"><div class="bar grow"><i style={`width:${(n / all.length) * 100}%`} /></div><span class="num dim sm">{n} de {all.length}</span></div>
    <div class="stack lg">{c.units.map((u) => <section class="stack"><h2>{u.title}</h2><div class="list">{u.lessons.map((l) => { k++; return <a class="item" href={`#/leccion/${l.id}`} aria-current={l === next ? 'step' : undefined}><span class={`lnum ${done[l.id] ? 'done' : l === next ? 'cur' : ''}`}>{done[l.id] ? <Icon n="ok" /> : k}</span><div class="t"><b>{rich(l.title)}</b><span>{rich(l.goal)}</span></div><Icon n="sigue" /></a>; })}</div></section>)}</div>
  </div>;
}

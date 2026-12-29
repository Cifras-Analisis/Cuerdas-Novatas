import { useState } from 'preact/hooks';
import { Languages } from '../components/Flags';
import { Ribbons } from '../components/Ribbons';
import { Strings } from '../components/Strings';
import { Icon, Med, Modal, Seg } from '../components/ui';
import { iconOf, instrument, INSTRUMENTS } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { progress, renameUser, secondsOn, set, settings, streak, today, userId, userName, users } from '../core/store';
import { courseFor, nextLesson } from '../content/lessons';
import { lang, low, tr } from '../i18n';
import { rich } from './Lesson';
import { Advice, PlanEditor } from './Plan';

export function Week() {
  const goal = settings.value.goal * 60, days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d, s: secondsOn(today(d)) }; });
  const top = Math.max(goal, ...days.map((x) => x.s), 60);
  return <div class="week" role="img" aria-label={tr`Minutos por día en la última semana: ${days.map((x) => Math.round(x.s / 60)).join(', ')}`}>{days.map((x, i) => <div class={i === 6 ? 'now' : ''}><span class="num">{x.s ? Math.max(1, Math.round(x.s / 60)) : ''}</span><i style={`height:${(x.s / top) * 64}px`} /><span>{x.d.toLocaleDateString(lang, { weekday: 'short' }).slice(0, 2)}</span></div>)}</div>;
}
export const Face = ({ name, big }: { name: string; big?: boolean }) => <span class={`face ${big ? 'big' : ''}`} aria-hidden="true">{name ? [...name][0].toUpperCase() : <Icon n="usuario" />}</span>;
const Instruments = ({ value, onPick }: { value: string; onPick: (id: string) => void }) => <div class="inslist" role="group" aria-label={tr('Instrumento')}>{INSTRUMENTS.map((i) => <button aria-pressed={i.id === value} onClick={() => onPick(i.id)}><Med n={iconOf(i)} />{i.name}</button>)}</div>;

export function Home() {
  const s = settings.value, ins = instrument(s.instrument), [choose, setChoose] = useState(false);
  if (!s.onboarded) return <Welcome />;
  const p = progress.value, next = nextLesson(ins.id, p.lessons, p.tests[ins.id]?.start), min = Math.floor(secondsOn(today()) / 60), days = streak(), last = p.takes.find((t) => t.instrument === ins.id && !t.song.startsWith('#/practicar/ejercicio')), me = users.value.find((u) => u.id === userId.value)?.name ?? '';
  const test = !p.tests[ins.id] && !(next?.done);
  return <div class="view home">
    <section class="hero night"><Ribbons />
      <div class="top"><div class="row between" style="flex-wrap:nowrap"><a class="who" href="#/usuarios" aria-label={tr`Usuario: ${userName()}. Cambiar`}><Face name={me} />{me || tr('Usuario')}</a>
        <a class="btn icon only-sm" style="background:#14110dcc" href="#/ajustes" aria-label={tr('Ajustes')}><Icon n="ajustes" /></a></div>
        <h1 class="goldtext">{min >= s.goal ? tr('Meta de hoy cumplida') : ins.family === 'voz' ? tr('Hoy cantamos') : tr`Tu ${low(ins.name)} te espera`}</h1>
        <button class="pickins" onClick={() => setChoose(true)} aria-haspopup="dialog"><Med n={iconOf(ins)} gold /><span style="text-align:left"><small>{tr('Instrumento')}</small>{ins.name}</span><Icon n="sigue" /></button></div>
      <div style="margin-top:16px"><Strings ins={ins} /></div>
      <div class="cap"><span class="dim sm">{ins.strings.length ? tr`Púlsalas: ${ins.strings.map((m) => nameOf(spell(m), { system: s.names })).join(', ')}` : tr('Pulsa las líneas para oírlas')}</span>{ins.family !== 'teclado' && <a class="btn small" href="#/afinador"><Icon n="afinar" />{ins.family === 'voz' ? tr('Ver mi nota') : tr('Afinar')}</a>}</div>
    </section>
    <div class="stack" style="margin-top:18px;gap:18px">
      {test ? <a class="feature" href="#/prueba"><div class="stack" style="gap:6px"><h2>{tr('¿Desde dónde empiezas?')}</h2><p>{tr`Un test de nivel corto, de ${low(ins.name)} y teoría, elige tu primera lección.`}</p></div><Med n="prueba" gold /></a>
        : next ? <a class="feature" href={`#/leccion/${next.lesson.id}`}><div class="stack" style="gap:6px"><span class="dim sm">{next.course.title}{tr`, lección ${next.at} de `}{next.total}</span><h2>{rich(next.lesson.title)}</h2><p>{rich(next.lesson.goal)}</p></div><Med n="play" gold /></a>
        : <a class="feature" href="#/tocar"><div class="stack" style="gap:6px"><h2>{courseFor(ins.id).title}{tr(': completo')}</h2><p>{tr('Sigue con el repertorio.')}</p></div><Med n="tocar" gold /></a>}
      <div class="grid quick two">
        <a class="tile" href={last ? last.song : '#/tocar'}><Med n="tocar" /><h3>{last ? last.title : tr('Tocar una canción')}</h3><p>{last ? tr`Lo último que tocaste: ${last.score} % afinado al ${Math.round(last.speed * 100)} % de velocidad.` : tr('La app marca los dedos y te dice si vas alto o bajo.')}</p></a>
        <a class="tile" href="#/oido"><Med n="oido" /><h3>{tr('Entrenar el oído')}</h3><p>{tr('Intervalos, acordes, dictados y afinación fina.')}</p></a>
        <a class="tile" href="#/foto"><Med n="camara" /><h3>{tr('Partitura desde fotos o PDF')}</h3><p>{tr('Agrega todas las hojas y practícala aquí.')}</p></a>
        <a class="tile" href="#/herramientas"><Med n="herramientas" /><h3>{tr('Herramientas')}</h3><p>{tr('Metrónomo, escalas, lectura y más.')}</p></a>
      </div>
      <section class="card stack">
        <div class="row between"><h3>{min}{tr` de ${s.goal} minutos hoy`}</h3><span class="row tight sm" style="gap:16px"><a href="#/plan">{tr('Mi plan')}</a><a href="#/diario">{tr('Ver diario')}</a></span></div>
        <div class="bar"><i style={`width:${Math.min(100, (min / s.goal) * 100)}%`} /></div>
        <Week />
        <p class="sm dim">{days > 1 ? tr`${days} días seguidos tocando.` : days === 1 ? tr('Ya tocaste. Mañana sumas otro día.') : tr('Un minuto basta para que cuente el día.')}</p>
      </section>
    </div>
    {choose && <Modal title={tr('¿Qué vas a tocar?')} onClose={() => setChoose(false)}><p class="dim">{tr('Lecciones, ejercicios, partituras y herramientas se ajustan al instrumento que elijas.')}</p><Instruments value={ins.id} onPick={(id) => { set({ instrument: id }); setChoose(false); }} /></Modal>}
  </div>;
}

function Welcome() {
  const [plan, setPlan] = useState(false);
  const s = settings.value, first = users.value.length < 2, [ins, setIns] = useState(s.instrument), [name, setName] = useState(users.value.find((u) => u.id === userId.value)?.name ?? '');
  const keep = () => { renameUser(userId.value, name.trim()); set({ instrument: ins }); };
  const done = () => set({ onboarded: true }), go = (to: string) => { done(); location.hash = to; };
  if (plan) return <div class="view" style="max-width:860px"><header class="head"><div><button class="row tight sm dim back" onClick={() => setPlan(false)}><Icon n="atras" />{tr('Atrás')}</button><h1>{tr('Tu plan de práctica')}</h1><p>{tr('Elige cuánto quieres tocar. Podrás cambiarlo desde Inicio.')}</p></div></header>
    <div class="stack lg"><Advice ins={instrument(ins)} onTest={done} /><PlanEditor ins={instrument(ins)} />
      <div class="stack" style="gap:10px"><div class="row"><button class="btn main" onClick={() => go('#/tutorial')}>{tr('Empezar')}</button><button class="btn ghost" onClick={() => go('#/')}>{tr('Entrar sin tutorial')}</button></div><p class="sm dim">{tr('Primero practicas un minuto cómo se maneja una partitura.')}</p></div></div></div>;
  return <div class="view home" style="max-width:900px">
    <section class="hero night"><Ribbons /><div class="top"><Languages before={keep} /><h1 class="goldtext" style="margin-top:18px">{first ? 'Cuerdas Novatas' : tr('Un usuario nuevo')}</h1><p class="dim" style="max-width:34ch">{tr('Aprende con un afinador que te escucha mientras tocas.')}</p></div><div style="margin-top:18px"><Strings ins={instrument(ins)} /></div></section>
    <div class="stack lg" style="margin-top:24px">
      <label class="field"><span>{tr('¿Cómo te llamas?')}</span><input type="text" maxLength={24} placeholder={tr('Puedes dejarlo en blanco')} value={name} onInput={(e) => setName(e.currentTarget.value)} /></label>
      <div class="stack"><h2>{tr('¿Qué vas a tocar?')}</h2><p class="dim">{tr('Podrás cambiarlo desde Inicio.')}</p><Instruments value={ins} onPick={setIns} /></div>
      <div class="stack"><b>{tr('¿Cómo llamas a las notas?')}</b><Seg label={tr('Nombre de las notas')} value={s.names} options={[['letras', 'C D E F G A B'], ['solfeo', tr('Do Re Mi Fa Sol')]]} onChange={(names) => set({ names })} /></div>
      <p class="dim">{tr('Tus grabaciones, fotos y progreso se guardan solo en este equipo. El micrófono se usa cuando tú lo activas.')}</p>
      <div><button class="btn main" onClick={() => { keep(); setPlan(true); scrollTo(0, 0); }}>{tr('Continuar')}</button></div>
    </div>
  </div>;
}

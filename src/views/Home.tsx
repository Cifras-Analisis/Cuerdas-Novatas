import { useState } from 'preact/hooks';
import { Strings } from '../components/Strings';
import { Icon, Seg } from '../components/ui';
import { instrument, INSTRUMENTS } from '../core/instruments';
import { nameOf, spell } from '../core/music';
import { progress, secondsOn, set, settings, streak, today } from '../core/store';
import { nextLesson } from '../content/lessons';

export function Week() {
  const goal = settings.value.goal * 60, days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d, s: secondsOn(today(d)) }; });
  const top = Math.max(goal, ...days.map((x) => x.s), 60);
  return <div class="week" role="img" aria-label={`Minutos por día en la última semana: ${days.map((x) => Math.round(x.s / 60)).join(', ')}`}>{days.map((x, i) => <div class={i === 6 ? 'now' : ''}><span class="num">{x.s ? Math.max(1, Math.round(x.s / 60)) : ''}</span><i style={`height:${(x.s / top) * 64}px`} /><span>{x.d.toLocaleDateString('es', { weekday: 'short' }).slice(0, 2)}</span></div>)}</div>;
}

export function Home() {
  const s = settings.value, ins = instrument(s.instrument);
  if (!s.onboarded) return <Welcome />;
  const next = nextLesson(ins.id, progress.value.lessons), min = Math.floor(secondsOn(today()) / 60), days = streak(), last = progress.value.takes[0];
  return <div class="view">
    <header class="head"><div><h1>{min >= s.goal ? 'Meta de hoy cumplida' : ins.family === 'voz' ? 'Hoy cantamos' : `Tu ${ins.name.toLowerCase()} te espera`}</h1></div>
      <a class="btn icon ghost only-sm" href="#/ajustes" aria-label="Ajustes"><Icon n="ajustes" /></a></header>
    <section class="strings"><Strings ins={ins} /><div class="cap"><span class="dim sm">{ins.strings.length ? `Púlsalas: ${ins.strings.map((m) => nameOf(spell(m), { system: s.names })).join(', ')}` : 'Pulsa las líneas para oírlas'}</span><a class="btn small" href="#/afinador"><Icon n="afinar" />Afinar</a></div></section>
    <div class="split" style="margin-top:16px">
      <section class="card stack">
        {next ? <><span class="dim sm">{next.done ? `Lección ${next.done + 1} de ${next.total}, ${next.course.title}` : next.course.title}</span><h2>{next.lesson.title}</h2><p class="dim">{next.lesson.goal}</p><div><a class="btn main" href={`#/leccion/${next.lesson.id}`}><Icon n="play" />{next.done ? 'Seguir' : 'Empezar'}</a></div></>
          : <><h2>Terminaste el curso</h2><p class="dim">Sigue con el repertorio o cambia de instrumento.</p><div><a class="btn main" href="#/tocar">Elegir una partitura</a></div></>}
      </section>
      <section class="card stack">
        <div class="row" style="justify-content:space-between"><h3>{min} de {s.goal} minutos hoy</h3><a class="sm" href="#/diario">Ver diario</a></div>
        <div class="bar"><i style={`width:${Math.min(100, (min / s.goal) * 100)}%`} /></div>
        <Week />
        <p class="sm dim">{days > 1 ? `${days} días seguidos tocando.` : days === 1 ? 'Ya tocaste. Mañana sumas otro día.' : 'Un minuto basta para que cuente el día.'}</p>
      </section>
    </div>
    <div class="grid" style="margin-top:16px">
      {last ? <a class="tile" href={last.song.startsWith('#/practicar/ejercicio') ? '#/tocar' : last.song}><Icon n="tocar" /><h3>{last.title}</h3><p>Lo último que tocaste: {last.score} % afinado al {Math.round(last.speed * 100)} % de velocidad.</p></a>
        : <a class="tile" href="#/tocar"><Icon n="tocar" /><h3>Tocar una canción</h3><p>La app marca los dedos y te dice si vas alto o bajo.</p></a>}
      <a class="tile" href="#/foto"><Icon n="camara" /><h3>Partitura desde fotos o PDF</h3><p>Agrega todas las hojas y practícala aquí.</p></a>
      <a class="tile" href="#/oido"><Icon n="oido" /><h3>Entrenar el oído</h3><p>Intervalos, acordes, dictados y afinación fina.</p></a>
    </div>
  </div>;
}

function Welcome() {
  const s = settings.value, [ins, setIns] = useState(s.instrument);
  const main = INSTRUMENTS.filter((i) => ['violin', 'guitarra', 'piano'].includes(i.id)), rest = INSTRUMENTS.filter((i) => !main.includes(i));
  return <div class="view" style="max-width:860px">
    <header class="head"><div><h1>¿Qué vas a tocar?</h1><p>Podrás cambiar de instrumento cuando quieras.</p></div></header>
    <section class="strings" style="padding-bottom:22px"><Strings ins={instrument(ins)} /></section>
    <div class="stack lg" style="margin-top:22px">
      <div class="row" role="group" aria-label="Instrumento">{main.map((i) => <button class={`btn ${ins === i.id ? 'main' : ''}`} aria-pressed={ins === i.id} style="font-size:1.1rem;padding:12px 26px" onClick={() => setIns(i.id)}>{i.name}</button>)}
        <select style="width:auto" aria-label="Otro instrumento" value={rest.some((i) => i.id === ins) ? ins : ''} onChange={(e) => e.currentTarget.value && setIns(e.currentTarget.value)}><option value="">Otro instrumento</option>{rest.map((i) => <option value={i.id}>{i.name}</option>)}</select></div>
      <div class="stack"><b>¿Cómo llamas a las notas?</b><Seg label="Nombre de las notas" value={s.names} options={[['letras', 'C D E F G A B'], ['solfeo', 'Do Re Mi Fa Sol']]} onChange={(names) => set({ names })} /></div>
      <p class="dim">Tus grabaciones, fotos y progreso se guardan solo en este equipo. El micrófono se usa cuando tú lo activas.</p>
      <div><button class="btn main" onClick={() => set({ instrument: ins, onboarded: true })}>Empezar</button></div>
    </div>
  </div>;
}

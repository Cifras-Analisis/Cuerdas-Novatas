import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Field, Head, Icon, Med, Seg, Switch, toast } from '../components/ui';
import { nextLesson } from '../content/lessons';
import { instrument, type Instrument } from '../core/instruments';
import { ADVICE, PRESETS, spells, split, stageOf, type Part, type Stage } from '../core/plan';
import { allowNotices, noticesBy, tryNotice } from '../core/platform';
import { ALL_DAYS, cleanDays, cleanTime, reminderOf } from '../core/remind';
import { progress, set, settings, userId, users } from '../core/store';
import { lang, low, tr } from '../i18n';
import { rich } from './Lesson';

const STAGE: Record<Stage, string> = { inicio: tr('en la primera parte'), medio: tr('en la parte media'), avanzado: tr('en la parte avanzada') };
const WHY: Record<Stage, string> = {
  inicio: tr('Al comienzo el cuerpo se cansa pronto. Rinde más un rato corto cada día que uno largo el domingo.'),
  medio: tr('Ya puedes partir el tiempo: lecciones y técnica en un rato, canciones en otro.'),
  avanzado: tr('Con este nivel conviene trabajar por ratos y descansar cinco minutos entre uno y otro.'),
};
/** «30 minutos al día, en 2 ratos de 15» */
export function planText(min: number) {
  const n = spells(min);
  return n === 1 ? tr`${min} minutos al día` : min % n ? tr`${min} minutos al día, en ${n} ratos` : tr`${min} minutos al día, en ${n} ratos de ${min / n}`;
}
/** Lo que la app recomienda según el test de nivel. Sin test propone empezar suave y ofrece hacerlo. */
export function Advice({ ins, onTest }: { ins: Instrument; onTest?: () => void }) {
  const s = settings.value, stage = stageOf(ins.id, progress.value.tests[ins.id]), at = stage ?? 'inicio', min = ADVICE[at], mine = s.goal === min;
  return <section class="advice"><Med n="diario" gold /><div class="stack" style="gap:8px"><span class="dim sm">{stage ? tr`Tu test de nivel te ubica ${STAGE[stage]} del curso` : tr('Para empezar te recomiendo')}</span><h2>{planText(min)}</h2><p class="dim">{WHY[at]}</p>
    <div class="row tight">{mine ? <span class="chosen"><Icon n="ok" />{tr('Es tu meta diaria')}</span> : <button class="btn main" onClick={() => set({ goal: min })}>{tr`Usar ${min} minutos`}</button>}
      {!stage && <a class="btn ghost" href="#/prueba" onClick={onTest}>{tr('Recomendar según mi nivel')}</a>}</div>
    {!stage && <p class="sm dim">{tr('El test de nivel dura unos minutos. Al terminarlo, la recomendación se ajusta a lo que ya sabes.')}</p>}</div></section>;
}

const PART: Record<Part, (i: Instrument) => { t: string; d: ComponentChildren; to: string }> = {
  calentar: (i) => ({ t: tr('Calentar'), d: i.family === 'voz' ? tr('Respira y canta notas largas.') : i.family === 'teclado' ? tr('Una escala lenta, con las manos sueltas.') : tr('Afina y toca notas largas.'), to: i.family === 'teclado' ? '#/herramientas/escalas' : '#/afinador' }),
  tecnica: () => ({ t: tr('Técnica'), d: tr('Una escala o un arpegio de la semana.'), to: '#/herramientas/escalas' }),
  leccion: (i) => { const n = nextLesson(i.id, progress.value.lessons, progress.value.tests[i.id]?.start); return { t: tr('Lección'), d: n && !n.done ? rich(n.lesson.title) : tr('Repasa la que más te costó.'), to: n && !n.done ? `#/leccion/${n.lesson.id}` : '#/lecciones' }; },
  cancion: () => ({ t: tr('Canción'), d: tr('Pocos compases, despacio y repetidos.'), to: '#/tocar' }),
  lectura: () => ({ t: tr('Lectura'), d: tr('Lee algo nuevo sin parar.'), to: '#/herramientas/lectura' }),
  oido: () => ({ t: tr('Oído'), d: tr('Intervalos, acordes o dictado.'), to: '#/oido' }),
};
const Sharing = ({ ins }: { ins: Instrument }) => { const min = settings.value.goal, stage = stageOf(ins.id, progress.value.tests[ins.id]) ?? 'inicio'; return <section class="card stack"><h2>{tr`Cómo repartir ${min} minutos`}</h2><div class="list">{split(min, stage, ins).map(([p, m]) => { const x = PART[p](ins); return <a class="item" href={x.to}><span class="lnum num">{m}</span><div class="t"><b>{x.t}</b><span>{x.d}</span></div><Icon n="sigue" /></a>; })}</div><p class="sm dim">{tr('Es una guía. Si algo te duele, para y descansa.')}</p></section>; };

/** Minutos, días y aviso. Se guarda al tocarlo. */
export function PlanEditor({ ins }: { ins: Instrument }) {
  const s = settings.value, days = cleanDays(s.days), by = noticesBy(), [blocked, setBlocked] = useState(false), [back, setBack] = useState(false);
  useEffect(() => { if (by === 'escritorio') void window.escritorio!.fondo().then(setBack); }, []);
  const day = (d: number) => new Date(2023, 0, 1 + d).toLocaleDateString(lang, { weekday: 'long' }); // el 1 de enero de 2023 fue domingo
  async function remind(on: boolean) {
    if (!on) { set({ remind: false }); setBlocked(false); return; }
    const ok = await allowNotices();
    setBlocked(!ok);
    set({ remind: ok });
  }
  const test = () => { const u = users.value.find((x) => x.id === userId.value)!, r = reminderOf(u, settings.value, progress.value, users.value.length > 1); if (r) { tryNotice(r.title, r.text); toast(tr('Mira tus notificaciones.')); } };
  return <section class="card stack"><h2>{tr('¿Cuánto quieres practicar al día?')}</h2>
    <div class="even"><Seg label={tr('Minutos por día')} value={s.goal} options={PRESETS.map((m) => [m, `${m}`])} onChange={(goal) => set({ goal })} /></div>
    <Field label={tr`Meta diaria: ${s.goal} minutos`}><input type="range" min="5" max="120" step="5" value={s.goal} onInput={(e) => set({ goal: Number(e.currentTarget.value) })} /></Field>
    <div class="field"><span>{tr('Días de práctica')}</span><div class="days" role="group" aria-label={tr('Días de práctica')}>{ALL_DAYS.map((d) => <button aria-pressed={days.includes(d)} aria-label={day(d)} onClick={() => { const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d]; if (next.length) set({ days: cleanDays(next) }); else toast(tr('Deja al menos un día.')); }}>{day(d).slice(0, 2)}</button>)}</div><small>{tr('Los días de descanso no cortan tu racha.')}</small></div>
    {by ? <><Switch on={s.remind} onChange={(on) => void remind(on)}><b>{tr('Recordarme practicar')}</b><br /><span class="sm dim">{tr('Un aviso los días que elegiste. Si ya cumpliste la meta, no molesta.')}</span></Switch>
      {blocked && <div class="note"><p>{tr('Android tiene apagados los avisos de Cuerdas Novatas.')}</p>{window.Android?.noticeSettings && <button class="btn small" onClick={() => window.Android!.noticeSettings!()}>{tr('Abrir los ajustes')}</button>}</div>}
      {s.remind && <div class="row" style="align-items:flex-end"><Field label={tr('Hora del aviso')}><input type="time" required value={cleanTime(s.remindAt)} onChange={(e) => { if (e.currentTarget.value) set({ remindAt: cleanTime(e.currentTarget.value) }); }} /></Field><button class="btn" onClick={test}>{tr('Probar el aviso')}</button></div>}
      {s.remind && by === 'escritorio' && <Switch on={back} onChange={(on) => void window.escritorio!.fondo(on).then(setBack)}><b>{tr('Avisar también con la app cerrada')}</b><br /><span class="sm dim">{tr('Cuerdas Novatas se abre sin ventana al encender el equipo y queda junto al reloj. Sin esto, solo avisa mientras está abierta.')}</span></Switch>}
      {s.remind && by === 'android' && <p class="sm dim">{tr('Android puede retrasar el aviso unos minutos para cuidar la batería.')}</p>}
    </> : <p class="sm dim">{tr('Los recordatorios funcionan en la app instalada.')}</p>}
  </section>;
}
export function Plan() {
  const ins = instrument(settings.value.instrument);
  return <div class="view" style="max-width:860px"><Head title={tr('Tu plan de práctica')} back="#/">{tr`Para ${low(ins.name)}. Cámbialo cuando quieras.`}</Head><div class="stack lg"><Advice ins={ins} /><PlanEditor ins={ins} /><Sharing ins={ins} /></div></div>;
}

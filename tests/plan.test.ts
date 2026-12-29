import { afterEach, describe, expect, it } from 'vitest';
import { courseFor, lessonsOf } from '../src/content/lessons';
import { INSTRUMENTS, instrument } from '../src/core/instruments';
import { ADVICE, spells, split, stageOf } from '../src/core/plan';
import { cleanDays, cleanTime, reminderList, reminderOf } from '../src/core/remind';
import { progress, set, settings, streak, today, type Progress } from '../src/core/store';
// @ts-expect-error módulo de la ventana de escritorio, sin tipos
import desk from '../electron/avisos.cjs';

const result = (start: string) => ({ at: 0, start, skill: [], theory: [] });
const blank: Progress = { days: {}, takes: [], lessons: {}, ear: {}, tests: {} };
afterEach(() => { progress.value = blank; set({ remind: false, remindAt: '18:00', days: [1, 2, 3, 4, 5, 6, 0], goal: 15 }); });

describe('plan de práctica', () => {
  it('sube la recomendación con el nivel, en todos los instrumentos', () => {
    for (const i of INSTRUMENTS) {
      const l = lessonsOf(courseFor(i.id));
      expect(stageOf(i.id, undefined)).toBeNull();
      expect(stageOf(i.id, result(l[0].id)), i.id).toBe('inicio');
      expect(stageOf(i.id, result(l[Math.floor(l.length / 2)].id)), i.id).toBe('medio');
      expect(stageOf(i.id, result('')), i.id).toBe('avanzado');
      // un test hecho con una versión que tenía otra lección no rompe nada
      expect(stageOf(i.id, result('ya-no-existe')), i.id).toBe('inicio');
    }
    expect(ADVICE.inicio).toBeLessThan(ADVICE.medio); expect(ADVICE.medio).toBeLessThan(ADVICE.avanzado);
  });
  it('reparte exactamente los minutos, sin partes vacías', () => {
    for (const st of ['inicio', 'medio', 'avanzado'] as const) for (const ins of ['violin', 'piano', 'voz']) for (let m = 5; m <= 120; m += 5) {
      const p = split(m, st, instrument(ins));
      expect(p.reduce((a, x) => a + x[1], 0), `${st} ${ins} ${m}`).toBe(m);
      expect(p.every((x) => x[1] > 0)).toBe(true); expect(p.length).toBeGreaterThan(1);
    }
    expect([10, 20, 30, 45, 60].map(spells)).toEqual([1, 1, 2, 3, 3]);
  });
  it('un día de descanso no corta la racha y uno de práctica sin tocar sí', () => {
    const at = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; }, on = (n: number) => ({ [today(at(n))]: { practica: 300 } });
    progress.value = { ...blank, days: { ...on(0), ...on(1), ...on(3) } };
    expect(streak()).toBe(2);
    set({ days: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== at(2).getDay()) });
    expect(streak()).toBe(3);
  });
});

describe('recordatorios', () => {
  const u = { id: '', name: 'Ana' };
  it('solo existen si se activan y llevan la meta', () => {
    expect(reminderOf(u, settings.value, blank, false)).toBeNull();
    set({ remind: true, remindAt: '07:30', days: [1, 3], goal: 20 });
    expect(reminderOf(u, settings.value, blank, false)).toEqual({ id: 'primero', at: '07:30', days: [1, 3], title: 'Hora de practicar violín', text: 'Tu meta de hoy: 20 minutos. Un rato corto también cuenta.', done: '' });
    expect(reminderOf(u, settings.value, blank, true)!.title).toBe('Ana: hora de practicar violín');
    const l = JSON.parse(reminderList()); expect(l.list).toHaveLength(1); expect(l.channel).toBe('Recordatorios de práctica');
  });
  it('calla el día en que ya se cumplió la meta', () => {
    set({ remind: true, goal: 10 });
    expect(reminderOf(u, settings.value, { ...blank, days: { '2026-01-05': { a: 400, b: 200 } } }, false, '2026-01-05')!.done).toBe('2026-01-05');
    expect(reminderOf(u, settings.value, { ...blank, days: { '2026-01-05': { a: 400 } } }, false, '2026-01-05')!.done).toBe('');
  });
  it('corrige horas y días que no sirven', () => {
    expect(cleanTime('25:00')).toBe('18:00'); expect(cleanTime('06:05')).toBe('06:05'); expect(cleanTime(7)).toBe('18:00');
    expect(cleanDays([0, 9, 'x', 2])).toEqual([2, 0]); expect(cleanDays(null)).toHaveLength(7);
  });
  it('la ventana avisa una vez, a la hora y en su día', () => {
    const r = { id: 'a', at: '18:00', days: [1], title: 't', text: 'x', done: '' }, mon = (h: number, m = 0) => new Date(2026, 0, 5, h, m); // lunes
    const due = (l: object[], a: Date, b: Date) => desk.due(l, a.getTime(), b).length;
    expect(due([r], mon(17, 59), mon(18, 0))).toBe(1);
    expect(due([r], mon(18, 0), mon(18, 1))).toBe(0);
    expect(due([r], mon(17), mon(17, 59))).toBe(0);
    expect(due([{ ...r, days: [2] }], mon(17, 59), mon(18, 0))).toBe(0);
    expect(due([{ ...r, done: '2026-01-05' }], mon(17, 59), mon(18, 0))).toBe(0);
    // equipo suspendido a esa hora: avisa si pasó hace poco, no al día siguiente
    expect(due([r], mon(12), mon(20))).toBe(1); expect(due([r], mon(12), mon(23))).toBe(0);
  });
  it('la ventana no acepta listas con otra forma', () => {
    expect(desk.clean(null).list).toEqual([]);
    expect(desk.clean({ list: [{ at: '99:99', days: [1] }, { at: '10:00', days: [] }, { at: '10:00', days: [8] }, null, 'x'] }).list).toEqual([]);
    const ok = desk.clean({ list: [{ at: '10:00', days: [1], title: 'a'.repeat(500), text: 5 }] }).list[0]; expect(ok.title).toHaveLength(120); expect(ok.text).toBe('');
  });
});

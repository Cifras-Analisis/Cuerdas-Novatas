import { afterEach, describe, expect, it } from 'vitest';
import { tr, trAll, useDict } from '../src/i18n';
import en from '../src/i18n/en.json';
// @ts-expect-error herramienta sin tipos
import { allKeys } from '../tools/textos.mjs';

const marks = (s: string) => [...(s.match(/\{[^}]*\}|\*\*|^- /gm) ?? [])].sort().join(' ');
afterEach(() => useDict('es', null as never));
describe('idiomas', () => {
  it('todo lo que se muestra está en inglés y no sobra nada', async () => {
    const keys = [...(await allKeys() as Map<string, string>).keys()];
    expect(keys.filter((k) => !(k in en))).toEqual([]);
    expect(Object.keys(en).filter((k) => !keys.includes(k))).toEqual([]);
  }, 60000);
  it('conserva notas, variables, negritas y listas', () => {
    expect(Object.entries(en).filter(([k, v]) => marks(k) !== marks(v)).map(([k]) => k)).toEqual([]);
  });
  it('no deja español en la traducción', () => {
    const spanish = /[¿¡«»ñ]|\b(el|los|las|una|con|para|que|del|por|está|más)\b/i;
    const names = ['El cóndor pasa']; // títulos que se conocen en su idioma
    expect(Object.values(en).filter((v) => !names.includes(v) && spanish.test(v))).toEqual([]);
  });
  it('sin diccionario habla español y con él, inglés', () => {
    expect(tr('Tocar')).toBe('Tocar'); expect(tr('Inicio¦marca')).toBe('Inicio'); expect(tr`${3} minutos al día`).toBe('3 minutos al día');
    useDict('en', en);
    expect(tr('Tocar')).toBe('Play'); expect(tr('Inicio¦marca')).toBe('Start'); expect(tr(' Tocar ')).toBe(' Play '); expect(tr`${3} minutos al día`).toBe('3 minutes a day');
    expect(tr('Algo que nadie tradujo¦x')).toBe('Algo que nadie tradujo');
    expect(trAll([{ title: 'Tocar', id: 'Tocar' }], new Set(['title']))).toEqual([{ title: 'Play', id: 'Tocar' }]);
  });
});

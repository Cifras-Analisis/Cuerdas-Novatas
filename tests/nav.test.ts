import { describe, expect, it } from 'vitest';
import { sectionOf, step } from '../src/core/nav';

const walk = (...h: string[]) => h.reduce<string[]>((t, x) => step(t, x), []);
describe('recorrido por la app', () => {
  it('una práctica abierta desde una lección sigue en Lecciones y vuelve a ella', () => {
    const t = walk('lecciones', 'leccion/v3', 'practicar/ejercicio:v3-x');
    expect(sectionOf(t)).toBe('lecciones'); expect(t.at(-2)).toBe('leccion/v3');
    expect(step(t, 'leccion/v3')).toEqual(['lecciones', 'leccion/v3']);
  });
  it('la siguiente lección no se apila', () => expect(walk('lecciones', 'leccion/v3', 'leccion/v4')).toEqual(['lecciones', 'leccion/v4']));
  it('desde Herramientas y el Diario se vuelve a ellos', () => {
    expect(sectionOf(walk('herramientas', 'herramientas/escalas', 'practicar/ejercicio:e'))).toBe('herramientas');
    expect(walk('', 'diario', 'practicar/obra:x').at(-2)).toBe('diario');
  });
  it('desde Inicio cada pantalla cuenta en su sección', () => {
    expect(sectionOf(walk('', 'leccion/v1'))).toBe('lecciones'); expect(sectionOf(walk('', 'practicar/obra:x'))).toBe('tocar'); expect(sectionOf(walk(''))).toBe(''); expect(sectionOf(walk('', 'diario'))).toBe('');
  });
  it('una partitura abierta directamente pertenece a Tocar', () => { expect(walk('practicar/obra:x')).toEqual(['tocar', 'practicar/obra:x']); });
  it('tocar una sección empieza de nuevo', () => expect(walk('lecciones', 'leccion/v3', 'tocar')).toEqual(['tocar']));
  it('leer hojas y corregirlas no devuelve a la cámara', () => expect(walk('tocar', 'foto', 'editar/a', 'practicar/pieza:a')).toEqual(['tocar', 'editar/a', 'practicar/pieza:a']));
});

describe('tutorial', () => {
  it('cuenta en Tocar y, al terminar, no se vuelve a él', () => { expect(sectionOf(walk('', 'tutorial'))).toBe('tocar'); expect(walk('', 'tutorial', 'prueba')).toEqual(['', 'prueba']); });
  it('desde una partitura regresa a ella', () => expect(walk('tocar', 'practicar/a', 'tutorial', 'practicar/a')).toEqual(['tocar', 'practicar/a']));
});

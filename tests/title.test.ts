import { describe, expect, it } from 'vitest';
import { pickCredits, type Line } from '../src/core/title';

const at = (text: string, x0: number, x1: number, y0: number, h: number, conf = 90): Line => ({ text, x0, x1, y0, y1: y0 + h, conf });
describe('título y autor de la hoja', () => {
  it('elige la letra más grande y el autor de la derecha', () => {
    expect(pickCredits([at('Himno a la alegría', 300, 700, 40, 40), at('Sinfonía n.º 9', 400, 600, 90, 20), at('L. van Beethoven (1770-1827)', 760, 980, 100, 18), at('Allegro assai', 40, 180, 130, 22)], 1000)).toEqual({ title: 'Himno a la alegría', composer: 'L. van Beethoven' });
  });
  it('no confunde el tempo, el instrumento ni la página con el título', () => {
    expect(pickCredits([at('Violín', 40, 160, 20, 44), at('Página 3', 850, 980, 20, 30), at('Andante con moto', 40, 300, 130, 34), at('Canción de cuna', 350, 650, 60, 30)], 1000).title).toBe('Canción de cuna');
  });
  it('une un título de dos renglones', () => expect(pickCredits([at('Tema y variaciones', 300, 700, 40, 30), at('sobre un aire popular', 290, 710, 76, 29)], 1000).title).toBe('Tema y variaciones sobre un aire popular'));
  it('si todo tiene la misma letra, el título es el primero', () => expect(pickCredits([at('Minuet in G Major', 420, 580, 40, 12), at('Notebooks for Anna Magdalena Bach', 350, 650, 52, 12), at('Christian Petzold', 800, 940, 63, 12), at('Allegro', 100, 170, 82, 12)], 1000)).toEqual({ title: 'Minuet in G Major', composer: 'Christian Petzold' }));
  it('sin nada legible no inventa', () => expect(pickCredits([at('||~ _', 0, 900, 10, 60), at('J', 1, 5, 4, 20), at('xk qz', 100, 300, 20, 50, 30)], 1000)).toEqual({ title: '', composer: '' }));
  it('quita «Música de» y deja los arreglistas fuera', () => expect(pickCredits([at('Cielito lindo', 350, 650, 40, 40), at('Arr. Juan Pérez', 800, 980, 80, 18), at('Música de Quirino Mendoza', 740, 980, 104, 18)], 1000).composer).toBe('Quirino Mendoza'));
});

import { tr } from '../i18n';
// Series de acordes de canciones conocidas, sin letra ni melodía: sirven para acompañar, cambiar de tono y practicar.
// Están en el tono de la grabación o en su versión sencilla de guitarra; una transcripción puede variar en detalles.
export interface Progression { id: string; title: string; artist: string; group: 'español' | 'internacional'; parts: [string, string][]; pattern: string; bpm: number; note?: string }
const p = (id: string, title: string, artist: string, group: Progression['group'], bpm: number, pattern: string, parts: [string, string][], note?: string): Progression => ({ id, title, artist, group, bpm, pattern, parts, note });
const ROCK = 'D-DU-UDU', RECTO = 'DDDDDDDD', LENTO = 'D---D-DU', VALS = 'B-d-d-', SEIS = 'B-dUdU';
export const PROGRESSIONS: Progression[] = [
  p('musica-ligera', 'De música ligera', 'Soda Stereo', 'español', 124, RECTO, [[tr('Toda la canción'), 'Bm G D A']]),
  p('flaca', 'Flaca', 'Andrés Calamaro', 'español', 92, ROCK, [[tr('Entrada y estrofa'), 'G B7 Em C']]),
  p('lamento-boliviano', 'Lamento boliviano', 'Enanitos Verdes', 'español', 96, ROCK, [[tr('Estrofa'), 'Em Bm Am Em']], tr('Al cerrar la frase, el último Em pasa a B7.')),
  p('chica', 'Devuélveme a mi chica', 'Hombres G', 'español', 160, RECTO, [[tr('Estrofa'), 'Dm Am Dm Am'], [tr('Coro'), 'Bb F Bb F Bb F G C']]),
  p('eres', 'Eres', 'Café Tacvba', 'español', 76, LENTO, [[tr('Estrofa'), 'Am C E E7']]),
  p('rayando', 'Rayando el sol', 'Maná', 'español', 80, ROCK, [[tr('Entrada y coro'), 'G D Em C']]),
  p('sone', 'Soñé', 'Zoé', 'español', 84, ROCK, [[tr('Entrada y estrofa'), 'F#m Bm A D']]),
  p('tren-sur', 'Tren al sur', 'Los Prisioneros', 'español', 120, ROCK, [[tr('Estrofa'), 'Am F Am F'], [tr('Coro'), 'Em F G G']]),
  p('bamba', 'La bamba', tr('Tradicional veracruzana'), 'español', 144, 'D-DU-UD-', [[tr('Toda la canción'), 'C F G F']]),
  p('despacito', 'Despacito', 'Luis Fonsi', 'español', 88, 'D--D--D-', [[tr('Toda la canción'), 'Bm G D A']]),
  p('stand-by-me', 'Stand by Me', 'Ben E. King', 'internacional', 118, ROCK, [[tr('Toda la canción'), 'A A F#m F#m D E A A']]),
  p('let-it-be', 'Let It Be', 'The Beatles', 'internacional', 72, LENTO, [[tr('Estrofa'), 'C G Am F C G F C']]),
  p('twist', 'Twist and Shout', 'The Beatles', 'internacional', 124, ROCK, [[tr('Toda la canción'), 'D G A A']]),
  p('heavens-door', 'Knockin’ on Heaven’s Door', 'Bob Dylan', 'internacional', 70, ROCK, [[tr('Toda la canción'), 'G D Am Am G D C C']]),
  p('no-woman', 'No Woman, No Cry', 'Bob Marley', 'internacional', 78, 'D-DU-UDU', [[tr('Estrofa'), 'C G Am F']], tr('En la grabación el segundo acorde lleva el bajo en B: C, G/B, Am, F.')),
  p('hotel', 'Hotel California', 'Eagles', 'internacional', 74, ROCK, [[tr('Estrofa'), 'Bm F# A E G D Em F#']]),
  p('zombie', 'Zombie', 'The Cranberries', 'internacional', 84, RECTO, [[tr('Toda la canción'), 'Em C G D']]),
  p('creep', 'Creep', 'Radiohead', 'internacional', 92, ROCK, [[tr('Toda la canción'), 'G G B B C C Cm Cm']]),
  p('sweet-child', 'Sweet Child o’ Mine', 'Guns N’ Roses', 'internacional', 125, ROCK, [[tr('Estrofa'), 'D D C C G G D D']]),
  p('perfect', 'Perfect', 'Ed Sheeran', 'internacional', 64, SEIS, [[tr('Estrofa'), 'G Em C D']], tr('Va en 6/8. En la grabación suena un semitono más arriba.')),
  p('someone', 'Someone Like You', 'Adele', 'internacional', 67, LENTO, [[tr('Estrofa'), 'A E F#m D']]),
  p('sol-naciente', 'The House of the Rising Sun', tr('Tradicional'), 'internacional', 80, SEIS, [[tr('Estrofa'), 'Am C D F Am C E E']]),
  p('vals', tr('Serie para un vals'), tr('Ejercicio'), 'internacional', 112, VALS, [[tr('Completa'), 'G Em C D G Em Am D']]),
];

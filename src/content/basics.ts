// Curso corto para los instrumentos que no tienen uno propio. Las notas salen de su afinación.
import { strums, type Instrument } from '../core/instruments';
import { mod } from '../core/music';
import { low as lower, tr } from '../i18n';
import { moreFor } from './more';
import { tok } from './tok';

export { tok };
import type { Course, LessonDef, Step } from './lessons';

const show = (l: number[]) => l.map((m) => `{${tok(m)}}`).join(', ');
const line = (l: number[], fifths = 0) => l.map((m) => tok(m, fifths)).join(' ');
const there = (l: number[]) => [...l, ...l.slice(0, -1).reverse()];
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12];

/** Escala mayor cómoda: desde una cuerda al aire en los de arco, y la de do más grave en los demás. */
export function homeScale(ins: Instrument): { notes: number[]; fifths: number; name: string } {
  const root = ins.family === 'arco' ? ins.strings[ins.id === 'contrabajo' ? 1 : 0] : ins.strings.length ? (() => { let r = Math.min(...ins.strings); while (mod(r, 12) !== 0) r++; return r; })() : 60;
  const fifths = ({ 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 5: -1 } as Record<number, number>)[mod(root, 12)] ?? 0;
  return { notes: MAJOR.map((x) => root + x), fifths, name: tok(root, fifths) };
}
/** Primeras notas naturales de una cuerda, sin mover la mano. */
export const firstNotes = (open: number, arco: boolean) => arco ? [open, open + 2, open + 4, open + 5] : Array.from({ length: 5 }, (_, i) => open + i).filter((m) => [0, 2, 4, 5, 7, 9, 11].includes(mod(m, 12)));

const HOLD: Record<string, { text: string; list: string[] }> = {
  viola: { text: 'Se sostiene como un violín, un poco más abierta: es más grande y pesa más. Apoya la mandíbula sin apretar y deja que el brazo izquierdo cuelgue por debajo.', list: ['El hombro izquierdo está abajo.', 'Puedo girar la cabeza sin que la viola se caiga.', 'El pulgar izquierdo toca el mástil sin apretarlo.', 'El meñique derecho está curvo sobre la vara.'] },
  violonchelo: { text: 'Siéntate en el borde de la silla con los pies en el suelo. La pica sostiene el peso, el borde superior descansa en el pecho y las rodillas solo acompañan.', list: ['Mi espalda está recta y suelta.', 'La cuarta clavija queda detrás de mi oreja izquierda.', 'El pulgar izquierdo queda detrás del dedo 2.', 'El arco cruza las cuerdas en ángulo recto.'] },
  contrabajo: { text: 'De pie o en una banqueta alta. Ajusta la pica para que la cejuela quede a la altura de tu frente. El instrumento se apoya en tu cadera: la mano izquierda no lo carga.', list: ['Se sostiene sin que use la mano izquierda.', 'Mis hombros están abajo.', 'Uso los dedos 1, 2 y 4: el 3 ayuda al 4.', 'El arco o los dedos atacan cerca del final del diapasón.'] },
  bajo: { text: 'El cuerpo del bajo descansa en tu muslo o cuelga de la correa a la misma altura. El pulgar derecho se apoya en la pastilla o en la cuerda más grave, y alternas índice y medio.', list: ['La muñeca izquierda está casi recta.', 'Piso justo detrás del traste, sin apretar de más.', 'Alterno índice y medio.', 'Apago con la izquierda las cuerdas que no uso.'] },
  ukelele: { text: 'Sujétalo contra el pecho con el antebrazo derecho. La cuarta cuerda es aguda, no grave: por eso suena tan ligero. Rasguea con la uña del índice sobre el final del mástil.', list: ['Lo sostengo sin la mano izquierda.', 'La muñeca derecha está suelta.', 'Piso con la punta de los dedos.', 'Las cuatro cuerdas suenan limpias.'] },
  tiple: { text: 'Tiene cuatro órdenes de tres cuerdas. Cada orden se pisa y se toca como una sola cuerda. Apóyalo en el muslo y deja la muñeca derecha suelta para rasgar.', list: ['Piso las tres cuerdas del orden a la vez.', 'La muñeca derecha gira, el brazo casi no se mueve.', 'Cada orden suena sin zumbar.', 'Los hombros están abajo.'] },
  cuatro: { text: 'Se apoya en el pecho y el antebrazo derecho. La primera cuerda es más grave que la segunda: así se afina el cuatro llanero. La derecha rasga con todos los dedos.', list: ['Lo sostengo sin la mano izquierda.', 'La muñeca derecha está suelta.', 'Piso cerca del traste.', 'Las cuatro cuerdas suenan limpias.'] },
  mandolina: { text: 'Tiene cuatro pares de cuerdas y se afina como el violín. La púa ataca las dos cuerdas del par a la vez, hacia abajo y hacia arriba.', list: ['Sujeto la púa sin apretar.', 'Las dos cuerdas del par suenan iguales.', 'Piso justo detrás del traste.', 'La muñeca derecha está suelta.'] },
};

export function basicCourse(ins: Instrument): Course {
  const id = (k: string) => `${ins.id}-${k}`, n = lower(ins.name), end: LessonDef = { id: id('sigue'), title: 'Qué sigue', goal: 'Armar una rutina diaria que funcione.', steps: [
    { t: 'texto', title: 'Quince minutos bien usados', text: tr`- Tres minutos de afinación y notas largas.\n- Cuatro minutos de escala, despacio.\n- Seis minutos de una canción: elige una parte A, B, C o D y repítela.\n- Dos minutos de oído.\n\nEn **Tocar** hay partituras que la app acomoda a tu ${n}.` },
    { t: 'cancion', title: 'Para seguir', song: 'gracia' } ] };
  if (ins.family === 'voz') return { id: ins.id, title: 'Canto desde cero', text: 'Respirar, afinar, conocer tu alcance y cantar canciones.', units: [{ title: 'Tu voz', lessons: [
    { id: id('respira'), title: 'Respirar para cantar', goal: 'Sostener el aire sin tensar el cuello.', steps: [{ t: 'texto', title: 'El aire baja', text: 'Pon una mano en el abdomen y otra en el pecho. Al tomar aire se mueve la de abajo. Los hombros no suben.\n\nSuelta el aire con una **s** larga y pareja. Busca llegar a veinte segundos sin que tiemble.' }, { t: 'lista', items: ['Los hombros se quedan quietos.', 'La mandíbula está suelta.', 'Solté una s pareja de quince segundos.', 'No me falta aire al final.'] }] },
    { id: id('alcance'), title: 'Hasta dónde llega tu voz', goal: 'Conocer tu nota más grave y la más aguda.', steps: [{ t: 'voz' }, { t: 'pregunta', q: 'Una nota aguda sale solo si aprietas la garganta. ¿Qué haces?', options: ['Bajar el tono de la canción', 'Cantar más fuerte', 'Repetirla hasta que salga'], ok: 0, why: 'La voz crece con el tiempo y sin dolor. Mientras tanto, se baja el tono.' }] },
    { id: id('iguala'), title: 'Igualar una nota', goal: 'Escuchar una nota y cantarla afinada.', steps: [{ t: 'texto', title: 'Primero escucha', text: 'Oye la nota, cántala por dentro y solo después en voz alta. Vale en la octava que te quede cómoda.' }, { t: 'tocar', notes: 'C4 E4 G4 E4 C4' }] },
    { id: id('cinco'), title: 'Cinco notas', goal: 'Subir y bajar por grados.', steps: [{ t: 'tocar', title: 'Con «na»', notes: 'C4 D4 E4 F4 G4 F4 E4 D4 C4' }, { t: 'tocar', title: 'Un tono más arriba', notes: 'D4 E4 F#4 G4 A4 G4 F#4 E4 D4', fifths: 2 }] },
    { id: id('cancion'), title: 'Tu primera canción', goal: 'Cantar una melodía sin perder el tono.', steps: [{ t: 'cancion', title: 'Himno a la alegría', song: 'alegria' }] }] }, ...moreFor(ins), { title: 'Para seguir', lessons: [end] }] };

  const arco = ins.family === 'arco', low = [...ins.strings].sort((a, b) => a - b), sc = homeScale(ins), hold = HOLD[ins.id];
  const others = [2, 1].map((k) => ins.strings[Math.min(k, ins.strings.length - 1)]).filter((m) => tok(m) !== tok(low[0])).map((m) => `{${tok(m)}}`);
  const byString = (k: number): Step => ({ t: 'tocar', title: tr`En la cuerda {${tok(ins.strings[k])}}`, notes: line(there(firstNotes(ins.strings[k], arco)), arco ? 2 : 0), fifths: arco ? 2 : 0 });
  const chords: LessonDef[] = strums(ins) ? [
    { id: id('acorde'), title: 'Tu primer acorde', goal: 'Lograr un C que suene limpio.', steps: [{ t: 'texto', title: 'Leer el dibujo', text: 'Cada línea vertical es una cuerda, de la más cercana a tu cara a la más lejana. El punto dice dónde pisar y su número, con qué dedo. Un 0 arriba es cuerda al aire.', chords: ['C'] }, { t: 'acorde', chords: ['C'] }] },
    { id: id('cambios'), title: 'Cambiar de acorde', goal: 'Pasar entre C, Am, F y G7.', steps: [{ t: 'acorde', chords: ['C', 'Am', 'C', 'Am'] }, { t: 'acorde', chords: ['F', 'G7', 'C'] }, { t: 'rasgueo', title: 'Un golpe por tiempo', chords: ['C', 'Am', 'F', 'G7'], pattern: 'D-D-D-D-', bpm: 66 }] },
    { id: id('ritmo'), title: 'Abajo y arriba', goal: 'Mantener la mano en movimiento.', steps: [{ t: 'texto', title: 'La mano no se detiene', text: 'La derecha baja en cada tiempo y sube entre ellos, aunque a veces pase sin tocar.' }, { t: 'rasgueo', chords: ['C', 'G7'], pattern: 'DUDUDUDU', bpm: 66 }, { t: 'rasgueo', title: 'El más usado', chords: ['C', 'Am', 'F', 'G7'], pattern: 'D-DU-UDU', bpm: 72 }] }] : [];
  return { id: ins.id, title: tr`${ins.name} desde cero`, text: ins.family === 'arco' ? 'Postura, arco, primeras notas, expresión y canciones.' : ins.id === 'bajo' ? 'Postura, primeras notas, ritmo y líneas propias.' : 'Postura, primeras notas, acordes, ritmos y canciones.', units: [
    { title: 'Primeros sonidos', lessons: [
      { id: id('conoce'), title: tr`Conoce tu ${n}`, goal: 'Sostenerlo sin tensión y nombrar sus cuerdas.', steps: [
        { t: 'texto', title: 'Cómo se sostiene', text: hold.text }, { t: 'lista', items: hold.list },
        { t: 'texto', title: 'Las cuerdas', text: tr`Al aire suenan ${show(ins.strings)}, en el orden en que las tienes en la mano.` },
        { t: 'pregunta', q: '¿Cuál es la cuerda más grave?', options: [`{${tok(low[0])}}`, ...others], ok: 0, why: tr`La más grave es {${tok(low[0])}}.` }] },
      { id: id('afinar'), title: 'Afinar', goal: 'Dejar cada cuerda en su nota.', steps: [{ t: 'texto', title: 'Siempre antes de tocar', text: 'Toca una cuerda y mira la aguja. Si queda a la izquierda está baja: tensa. Si queda a la derecha está alta: afloja un poco y vuelve a subir.' }, { t: 'afinar' }] },
      { id: id('aire'), title: 'Las cuerdas al aire', goal: 'Sacar un sonido parejo en cada cuerda.', steps: [{ t: 'tocar', title: 'Una por una', notes: line(there(ins.strings)) }, ...(arco ? [{ t: 'larga', title: 'Un arco entero', text: 'Mismo peso y misma velocidad de talón a punta.', note: tok(ins.strings[1]), seconds: 4 } as Step] : [])] }] },
    { title: 'Primeras notas', lessons: [
      { id: id('dedos'), title: 'Los primeros dedos', goal: 'Tocar cuatro notas en una cuerda.', steps: [{ t: 'texto', title: 'Color y número', text: tr`En el diapasón de la pantalla, el número dentro de cada círculo dice con qué dedo se toca. El borde numera los ${arco ? tr('semitonos') : tr('trastes')}.` }, byString(1), byString(2)] },
      { id: id('escala'), title: tr`Escala de {${sc.name}} mayor`, goal: 'Recorrer ocho notas seguidas.', steps: [{ t: 'tocar', title: 'Hacia arriba', notes: line(sc.notes, sc.fifths), fifths: sc.fifths }, { t: 'tocar', title: 'Y de vuelta', notes: line([...sc.notes].reverse(), sc.fifths), fifths: sc.fifths }] },
      { id: id('cancion'), title: 'Tu primera canción', goal: 'Tocar Estrellita de principio a fin.', steps: [{ t: 'texto', title: 'Por partes', text: 'Pulsa **Repetir** y practica solo la parte A hasta que salga. Después súmale la B.' }, { t: 'cancion', title: 'Estrellita', song: 'estrellita' }] },
      { id: id('leer'), title: 'Leer dos melodías', goal: 'Leer una canción sin copiar los dedos.', steps: [{ t: 'cancion', title: 'María tenía un corderito', song: 'corderito' }, { t: 'cancion', title: 'Himno a la alegría', song: 'alegria' }] }] },
    ...(chords.length ? [{ title: 'Acordes', lessons: chords }] : []), ...moreFor(ins),
    { title: 'Para seguir', lessons: [end] }] };
}

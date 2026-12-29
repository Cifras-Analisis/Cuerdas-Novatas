// Cursos. El texto usa **negrita** y líneas que empiezan con «- » para listas. {D4} escribe la nota con el sistema de nombres elegido.
import type { SongDef } from '../core/dsl';
import { INSTRUMENTS } from '../core/instruments';
import { basicCourse } from './basics';
import { moreFor, MORE_THEORY } from './more';
import { trAll } from '../i18n';

export type Step = { title?: string; text?: string } & (
  | { t: 'texto'; fig?: string; /** diagrama de ejemplo, sin comprobar */ chords?: string[]; /** tablatura de ejemplo */ tab?: string }
  | { t: 'lista'; items: string[]; fig?: string }
  | { t: 'pregunta'; q: string; options: string[]; ok: number; why: string; fig?: string; tab?: string; score?: Partial<SongDef> & { notes: string } }
  | { t: 'tocar'; notes: string; fifths?: number }
  | { t: 'larga'; note: string; seconds: number }
  | { t: 'partitura'; def: Partial<SongDef> & { notes: string } }
  | { t: 'ejercicio'; def: Partial<SongDef> & { notes: string; title: string } }
  | { t: 'cancion'; song: string }
  | { t: 'acorde'; chords: string[] }
  | { t: 'rasgueo'; chords: string[]; pattern: string; bpm: number }
  | { t: 'afinar' }
  /** acordes de una tonalidad y series habituales */
  | { t: 'familia'; key: string }
  | { t: 'tonica'; need: number }
  | { t: 'armoniza'; song: string; options: string[]; solution: string[] }
  | { t: 'improvisa'; base: string; root: string; scale: string; frets: [number, number]; pattern: string; bpm: number; bars?: number }
  | { t: 'voz' }
  /** cambiar de tono unos acordes, sin medir la voz */
  | { t: 'transporta'; song: string; pattern: string; bpm: number }
  /** herramienta completa: voz, canción y tono recomendado */
  | { t: 'tono'; song: string; span: [number, number]; pattern: string; bpm: number }
);
export interface LessonDef { id: string; title: string; goal: string; steps: Step[] }
export interface Unit { title: string; lessons: LessonDef[] }
export interface Course { id: string; title: string; text: string; units: Unit[] }

const violin: Course = {
  id: 'violin', title: 'Violín desde cero', text: 'De sostener el instrumento a tocar en tercera posición.', units: [
    { title: 'Primeros sonidos', lessons: [
      { id: 'v1', title: 'Conoce tu violín', goal: 'Nombrar las partes que vas a usar todos los días.', steps: [
        { t: 'texto', title: 'Las partes', fig: 'violin', text: 'El sonido nace en la cuerda, pasa por el **puente** y llega a la caja. Las cuerdas, de la más grave a la más aguda, son {G3}, {D4}, {A4} y {E5}.\n\nEn el **diapasón** no hay trastes: la afinación depende de dónde caiga cada dedo. Por eso la app te muestra siempre si estás alto o bajo.' },
        { t: 'texto', title: 'El arco', fig: 'arco', text: 'Se sostiene por el **talón** y termina en la **punta**. Antes de tocar, gira el tornillo hasta que entre la vara y las cerdas quepa más o menos un lápiz. Al guardar el violín, afloja las cerdas.\n\nPasa la resina tres o cuatro veces de talón a punta. No toques las cerdas con los dedos: la grasa hace que resbalen.' },
        { t: 'pregunta', q: '¿Cuál es la cuerda más aguda?', options: ['{G3}', '{D4}', '{A4}', '{E5}'], ok: 3, why: 'La {E5} es la más delgada y la más aguda. Queda del lado derecho cuando tienes el violín en el hombro.' },
        { t: 'pregunta', q: '¿Qué haces con el arco al terminar de tocar?', options: ['Aflojar las cerdas', 'Tensarlo más', 'Limpiar las cerdas con alcohol'], ok: 0, why: 'Si queda tenso, la vara pierde su curva con el tiempo.' } ] },
      { id: 'v2', title: 'Cómo sostener el violín', goal: 'Sostenerlo sin apretar el cuello ni subir el hombro.', steps: [
        { t: 'texto', title: 'Párate cómodo', text: 'Pies separados al ancho de las caderas y rodillas sueltas. Deja caer los hombros. El violín viene hacia ti: no agaches la cabeza para buscarlo.' },
        { t: 'lista', title: 'Paso a paso', text: 'Marca cada punto cuando lo sientas cómodo. Un espejo ayuda mucho.', items: ['El violín descansa sobre la clavícula izquierda, no sobre el pecho.', 'La mandíbula cae en la barbada con el peso de la cabeza, sin apretar.', 'El clavijero apunta un poco a la izquierda y queda casi horizontal.', 'Puedo soltar la mano izquierda tres segundos sin que se caiga.', 'Mis hombros están a la misma altura.'] },
        { t: 'texto', title: 'Si duele, para', text: 'Un poco de cansancio es normal. Dolor en el cuello, la muñeca o el hombro no lo es. Practica en ratos de cinco a diez minutos y descansa. Si no logras sostenerlo sin levantar el hombro, prueba una almohadilla más alta o pide ayuda a un profesor.' } ] },
      { id: 'v3', title: 'La mano del arco', goal: 'Tomar el arco con la mano suelta y curva.', steps: [
        { t: 'texto', title: 'Cada dedo tiene un oficio', fig: 'mano-arco', text: 'El **pulgar** va doblado, entre la nuez y la vara. El **medio** queda frente al pulgar. El **índice** descansa sobre la vara y da el peso. El **anular** cubre la nuez. El **meñique** se apoya curvo encima y equilibra.' },
        { t: 'lista', title: 'Prueba sin violín', text: 'Hazlo primero con un lápiz.', items: ['Mi pulgar está doblado hacia afuera.', 'El meñique está curvo, apoyado con la punta.', 'Los nudillos no están blancos: no aprieto.', 'Puedo doblar y estirar los dedos sin perder el agarre.', 'Muevo el arco como un limpiaparabrisas sin que se caiga.'] },
        { t: 'pregunta', q: '¿Qué dedo da más peso al arco?', options: ['Meñique', 'Índice', 'Pulgar'], ok: 1, why: 'El peso del brazo llega a la cuerda por el índice. El meñique hace contrapeso cerca del talón.' } ] },
      { id: 'v4', title: 'Afinar el violín', goal: 'Dejar las cuatro cuerdas en su nota.', steps: [
        { t: 'texto', title: 'Primero la {A4}', text: 'Se afina siempre empezando por {A4} y luego {D4}, {G3} y {E5}.\n\n- Si estás lejos de la nota, usa la **clavija**: gírala muy poco, empujándola hacia adentro mientras giras.\n- Si estás cerca, usa el **microafinador** del cordal.\n- Llega a la nota desde abajo: se mantiene mejor.\n\nLa {E5} se rompe con facilidad. Gírala despacio y nunca pases de la nota.' },
        { t: 'afinar', title: 'Afina ahora' },
        { t: 'pregunta', q: 'La app dice «↓ Baja». ¿Qué haces?', options: ['Tensar la cuerda', 'Aflojar la cuerda'], ok: 0, why: 'Más tensión da un sonido más agudo.' } ] },
      { id: 'v5', title: 'Las cuerdas al aire', goal: 'Sacar un sonido parejo en cada cuerda.', steps: [
        { t: 'texto', title: 'Un codo para cada cuerda', fig: 'codo', text: 'El arco cambia de cuerda porque el codo sube o baja. Para {G3} el codo está alto. Para {E5} queda cerca del cuerpo.\n\nPon el arco a mitad de camino entre el puente y el diapasón y muévelo despacio, sin empujar.' },
        { t: 'tocar', title: 'Cuerda por cuerda', text: 'Pulsa «Escúchame» y toca cada cuerda al aire con el arco.', notes: 'A4 D4 G3 D4 A4 E5 A4' },
        { t: 'ejercicio', title: 'Con la partitura', text: 'Ahora con pulso. Cada nota dura dos tiempos. Usa medio arco.', def: { title: 'Cuerdas al aire', fifths: 2, tempo: 66, notes: 'A4h A4 | D4h D4 | G3h G3 | D4h D4 | A4h A4 | E5h E5 | A4h D4 | A4w |' } } ] },
      { id: 'v6', title: 'Arco recto', goal: 'Mantener una nota limpia durante cinco segundos.', steps: [
        { t: 'texto', title: 'Paralelo al puente', fig: 'recto', text: 'El arco debe ir siempre paralelo al puente. Si se tuerce, resbala hacia el diapasón y el sonido se pierde.\n\nEl movimiento sale del **codo**: el antebrazo abre y cierra como una puerta. Mírate en un espejo desde el lado del clavijero.' },
        { t: 'texto', title: 'Tres cosas hacen el sonido', fig: 'contacto', text: '- **Velocidad**: cuánto arco usas por segundo.\n- **Peso**: cuánto descansa el brazo sobre la cuerda.\n- **Punto de contacto**: qué tan cerca del puente estás.\n\nSi suena a silbido, falta peso o sobra velocidad. Si rasca, sobra peso o falta velocidad.' },
        { t: 'larga', title: 'Cinco segundos en {D4}', text: 'Usa todo el arco, de talón a punta. La nota debe quedar en la zona verde sin cortarse.', note: 'D4', seconds: 5 },
        { t: 'larga', title: 'Y en {A4}', note: 'A4', seconds: 5 } ] } ] },
    { title: 'Primeros dedos', lessons: [
      { id: 'v7', title: 'Los números de los dedos', goal: 'Saber qué dedo indica cada número y color.', steps: [
        { t: 'texto', title: 'Del 1 al 4', fig: 'mano-izq', text: 'El **1** es el índice, el **2** el medio, el **3** el anular y el **4** el meñique. El **0** es la cuerda al aire. El pulgar no lleva número.\n\nEn la app cada dedo tiene siempre el mismo color. El número dentro del punto es el dedo. Los números del borde del diapasón cuentan semitonos desde la cuerda al aire, como si hubiera trastes.' },
        { t: 'texto', title: 'Las cintas guía', text: 'Muchos principiantes ponen cintas delgadas en el diapasón. Las líneas doradas de la app están donde irían esas cintas: semitonos 2, 4, 5 y 7.\n\nEn un violín de tamaño completo quedan más o menos a 3,5 cm, 6,7 cm, 8,2 cm y 10,9 cm de la cejuela. Ponlas mientras miras el afinador, porque cada violín es distinto.' },
        { t: 'pregunta', q: '¿Qué dedo es el 3?', options: ['Medio', 'Anular', 'Meñique'], ok: 1, why: 'El índice es el 1, así que el anular es el 3.' },
        { t: 'lista', title: 'La mano izquierda', items: ['La muñeca está recta, no apoyada contra el violín.', 'El pulgar toca el mástil sin apretar, frente al primer dedo.', 'Los dedos caen curvos, sobre la punta.', 'Mis uñas están cortas.', 'Entre el pulgar y el índice queda un espacio.'] } ] },
      { id: 'v8', title: 'Primer dedo', goal: 'Tocar {E4} y {B4} afinados.', steps: [
        { t: 'texto', title: 'Un tono sobre la cuerda al aire', text: 'El dedo 1 cae en el semitono 2. En la cuerda {D4} da {E4}. En la cuerda {A4} da {B4}.\n\nBaja el dedo de una vez, con firmeza y sin deslizarlo. Escucha antes de corregir.' },
        { t: 'tocar', title: 'En la cuerda {D4}', notes: 'D4 E4 D4 E4 D4', fifths: 2 }, { t: 'tocar', title: 'En la cuerda {A4}', notes: 'A4 B4 A4 B4 A4', fifths: 2 },
        { t: 'ejercicio', text: 'Mantén el dedo 1 cerca de la cuerda cuando no lo uses.', def: { title: 'Primer dedo', fifths: 2, tempo: 72, notes: 'D4q D4 E4 E4 | D4 E4 D4h | A4q A4 B4 B4 | A4 B4 A4h | D4q E4 A4 B4 | A4 B4 E4 D4 | E4 E4 B4 B4 | A4h D4 |' } } ] },
      { id: 'v9', title: 'Segundo dedo', goal: 'Tocar {F#4} y {C#5} con el dedo alto.', steps: [
        { t: 'texto', title: 'Segundo dedo alto', text: 'Cae en el semitono 4, a un tono del primero: entre los dos dedos debe quedar espacio. En la cuerda {D4} da {F#4} y en la cuerda {A4} da {C#5}.\n\nCuando pongas el 2, deja el 1 en su sitio. Así la mano conserva la forma.' },
        { t: 'tocar', title: 'Sube y baja en {D4}', notes: 'D4 E4 F#4 E4 D4', fifths: 2 }, { t: 'tocar', title: 'Sube y baja en {A4}', notes: 'A4 B4 C#5 B4 A4', fifths: 2 },
        { t: 'ejercicio', def: { title: 'Tres notas', fifths: 2, tempo: 76, notes: 'D4q E4 F#4 E4 | D4 F#4 D4h | F#4q F#4 E4 E4 | D4w | A4q B4 C#5 B4 | A4 C#5 A4h | C#5q C#5 B4 B4 | A4w |' } } ] },
      { id: 'v10', title: 'Tercer dedo', goal: 'Tocar {G4} y {D5} y comprobarlos con las cuerdas al aire.', steps: [
        { t: 'texto', title: 'Pegado al segundo', text: 'El dedo 3 cae en el semitono 5, justo al lado del 2: las yemas se tocan. Da {G4} en la cuerda {D4} y {D5} en la cuerda {A4}.\n\nEsas notas son la **octava** de la cuerda vecina más grave. Si están afinadas, la cuerda al aire vibra sola y el sonido se abre.' },
        { t: 'tocar', title: 'Comprueba con la octava', text: 'Toca la cuerda al aire y luego su octava.', notes: 'G3 G4 G3 G4 D4 D5 D4 D5', fifths: 1 },
        { t: 'tocar', title: 'Los cuatro sonidos de {D4}', notes: 'D4 E4 F#4 G4 F#4 E4 D4', fifths: 2 },
        { t: 'larga', title: 'Haz vibrar la octava', text: 'Busca el punto exacto donde el violín suena más.', note: 'D5', seconds: 4 } ] },
      { id: 'v11', title: 'Escala de {D4} mayor', goal: 'Tocar tu primera escala completa.', steps: [
        { t: 'texto', title: 'Ocho notas, dos cuerdas', text: 'La escala usa los mismos dedos en las dos cuerdas: 0, 1, 2 y 3 en {D4}, y otra vez 0, 1, 2 y 3 en {A4}.\n\nTodas las notas están a un tono, salvo entre {F#4} y {G4}, y entre {C#5} y {D5}, que están a medio tono. Ahí los dedos 2 y 3 se tocan.' },
        { t: 'partitura', title: 'Así se escribe', text: 'La armadura tiene dos sostenidos: {F#4} y {C#5}. Por eso no llevan el signo al lado.', def: { fifths: 2, notes: 'D4q E4 F#4 G4 | A4 B4 C#5 D5 |' } },
        { t: 'tocar', title: 'Sin pulso', notes: 'D4 E4 F#4 G4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 E4 D4', fifths: 2 },
        { t: 'ejercicio', title: 'Con pulso', def: { title: 'Escala de re mayor', fifths: 2, tempo: 72, notes: 'D4q E4 F#4 G4 | A4 B4 C#5 D5 | D5 C#5 B4 A4 | G4 F#4 E4 D4 | D4q F#4 A4 D5 | A4 F#4 D4h |' } } ] },
      { id: 'v12', title: 'Tu primera canción', goal: 'Tocar Estrellita de principio a fin.', steps: [
        { t: 'texto', title: 'Practica por partes', text: 'La canción tiene la forma A, B, A. Aprende primero los cuatro primeros compases.\n\nEmpieza al 60 % de velocidad y con «Escucharme» activado. Cuando aciertes el 85 % de las notas, sube un poco.' },
        { t: 'tocar', title: 'El salto del comienzo', text: 'De {D4} a {A4} solo cambia la cuerda: baja un poco el codo.', notes: 'D4 D4 A4 A4 B4 B4 A4', fifths: 2 },
        { t: 'cancion', title: 'Estrellita', song: 'estrellita' } ] } ] },
    { title: 'Leer y contar', lessons: [
      { id: 'v13', title: 'Las notas en el pentagrama', goal: 'Reconocer las notas de las cuerdas {D4} y {A4}.', steps: [
        { t: 'partitura', title: 'De línea a espacio', text: 'Cada línea y cada espacio es una nota. Al subir un lugar, subes una letra. {D4} va justo debajo de la primera línea y {A4} en el segundo espacio.', def: { fifths: 2, notes: 'D4q E4 F#4 G4 | A4 B4 C#5 D5 |' } },
        { t: 'pregunta', q: '¿Qué nota es?', options: ['{E4}', '{G4}', '{B4}'], ok: 1, why: 'Está en la segunda línea, la que rodea la clave de sol: {G4}, dedo 3 en la cuerda {D4}.', score: { notes: 'G4w |' } },
        { t: 'pregunta', q: '¿Y esta?', options: ['{A4}', '{C5}', '{B4}'], ok: 2, why: 'La tercera línea es {B4}, dedo 1 en la cuerda {A4}.', score: { notes: 'B4w |' } },
        { t: 'pregunta', q: '¿Con qué dedo se toca?', options: ['0', '1', '2'], ok: 1, why: 'Es {E4}, en la primera línea: dedo 1 en la cuerda {D4}.', score: { notes: 'E4w |' } },
        { t: 'texto', title: 'Sigue practicando', text: 'En Herramientas hay un ejercicio de **lectura** que responde al sonido de tu violín. Dos minutos diarios bastan.' } ] },
      { id: 'v14', title: 'Cuánto dura cada nota', goal: 'Distinguir redondas, blancas, negras y corcheas.', steps: [
        { t: 'partitura', title: 'La mitad de la mitad', text: 'La **redonda** dura cuatro tiempos, la **blanca** dos, la **negra** uno y la **corchea** medio. Dos corcheas caben en una negra.', def: { fifths: 2, notes: 'A4w | A4h A4 | A4q A4 A4 A4 | A4e A4 A4 A4 A4 A4 A4 A4 |' } },
        { t: 'texto', title: 'Cuánto arco usar', text: 'La duración también se reparte en el arco. Si una redonda usa todo el arco, la blanca usa la mitad y la negra un cuarto. Así el sonido queda parejo.' },
        { t: 'ejercicio', def: { title: 'Las cuatro figuras', fifths: 2, tempo: 72, notes: 'A4w | A4h A4 | A4q A4 A4 A4 | A4e A4 A4 A4 A4q A4 | D4h D4 | D4q D4 D4e D4 D4q | E4q F#4 E4 F#4 | D4w |' } },
        { t: 'pregunta', q: '¿Cuántas corcheas caben en una blanca?', options: ['2', '4', '8'], ok: 1, why: 'La blanca dura dos tiempos y en cada tiempo caben dos corcheas.' } ] },
      { id: 'v15', title: 'Dos melodías conocidas', goal: 'Leer una canción sin copiar los dedos.', steps: [
        { t: 'texto', title: 'Lee antes de tocar', text: 'Mira la armadura, el compás y la nota más aguda. Canta la melodía o dila con ritmo. Después toma el violín.' },
        { t: 'cancion', title: 'María tenía un corderito', song: 'corderito' }, { t: 'cancion', title: 'Himno a la alegría', text: 'El puntillo suma la mitad: la negra con puntillo dura un tiempo y medio, y la corchea que sigue completa los dos.', song: 'alegria' } ] },
      { id: 'v16', title: 'Cuarto dedo', goal: 'Usar el meñique para tocar {A4} y {E5} sin cambiar de cuerda.', steps: [
        { t: 'texto', title: 'La misma nota en otra cuerda', text: 'El dedo 4 en la cuerda {D4} cae en el semitono 7 y da {A4}, igual que la cuerda al aire. Sirve para evitar cambios de cuerda y porque su timbre es más suave.\n\nEl meñique es corto. Acerca el codo izquierdo hacia la derecha, por debajo del violín, hasta que llegue curvo.' },
        { t: 'larga', title: 'Compara', text: 'Toca {A4} con el dedo 4 en la cuerda {D4}. Compárala con la cuerda al aire: deben sonar iguales.', note: 'A4', seconds: 4 },
        { t: 'texto', title: 'Entrénalo sin arco', text: 'Pon los dedos 1, 2 y 3 en la cuerda. Levanta y baja solo el 4, diez veces, despacio. Hazlo en las cuatro cuerdas. Si se cansa, descansa.' } ] } ] },
    { title: 'Afinar de oído', lessons: [
      { id: 'v17', title: 'Notas que resuenan', goal: 'Usar la resonancia para corregir la afinación sin mirar la pantalla.', steps: [
        { t: 'texto', title: 'El violín te avisa', text: 'Cuando tocas {G4}, {D5}, {A4} o {E5} en su sitio exacto, la cuerda al aire del mismo nombre vibra con ellas. Se oye un brillo que queda después de levantar el arco.\n\nMueve el dedo un milímetro arriba y abajo hasta encontrarlo. Ese es el centro de la nota.' },
        { t: 'larga', title: 'Busca el brillo en {G4}', note: 'G4', seconds: 4 }, { t: 'larga', title: 'Ahora en {D5}', note: 'D5', seconds: 4 },
        { t: 'texto', title: 'Entrena el oído', text: 'El ejercicio **Alta o baja**, en la sección Oído, empieza con diferencias grandes y llega a 5 cents. Cinco minutos al día se notan en dos semanas.' } ] },
      { id: 'v18', title: 'Segundo dedo bajo', goal: 'Distinguir {F4} de {F#4} y {C5} de {C#5}.', steps: [
        { t: 'texto', title: 'Ahora pegado al primero', text: 'En {C4} mayor y {G4} mayor aparece {C5}, y en {C4} mayor también {F4}. El dedo 2 baja un semitono: cae en el semitono 3 y toca al dedo 1. El espacio queda entre el 2 y el 3.' },
        { t: 'tocar', title: 'Bajo y alto', text: 'Escucha la diferencia: medio tono.', notes: 'E4 F4 E4 F#4 E4 F4', fifths: 0 }, { t: 'tocar', title: 'En la cuerda {A4}', notes: 'A4 B4 C5 D5 C5 B4 A4', fifths: 1 },
        { t: 'pregunta', q: 'En {G4} mayor, ¿cómo va el dedo 2 en la cuerda {A4}?', options: ['Alto, pegado al 3', 'Bajo, pegado al 1'], ok: 1, why: '{G4} mayor solo tiene {F#4}. La {C5} es natural y va pegada al dedo 1.' },
        { t: 'cancion', song: 'marinero', title: 'Drunken Sailor', text: 'Usa {F4} natural y {C5} natural todo el tiempo.' } ] },
      { id: 'v19', title: '{G4} mayor en dos octavas', goal: 'Recorrer las cuatro cuerdas sin perder la afinación.', steps: [
        { t: 'texto', title: 'Dos formas de mano', text: 'En las cuerdas {G3} y {D4} el dedo 2 va alto. En {A4} y {E5} va bajo. Cambia la forma de la mano mientras cruzas a {A4}, no después.' },
        { t: 'tocar', title: 'La primera octava', notes: 'G3 A3 B3 C4 D4 E4 F#4 G4', fifths: 1 }, { t: 'tocar', title: 'La segunda octava', notes: 'G4 A4 B4 C5 D5 E5 F#5 G5', fifths: 1 },
        { t: 'ejercicio', def: { title: 'Escala de sol mayor', fifths: 1, tempo: 80, notes: 'G3q A3 B3 C4 | D4 E4 F#4 G4 | A4 B4 C5 D5 | E5 F#5 G5h | G5q F#5 E5 D5 | C5 B4 A4 G4 | F#4 E4 D4 C4 | B3 A3 G3h |' } } ] },
      { id: 'v20', title: 'La cuerda {E5}', goal: 'Tocar en la cuerda aguda sin que chille.', steps: [
        { t: 'texto', title: 'Más suave', text: 'La {E5} es delgada: necesita menos peso y un poco más de velocidad. Si chilla al aire, casi siempre es porque el arco toca también {A4} o porque empieza demasiado liviano. Baja el codo y apoya antes de mover.' },
        { t: 'tocar', notes: 'E5 F#5 G5 A5 G5 F#5 E5', fifths: 1 }, { t: 'cancion', song: 'cuna', title: 'Canción de cuna' } ] } ] },
    { title: 'El arco canta', lessons: [
      { id: 'v21', title: 'Cambiar de cuerda', goal: 'Cruzar cuerdas sin ruido ni acentos.', steps: [
        { t: 'texto', title: 'Anticipa con el codo', fig: 'codo', text: 'El brazo empieza a moverse antes de que termine la nota. Justo antes de cruzar, el arco queda tan cerca de la cuerda siguiente que casi la roza.' },
        { t: 'ejercicio', def: { title: 'Cruces de cuerda', fifths: 2, tempo: 76, notes: 'D4q A4 D4 A4 | D4e A4 D4 A4 D4 A4 D4 A4 | A4q E5 A4 E5 | A4e E5 A4 E5 A4 E5 A4 E5 | G3q D4 A4 E5 | A4 D4 G3h | D4e F#4 A4 D5 A4 F#4 D4q | D4w |' } } ] },
      { id: 'v22', title: 'Ligaduras', goal: 'Tocar dos y cuatro notas en un solo arco.', steps: [
        { t: 'partitura', title: 'Un arco, varias notas', text: 'La línea curva une las notas que van en la misma dirección del arco. Reparte el arco en partes iguales y deja que los dedos hagan el ritmo.', def: { fifths: 2, notes: '(D4q E4) (F#4 G4) | (A4e B4 C#5 D5) A4h |' } },
        { t: 'ejercicio', def: { title: 'Ligaduras de dos y de cuatro', fifths: 2, tempo: 69, notes: '(D4q E4) (F#4 G4) | (A4 B4) (C#5 D5) | (D5 C#5) (B4 A4) | (G4 F#4) (E4 D4) | (D4e E4 F#4 G4) (A4 B4 C#5 D5) | (D5 C#5 B4 A4) (G4 F#4 E4 D4) | D4w |' } },
        { t: 'cancion', song: 'largo', title: 'Largo del Nuevo Mundo' } ] },
      { id: 'v23', title: 'Suave y fuerte', goal: 'Cambiar el volumen sin desafinar.', steps: [
        { t: 'texto', title: 'Acércate al puente para sonar fuerte', fig: 'contacto', text: 'Para tocar **fuerte**, acerca el arco al puente, usa más peso y baja un poco la velocidad. Para tocar **suave**, aléjate hacia el diapasón con menos peso.\n\nEvita el truco de solo apretar: el sonido se ahoga y la nota tiende a bajar.' },
        { t: 'larga', title: 'Crece y disminuye', text: 'Empieza suave, crece hasta la mitad del arco y vuelve a suave. La nota no debe moverse de la zona verde.', note: 'G4', seconds: 6 } ] },
      { id: 'v24', title: 'Golpes de arco', goal: 'Tocar détaché, martelé y staccato.', steps: [
        { t: 'texto', title: 'Tres formas de separar', text: '- **Détaché**: un arco por nota, sin silencio entre ellas. Es el golpe básico.\n- **Martelé**: aprieta la cuerda antes de empezar, suelta de golpe y para. Suena como una consonante.\n- **Staccato**: notas cortas y separadas. En la partitura lleva un punto encima o debajo.\n\nPractica cada uno en una cuerda al aire antes de usar dedos.' },
        { t: 'ejercicio', text: 'Tócalo tres veces, una con cada golpe de arco.', def: { title: 'Estudio de golpes de arco', fifths: 2, tempo: 84, notes: 'D4e D4 E4 E4 F#4 F#4 G4 G4 | A4 A4 B4 B4 C#5 C#5 D5 D5 | D5 D5 C#5 C#5 B4 B4 A4 A4 | G4 G4 F#4 F#4 E4 E4 D4q |' } },
        { t: 'cancion', song: 'susanna', title: 'Oh! Susanna' } ] } ] },
    { title: 'Un paso más', lessons: [
      { id: 'v25', title: 'Primeros pasos del vibrato', goal: 'Relajar la mano y mover la nota despacio.', steps: [
        { t: 'texto', title: 'Hacia abajo y de vuelta', text: 'El vibrato empieza en la nota afinada, baja un poco y regresa. Nunca sube por encima.\n\n- Apoya el violín contra una pared para liberar la mano.\n- Pon el dedo 2 y desliza la mano adelante y atrás, como si puliera la cuerda.\n- Haz el movimiento cada vez más pequeño hasta que el dedo quede fijo y solo se balancee.\n- Con metrónomo a 60: dos, tres y cuatro balanceos por tiempo.' },
        { t: 'lista', title: 'Antes de seguir', items: ['Mi pulgar está suelto.', 'El movimiento sale de la mano o del antebrazo, no del hombro.', 'La afinación sin vibrato es estable.', 'Practico esto cinco minutos, no más.'] },
        { t: 'texto', title: 'Mira tu vibrato', text: 'En el **Afinador** queda un rastro que baja por la pantalla. Un vibrato parejo dibuja una onda regular que toca la línea central y se va hacia la izquierda.' } ] },
      { id: 'v26', title: 'Tercera posición', goal: 'Subir la mano y volver sin perder la nota.', steps: [
        { t: 'texto', title: 'El primer dedo ocupa el lugar del tercero', text: 'En tercera posición toda la mano sube. El dedo 1 cae donde estaba el 3: {G4} en la cuerda {D4} y {D5} en la cuerda {A4}.\n\nAl subir, el pulgar viaja con la mano. Afloja el dedo, deslízalo por la cuerda y vuelve a apoyarlo al llegar.' },
        { t: 'tocar', title: 'Encuentra {D5} con el dedo 1', text: 'Compárala con la cuerda {D4} al aire: es su octava.', notes: 'A4 B4 D5 B4 D5', fifths: 2 },
        { t: 'texto', title: 'Elige tu digitación', text: 'Al practicar una partitura, toca cualquier nota para ver sus otras digitaciones y elegir una. La app la recuerda en tus partituras.' },
        { t: 'cancion', song: 'canon', title: 'Canon de Pachelbel' } ] },
      { id: 'v27', title: 'Qué sigue', goal: 'Armar una rutina diaria que funcione.', steps: [
        { t: 'texto', title: 'Una rutina de 20 minutos', text: '- **2 minutos**: afinar y cuerdas al aire con todo el arco.\n- **5 minutos**: una escala, lento y con micrófono.\n- **8 minutos**: los compases difíciles de tu canción, en bucle.\n- **3 minutos**: oído.\n- **2 minutos**: toca algo que ya te salga bien.\n\nGrábate una vez por semana. Oír la diferencia motiva más que cualquier nota.' },
        { t: 'cancion', song: 'minueto', title: 'Minueto en sol' } ] } ] } ] };

const guitarra: Course = {
  id: 'guitarra', title: 'Guitarra desde cero', text: 'Melodías, lectura, acordes, rasgueos y arpegios.', units: [
    { title: 'Primeros sonidos', lessons: [
      { id: 'g1', title: 'Conoce tu guitarra', goal: 'Nombrar las partes, las cuerdas y los trastes.', steps: [
        { t: 'texto', title: 'Las partes', fig: 'guitarra', text: 'Las cuerdas se cuentan desde abajo: la **primera** es la más delgada, {E4}, y la **sexta** la más gruesa, {E2}. De la sexta a la primera: {E2}, {A2}, {D3}, {G3}, {B3} y {E4}.\n\nCada **traste** sube la nota un semitono. El dedo va detrás de la barrita de metal, no encima.' },
        { t: 'pregunta', q: '¿Cuál es la quinta cuerda?', options: ['{D3}', '{A2}', '{B3}'], ok: 1, why: 'Se cuenta desde la más delgada: {E4}, {B3}, {G3}, {D3}, {A2}, {E2}.' },
        { t: 'pregunta', q: '¿Dónde se apoya el dedo?', options: ['Encima del metal', 'Justo detrás del metal', 'En la mitad del espacio'], ok: 1, why: 'Cerca del metal, del lado del clavijero, necesitas menos fuerza y la cuerda no zumba.' } ] },
      { id: 'g2', title: 'Postura y manos', goal: 'Sentarte cómodo y colocar las dos manos.', steps: [
        { t: 'texto', title: 'Los dedos tienen número', fig: 'mano-izq', text: 'Mano izquierda: **1** índice, **2** medio, **3** anular y **4** meñique. En la app cada uno tiene su color.\n\nMano derecha: **p** pulgar, **i** índice, **m** medio y **a** anular.' },
        { t: 'lista', title: 'Revisa tu postura', items: ['Estoy sentado en el borde de la silla, con la espalda recta.', 'La cintura de la guitarra descansa sobre un muslo.', 'El mástil queda un poco hacia arriba, no hacia el piso.', 'El pulgar izquierdo está detrás del mástil, frente al dedo medio.', 'Los dedos caen sobre la punta, con las uñas de la izquierda cortas.', 'El antebrazo derecho descansa en el borde de la caja.'] },
        { t: 'texto', title: 'Las yemas duelen al comienzo', text: 'Es normal durante dos o tres semanas. Practica poco y todos los días. Si duele la muñeca, para y revisa que no esté muy doblada.' } ] },
      { id: 'g3', title: 'Afinar la guitarra', goal: 'Dejar las seis cuerdas en su nota.', steps: [
        { t: 'texto', title: 'Una cuerda a la vez', text: 'Pulsa la cuerda, mira la pantalla y gira la clavija despacio. Llega siempre desde abajo: si te pasaste, afloja y vuelve a subir.\n\nLas cuerdas nuevas se desafinan mucho los primeros días. Revísalas cada vez que toques.' },
        { t: 'afinar' },
        { t: 'texto', title: 'De oído, sin app', text: 'El quinto traste de cada cuerda da la nota de la siguiente al aire. La excepción es la tercera cuerda: su cuarto traste da la segunda al aire.' } ] },
      { id: 'g4', title: 'El pulgar en los bajos', goal: 'Tocar las cuerdas {E2}, {A2} y {D3} con pulso.', steps: [
        { t: 'texto', title: 'El pulgar empuja hacia abajo', fig: 'pima', text: 'El pulgar toca las tres cuerdas gruesas. Muévelo desde la base, sin doblar la punta, y deja que siga hacia el índice sin apoyarse en la cuerda siguiente.' },
        { t: 'tocar', notes: 'E2 E2 A2 A2 D3 D3 A2 E2' },
        { t: 'ejercicio', def: { title: 'Bajos al aire', fifths: 0, tempo: 76, octaveDown: true, notes: 'E3q E3 E3 E3 | A3 A3 A3 A3 | D4 D4 D4 D4 | A3 A3 E3 E3 | E3 A3 D4 A3 | E3w |' } } ] },
      { id: 'g5', title: 'Índice y medio', goal: 'Alternar i y m en las cuerdas agudas.', steps: [
        { t: 'texto', title: 'Como si caminaran', fig: 'pima', text: 'El índice y el medio se turnan: i, m, i, m. Nunca repitas dedo. La uña y la yema tocan casi a la vez y el dedo vuelve relajado a su sitio.' },
        { t: 'tocar', title: 'Cuerdas {G3}, {B3} y {E4}', notes: 'G3 G3 B3 B3 E4 E4 B3 G3' },
        { t: 'ejercicio', def: { title: 'Cuerdas agudas', fifths: 0, tempo: 80, octaveDown: true, notes: 'G4q G4 G4 G4 | B4 B4 B4 B4 | E5 E5 E5 E5 | B4 B4 G4 G4 | G4 B4 E5 B4 | G4 B4 E5h |' } } ] },
      { id: 'g6', title: 'Tres notas en la primera cuerda', goal: 'Tocar {E4}, {F4} y {G4}.', steps: [
        { t: 'texto', title: 'Un dedo por traste', text: '{E4} es la cuerda al aire. {F4} va en el traste 1 con el dedo 1. {G4} va en el traste 3 con el dedo 3.\n\nAprieta solo hasta que la nota suene limpia. Si zumba, acércate al metal.' },
        { t: 'tocar', notes: 'E4 F4 G4 F4 E4 G4 E4' },
        { t: 'ejercicio', def: { title: 'Primera cuerda', fifths: 0, tempo: 76, octaveDown: true, notes: 'E5q F5 G5 F5 | E5 E5 E5h | G5q G5 F5 F5 | E5w | E5q G5 F5 E5 | F5 G5 E5h |' } } ] } ] },
    { title: 'Leer melodías', lessons: [
      { id: 'g7', title: 'Leer una tablatura', goal: 'Traducir números a cuerdas y trastes.', steps: [
        { t: 'texto', title: 'Seis líneas, seis cuerdas', fig: 'tablatura', text: 'La línea de **arriba** es la primera cuerda, la más delgada. El número es el **traste**, no el dedo. El 0 es al aire. Los números en la misma columna suenan juntos.\n\nLa tablatura casi nunca dice cuánto dura la nota. Por eso conviene leer también el pentagrama.' },
        { t: 'pregunta', q: 'Un 3 en la línea de arriba, ¿qué nota es?', options: ['{F4}', '{G4}', '{A4}'], ok: 1, why: 'Primera cuerda, traste 3: {G4}.' },
        { t: 'pregunta', q: 'Un 0 en la línea de abajo, ¿qué cuerda es?', options: ['La sexta, {E2}', 'La primera, {E4}'], ok: 0, why: 'La línea de abajo es la sexta cuerda, la más gruesa.' } ] },
      { id: 'g8', title: 'El pentagrama en la guitarra', goal: 'Ubicar las cuerdas al aire en el pentagrama.', steps: [
        { t: 'partitura', title: 'Las seis cuerdas al aire', text: 'La guitarra se escribe una octava más arriba de lo que suena. Por eso la clave lleva un 8 pequeño debajo.', def: { fifths: 0, octaveDown: true, notes: 'E3q A3 D4 G4 | B4 E5 r r |' } },
        { t: 'pregunta', q: '¿Qué cuerda al aire es?', options: ['Tercera, {G3}', 'Segunda, {B3}', 'Primera, {E4}'], ok: 1, why: 'La tercera línea es {B3}, la segunda cuerda.', score: { notes: 'B4w |', octaveDown: true } },
        { t: 'pregunta', q: '¿Y esta?', options: ['Tercera, {G3}', 'Cuarta, {D3}'], ok: 0, why: 'La segunda línea es {G3}, la tercera cuerda.', score: { notes: 'G4w |', octaveDown: true } } ] },
      { id: 'g9', title: 'Segunda y tercera cuerda', goal: 'Sumar {B3}, {C4}, {D4}, {G3} y {A3}.', steps: [
        { t: 'texto', title: 'Mismos dedos', text: 'Segunda cuerda: {B3} al aire, {C4} en el traste 1 y {D4} en el traste 3. Tercera cuerda: {G3} al aire y {A3} en el traste 2 con el dedo 2.' },
        { t: 'tocar', title: 'Segunda cuerda', notes: 'B3 C4 D4 C4 B3' }, { t: 'tocar', title: 'Tercera cuerda', notes: 'G3 A3 G3 A3 B3' },
        { t: 'ejercicio', def: { title: 'Tres cuerdas', fifths: 0, tempo: 76, octaveDown: true, notes: 'G4q A4 B4 C5 | D5 E5 F5 G5 | G5 F5 E5 D5 | C5 B4 A4 G4 | C5 E5 D5 B4 | C5w |' } } ] },
      { id: 'g10', title: 'Escala de {C4} mayor', goal: 'Tocar la escala completa en primera posición.', steps: [
        { t: 'texto', title: 'Trastes 1, 2 y 3', text: 'Empieza en la quinta cuerda, traste 3. Cada traste tiene su dedo: traste 1, dedo 1; traste 2, dedo 2; traste 3, dedo 3. Las cuerdas al aire completan la escala.' },
        { t: 'tocar', notes: 'C3 D3 E3 F3 G3 A3 B3 C4' }, { t: 'tocar', title: 'De regreso', notes: 'C4 B3 A3 G3 F3 E3 D3 C3' },
        { t: 'ejercicio', def: { title: 'Escala de do mayor', fifths: 0, tempo: 80, octaveDown: true, notes: 'C4q D4 E4 F4 | G4 A4 B4 C5 | C5 B4 A4 G4 | F4 E4 D4 C4 | C4 E4 G4 C5 | G4 E4 C4h |' } } ] },
      { id: 'g11', title: 'Tu primera melodía', goal: 'Tocar el Himno a la alegría.', steps: [
        { t: 'ejercicio', title: 'Himno a la alegría', text: 'Alterna i y m. Empieza al 60 % y sube cuando salga limpio.', def: { title: 'Himno a la alegría, para guitarra', composer: 'L. van Beethoven', fifths: 0, tempo: 96, octaveDown: true, notes: 'E5q E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | E5q. D5e D5h | E5q E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5q. C5e C5h | D5q D5 E5 C5 | D5 E5e F5 E5q C5 | D5 E5e F5 E5q D5 | C5 D5 G4h | E5q E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5q. C5e C5h |' } },
        { t: 'texto', title: 'Usa el bucle', text: 'El tercer renglón es el más difícil. Con el botón de repetir, marca esos cuatro compases y tócalos hasta que salgan tres veces seguidas sin error.' } ] } ] },
    { title: 'Acordes', lessons: [
      { id: 'g12', title: 'Leer un diagrama de acorde', goal: 'Tocar tu primer acorde: Em.', steps: [
        { t: 'texto', title: 'El mástil de pie', chords: ['C'], text: 'Las líneas verticales son las cuerdas: la sexta a la izquierda. Las horizontales son los trastes. Los círculos de colores son tus dedos. **○** es al aire y **×** no se toca.\n\nLas letras son el nombre del acorde en todo el mundo: C es Do, D es Re, E es Mi, F es Fa, G es Sol, A es La y B es Si. La m minúscula significa menor.' },
        { t: 'acorde', title: 'Mi menor', text: 'Solo dos dedos. Toca cuerda por cuerda y mira si alguna se apaga. Un dedo acostado suele tapar a la vecina.', chords: ['Em'] } ] },
      { id: 'g13', title: 'Am y el primer cambio', goal: 'Cambiar entre Em y Am sin parar.', steps: [
        { t: 'acorde', title: 'La menor', text: 'No toques la sexta cuerda. Los dedos 2 y 3 hacen el mismo dibujo que en Em, una cuerda más abajo.', chords: ['Am'] },
        { t: 'acorde', title: 'Cambia', text: 'Mueve los dedos 2 y 3 juntos, como un bloque, sin alejarlos de las cuerdas.', chords: ['Em', 'Am', 'Em', 'Am'] },
        { t: 'rasgueo', title: 'Un golpe por compás', text: 'Deja sonar y usa los tiempos 2, 3 y 4 para preparar el siguiente.', chords: ['Em', 'Am'], pattern: 'D-------', bpm: 66 } ] },
      { id: 'g14', title: 'C mayor', goal: 'Pasar de Am a C moviendo un solo dedo.', steps: [
        { t: 'acorde', title: 'Do mayor', text: 'Desde Am, los dedos 1 y 2 se quedan. Solo el 3 viaja a la quinta cuerda.', chords: ['C'] },
        { t: 'acorde', title: 'Un dedo pivote', chords: ['Am', 'C', 'Am', 'C'] },
        { t: 'rasgueo', chords: ['Am', 'C'], pattern: 'D-D-D-D-', bpm: 66 } ] },
      { id: 'g15', title: 'G y D', goal: 'Completar los acordes de cientos de canciones.', steps: [
        { t: 'acorde', title: 'Sol mayor', chords: ['G'] }, { t: 'acorde', title: 'Re mayor', text: 'Solo suenan las cuatro cuerdas delgadas.', chords: ['D'] },
        { t: 'acorde', title: 'Cambios lentos', text: 'Forma el acorde en el aire antes de bajar. Todos los dedos llegan a la vez.', chords: ['G', 'D', 'G', 'D'] } ] },
      { id: 'g16', title: 'Cambios limpios', goal: 'Hacer 20 cambios en un minuto.', steps: [
        { t: 'texto', title: 'El reto del minuto', text: 'Elige dos acordes y cuenta cuántas veces cambias en un minuto. No importa si no suenan perfectos: primero la mano aprende el camino. Anota el número y repite mañana. Con 30 cambios por minuto ya puedes acompañar casi todo.' },
        { t: 'acorde', chords: ['G', 'C', 'G', 'D', 'Em', 'C'] },
        { t: 'pregunta', q: '¿Qué dedos no se mueven entre Am y C?', options: ['1 y 2', '2 y 3', 'Ninguno'], ok: 0, why: 'El 1 queda en la segunda cuerda y el 2 en la cuarta.' } ] } ] },
    { title: 'Rasgueos', lessons: [
      { id: 'g17', title: 'Hacia abajo', goal: 'Rasguear cuatro golpes parejos.', steps: [
        { t: 'texto', title: 'La muñeca manda', text: 'Rasguea con el pulgar, la uña del índice o una púa. El movimiento sale de la muñeca, como si sacudieras agua de la mano. El antebrazo acompaña poco.' },
        { t: 'rasgueo', text: 'Una flecha por tiempo. Acentúa un poco el primero.', chords: ['G', 'D'], pattern: 'D-D-D-D-', bpm: 70 } ] },
      { id: 'g18', title: 'Abajo y arriba', goal: 'Mantener la mano en movimiento.', steps: [
        { t: 'texto', title: 'La mano nunca para', text: 'Baja en los números (1, 2, 3, 4) y sube en las «y». Cuando el patrón no marca golpe, la mano pasa sin tocar. Así el pulso no se rompe.\n\nAl subir, toca solo las tres o cuatro cuerdas delgadas.' },
        { t: 'rasgueo', title: 'Corcheas', chords: ['Em'], pattern: 'DUDUDUDU', bpm: 66 },
        { t: 'rasgueo', title: 'El patrón más usado', text: 'Abajo, abajo, arriba, arriba, abajo, arriba. En el tercer tiempo la mano baja sin tocar.', chords: ['G', 'C'], pattern: 'D-DU-UDU', bpm: 66 } ] },
      { id: 'g19', title: 'Cuatro acordes, mil canciones', goal: 'Tocar la progresión G, D, Em, C sin parar.', steps: [
        { t: 'acorde', chords: ['G', 'D', 'Em', 'C'] },
        { t: 'rasgueo', title: 'Primero simple', chords: ['G', 'D', 'Em', 'C'], pattern: 'D-D-D-D-', bpm: 66 },
        { t: 'rasgueo', title: 'Ahora completo', text: 'Si un acorde no llega a tiempo, sigue el ritmo igual. Parar es peor que un acorde sucio.', chords: ['G', 'D', 'Em', 'C'], pattern: 'D-DU-UDU', bpm: 72 },
        { t: 'texto', title: 'De oído', text: 'En números romanos es I, V, vi, IV. En la sección Oído, el ejercicio **Progresiones** te enseña a reconocerla.' } ] },
      { id: 'g20', title: 'Ritmo de vals', goal: 'Acompañar en 3/4: bajo y dos acordes.', steps: [
        { t: 'texto', title: 'Uno grande, dos pequeños', text: 'El pulgar toca el bajo en el primer tiempo. Los dedos i, m y a tocan juntos en el segundo y el tercero. Es la base de los valses y pasillos.' },
        { t: 'ejercicio', def: { title: 'Vals en la menor', fifths: 0, beats: 3, tempo: 96, octaveDown: true, notes: 'A3q [A4 C5 E5] [A4 C5 E5] | A3 [A4 C5 E5] [A4 C5 E5] | E3 [G#4 B4 E5] [G#4 B4 E5] | E3 [G#4 B4 E5] [G#4 B4 E5] | A3 [A4 C5 E5] [A4 C5 E5] | D4 [A4 D5 F5] [A4 D5 F5] | E3 [G#4 B4 E5] [G#4 B4 E5] | [A3 A4 C5 E5]h. |' } } ] } ] },
    { title: 'Arpegios y técnica', lessons: [
      { id: 'g21', title: 'El arpegio p i m a', goal: 'Dar una cuerda a cada dedo.', steps: [
        { t: 'texto', title: 'Cada dedo, su cuerda', fig: 'pima', text: 'El pulgar toca los bajos. El índice, la tercera cuerda. El medio, la segunda. El anular, la primera. Prepara los tres dedos sobre las cuerdas antes de empezar.' },
        { t: 'tocar', title: 'Con las cuerdas al aire', notes: 'E2 G3 B3 E4 B3 G3 A2 G3 B3 E4 B3 G3' },
        { t: 'cancion', title: 'Estudio de arpegio en do', song: 'arpegio-do' } ] },
      { id: 'g22', title: 'La casa del sol naciente', goal: 'Arpegiar una canción completa en 6/8.', steps: [
        { t: 'acorde', title: 'Los acordes', text: 'F aparece en su versión fácil, con cuatro cuerdas. El dedo 1 tapa la primera y la segunda.', chords: ['Am', 'C', 'D', 'E'] },
        { t: 'texto', title: 'Seis notas por compás', text: 'Cuenta 1 2 3 4 5 6 y siente dos pulsos grandes: en 1 y en 4. El orden de la mano derecha es p, i, m, a, m, i.' },
        { t: 'cancion', title: 'La casa del sol naciente', song: 'sol-naciente' } ] },
      { id: 'g23', title: 'La cejilla', goal: 'Lograr un F limpio.', steps: [
        { t: 'texto', title: 'No es fuerza, es posición', text: '- Gira un poco el índice hacia su lado duro, el del pulgar.\n- Acércalo al metal.\n- Baja el codo: el peso del brazo ayuda a apretar.\n- El pulgar va detrás del mástil, a la altura del dedo medio.\n\nEmpieza con la cejilla en el traste 5, donde es más fácil, y baja un traste cada semana.' },
        { t: 'acorde', title: 'Fa mayor', text: 'Revisa cuerda por cuerda. Es normal que tarde varias semanas.', chords: ['F'] },
        { t: 'rasgueo', chords: ['C', 'F', 'G', 'C'], pattern: 'D-D-D-D-', bpm: 60 } ] },
      { id: 'g24', title: 'Ligados', goal: 'Sonar dos notas con un solo golpe de la derecha.', steps: [
        { t: 'texto', title: 'Martillar y tirar', text: 'Ascendente: toca la cuerda y deja caer otro dedo con fuerza sobre el traste siguiente. Descendente: quita el dedo tirando un poco hacia abajo, como si pellizcaras la cuerda.\n\nEn la partitura se escribe con una línea curva entre dos notas distintas.' },
        { t: 'ejercicio', def: { title: 'Ligados en las primeras cuerdas', fifths: 0, tempo: 69, octaveDown: true, notes: '(E5e F5) (E5 F5) (E5 G5) (E5 G5) | (G5 E5) (G5 E5) (F5 E5) (F5 E5) | (B4 C5) (B4 C5) (B4 D5) (B4 D5) | (D5 B4) (D5 B4) (C5 B4) (C5 B4) | (G4 A4) (G4 A4) (A4 G4) (A4 G4) | E5w |' } } ] },
      { id: 'g25', title: 'Color flamenco', goal: 'Tocar la cadencia andaluza.', steps: [
        { t: 'acorde', chords: ['Am', 'G', 'F', 'E'] }, { t: 'cancion', title: 'Cadencia andaluza', song: 'andaluza' } ] },
      { id: 'g26', title: 'Romance', goal: 'Cantar con el anular mientras los demás acompañan.', steps: [
        { t: 'texto', title: 'La melodía va arriba', text: 'El anular lleva la melodía en la primera cuerda y debe sonar más fuerte que el índice y el medio. Toca primero solo las notas del anular. Luego suma el acompañamiento muy suave.' },
        { t: 'cancion', title: 'Romance', song: 'romance' },
        { t: 'texto', title: 'Una rutina de 20 minutos', text: '- **2 minutos**: afinar y calentar con la escala de {C4}.\n- **5 minutos**: cambios de acorde con metrónomo.\n- **8 minutos**: tu canción, por partes.\n- **3 minutos**: oído.\n- **2 minutos**: improvisa o toca algo que ya te salga.' } ] } ] },
    { title: 'Acompañar improvisando', lessons: [
      { id: 'g27', title: 'La familia de acordes', goal: 'Saber qué acordes van juntos en una canción.', steps: [
        { t: 'texto', title: 'Cada tono tiene su familia', text: 'Una canción casi nunca usa acordes al azar. Se queda en una **tonalidad**, y cada tonalidad tiene siete acordes propios.\n\nSe numeran con romanos: mayúscula si el acorde es mayor, minúscula si es menor. En G mayor, el **I** es G, el **IV** es C y el **V** es D. Si conoces la familia, ya no adivinas entre veinticuatro acordes: eliges entre seis.' },
        { t: 'familia', title: 'Óyelos en su sitio', text: 'El I suena a llegada. El V pide volver. El IV se aleja un poco. Los menores, ii, iii y vi, dan un color más triste.', key: 'G' },
        { t: 'pregunta', q: 'Una canción empieza y termina en C, y también usa F. ¿Qué acorde es el más probable después?', options: ['G', 'F#', 'Bm', 'E'], ok: 0, why: 'C es el I y F es el IV. El V de C es G: los tres juntos forman la base de la mayoría de las canciones.' },
        { t: 'familia', title: 'Ahora en menor', text: 'En los tonos menores el V suele tocarse mayor, como el E en la menor, porque empuja con más fuerza hacia el i.', key: 'Am' },
        { t: 'pregunta', q: 'En D mayor, ¿cuáles son I, IV y V?', options: ['D, G y A', 'D, F y A', 'D, E y G'], ok: 0, why: 'Cuenta sobre la escala: {D4} es 1, {G4} es 4 y {A4} es 5.' } ] },
      { id: 'g28', title: 'Encuentra el tono de oído', goal: 'Descubrir en qué nota descansa una canción.', steps: [
        { t: 'texto', title: 'Busca la casa', text: 'Toda canción tiene una nota donde podría terminar. Es la **tónica** y le da nombre al tono.\n\nPara hallarla, canta un poco, para de golpe y tararea la nota que tu voz quiere para cerrar. Luego búscala en la sexta cuerda, traste por traste. Cuando la encuentres, ya sabes dónde está el acorde principal.' },
        { t: 'tonica', title: 'Practica con tres canciones', text: 'Cada vez suena en un tono distinto. Puedes tocar el dibujo o responder con tu guitarra.', need: 3 },
        { t: 'texto', title: '¿Mayor o menor?', text: 'Con la tónica ya encontrada, toca sobre ella el acorde mayor y después el menor mientras tarareas. Uno de los dos choca enseguida.\n\nSi dudas, fíjate en el **primer** y el **último** acorde de la canción. Uno de los dos casi siempre es el principal.' },
        { t: 'pregunta', q: 'Tarareas el final y coincide con el traste 3 de la sexta cuerda. ¿En qué tono está?', options: ['En G', 'En E', 'En C', 'En D'], ok: 0, why: 'La sexta al aire es {E2}. En el traste 3 suena {G2}.' } ] },
      { id: 'g29', title: 'Cuándo cambiar de acorde', goal: 'Poner acordes a una melodía sin partitura.', steps: [
        { t: 'texto', title: 'La melodía avisa', text: '- El cambio cae casi siempre en el **primer tiempo** del compás.\n- Lo normal es un acorde por compás, o uno cada dos.\n- Mira la nota larga o la del primer tiempo: el acorde debe tenerla.\n\nSi un acorde choca, no pares. Prueba con otro de la familia, empezando por I, IV y V.' },
        { t: 'armoniza', title: 'Dos acordes', text: 'Pon un acorde en cada compás. Aquí bastan el I y el V.', song: 'corderito', options: ['D', 'A7'], solution: ['D', 'D', 'A7', 'D', 'D', 'D', 'A7', 'D'] },
        { t: 'armoniza', title: 'Tres acordes', text: 'Ahora entra el IV. Escucha dónde la melodía sube a {G4}.', song: 'cascabeles', options: ['D', 'G', 'A7'], solution: ['D', 'D', 'D', 'D', 'G', 'D', 'A7', 'A7'] },
        { t: 'pregunta', q: 'La melodía se queda en {B4} todo el compás y estás en G mayor. ¿Qué acorde NO sirve?', options: ['G', 'Em', 'D'], ok: 2, why: 'G y Em tienen {B4}. D tiene {D4}, {F#4} y {A4}: con {B4} queda flotando.' } ] },
      { id: 'g30', title: 'El ritmo que pide la canción', goal: 'Elegir un patrón según el compás y el carácter.', steps: [
        { t: 'texto', title: 'Primero cuenta', text: 'Marca el pulso con el pie y busca el golpe más fuerte. Si vuelve cada cuatro, es 4/4. Si vuelve cada tres, es un vals.\n\nDespués decide cuántos golpes caben. Una balada pide aire. Un rock pide corcheas seguidas. **Empieza siempre con menos**: un golpe por acorde ya acompaña.' },
        { t: 'rasgueo', title: 'Balada', text: 'Deja sonar el primer golpe y rellena al final.', chords: ['C', 'G', 'Am', 'F'], pattern: 'D---D-DU', bpm: 66 },
        { t: 'rasgueo', title: 'Rock directo', text: 'Todo hacia abajo, con la palma cerca del puente para que no retumbe.', chords: ['Em', 'G', 'D', 'A'], pattern: 'DDDDDDDD', bpm: 112 },
        { t: 'rasgueo', title: 'Vals', chords: ['G', 'C', 'D', 'G'], pattern: 'B-d-d-', bpm: 104 },
        { t: 'rasgueo', title: 'Ranchera y corrido', text: 'El bajo salta entre dos cuerdas y los dedos responden.', chords: ['G', 'G', 'D7', 'G'], pattern: 'B-d-b-d-', bpm: 108 },
        { t: 'rasgueo', title: 'Cumbia', chords: ['Am', 'Am', 'E7', 'Am'], pattern: 'B-dUb-dU', bpm: 92 },
        { t: 'pregunta', q: 'No conoces la canción y ya empezó. ¿Qué haces con la mano derecha?', options: ['Un golpe suave al comienzo de cada compás', 'El patrón más completo que sepas', 'Esperar al coro'], ok: 0, why: 'Con un golpe por compás oyes la canción, encuentras los cambios y no estorbas. El patrón llega después.' } ] },
      { id: 'g31', title: 'Pasos de bajo', goal: 'Unir dos acordes caminando por las cuerdas graves.', steps: [
        { t: 'texto', title: 'El bajo te lleva', text: 'En vez de saltar de un acorde a otro, camina por la escala. De G a C hay dos notas de paso: {A2} y {B2}. Se tocan en los últimos tiempos del compás y el acorde nuevo cae justo en el uno.' },
        { t: 'tocar', title: 'De G a C y de vuelta', notes: 'G2 A2 B2 C3 B2 A2 G2', fifths: 1 },
        { t: 'ejercicio', title: 'Con acordes', def: { title: 'Caminar entre G, C y D', fifths: 1, tempo: 76, octaveDown: true, notes: 'G3q [G4 B4 G5] A3 B3 | C4 [G4 C5 E5] B3 A3 | G3 [G4 B4 G5] B3 C#4 | D4 [A4 D5 F#5] C4 A3 | G3 [G4 B4 G5] A3 B3 | C4 [G4 C5 E5] C4 C#4 | D4 [A4 D5 F#5] D4 F#3 | G3h [G4 B4 G5]h |' } },
        { t: 'texto', title: 'Úsalo poco', text: 'Un paso de bajo al final de cada frase avisa que viene algo nuevo. Si lo haces en todos los compases, deja de avisar.' } ] },
      { id: 'g32', title: 'Adornar sin cambiar de acorde', goal: 'Dar movimiento con los dedos que quedan libres.', steps: [
        { t: 'texto', title: 'Mueve un solo dedo', text: 'En D, pon el meñique en el traste 3 de la primera cuerda: es **Dsus4**. Quita el dedo 2 y deja la primera al aire: es **Dsus2**. El acorde sigue siendo D, pero respira.\n\nCon A pasa lo mismo en la segunda cuerda. En C, deja el meñique en el traste 3 de la segunda y tienes **Cadd9**, que además queda a un paso de G.' },
        { t: 'rasgueo', title: 'Sobre D', chords: ['D', 'Dsus4', 'D', 'Dsus2'], pattern: 'D-DU-UDU', bpm: 84 },
        { t: 'rasgueo', title: 'Sobre A', chords: ['A', 'Asus4', 'A', 'Asus2'], pattern: 'D-DU-UDU', bpm: 84 },
        { t: 'rasgueo', title: 'Dentro de una canción', text: 'La misma serie de siempre, con más color.', chords: ['G', 'Dsus4', 'Em', 'Cadd9'], pattern: 'D-DU-UDU', bpm: 80 },
        { t: 'pregunta', q: '¿Cuándo conviene un acorde sus4?', options: ['Cuando el mismo acorde dura varios compases', 'En todos los acordes de la canción', 'Solo al final'], ok: 0, why: 'Rellena una espera larga y vuelve al acorde normal. Si el cantante sostiene la tercera, evítalo ahí porque choca.' } ] },
      { id: 'g33', title: 'Frases entre acordes', goal: 'Improvisar respuestas cortas cuando la voz calla.', steps: [
        { t: 'texto', title: 'Pregunta y respuesta', text: 'La voz canta una frase y descansa. Ese hueco es tuyo: tres o cuatro notas bastan.\n\nLa **pentatónica menor** tiene cinco notas y casi nunca choca. En Em sale entera entre las cuerdas al aire y el traste 3.' },
        { t: 'tocar', title: 'La escala en la primera posición', notes: 'E2 G2 A2 B2 D3 E3 G3 A3 B3 D4 E4 G4', fifths: 1 },
        { t: 'improvisa', title: 'Sobre una base suave', text: 'Toca pocas notas y termina en una verde. Primero dos compases escuchando y dos tocando.', base: 'Em C G D', root: 'E', scale: 'pentamenor', frets: [0, 3], pattern: 'D---D-DU', bpm: 72 },
        { t: 'texto', title: 'La misma mano, otro tono', text: 'La forma se mueve completa. Con el dedo 1 en el traste 5 de la sexta cuerda estás en Am. En el 3, en Gm. En el 8, en Cm.\n\nSi la canción es mayor, usa la pentatónica de su relativo menor: para C, la de Am. Para G, la de Em.' },
        { t: 'improvisa', title: 'En el traste 5', text: 'Un dedo por traste: índice en el 5, anular en el 7, meñique en el 8.', base: 'Am F C G', root: 'A', scale: 'pentamenor', frets: [5, 8], pattern: 'D-DU-UDU', bpm: 84 } ] },
      { id: 'g34', title: 'Estrofa, coro y silencio', goal: 'Hacer crecer una canción con los mismos acordes.', steps: [
        { t: 'texto', title: 'Una canción es un dibujo', text: '- **Entrada**: la serie de acordes del coro, una vez.\n- **Estrofa**: pocos golpes, solo bajo y acorde.\n- **Antes del coro**: más corcheas, cada vez más fuerte.\n- **Coro**: rasgueo completo, seis cuerdas.\n- **Final**: baja la velocidad y deja sonar el I.\n\nCallar también es acompañar. Un compás sin guitarra antes del coro lo hace sonar el doble de grande.' },
        { t: 'rasgueo', title: 'Estrofa', chords: ['G', 'D', 'Em', 'C'], pattern: 'B---d---', bpm: 80 },
        { t: 'rasgueo', title: 'Subida', chords: ['Em', 'C', 'Em', 'D'], pattern: 'B-dUdUdU', bpm: 80 },
        { t: 'rasgueo', title: 'Coro', chords: ['G', 'D', 'Em', 'C'], pattern: 'DUDUDUDU', bpm: 80 },
        { t: 'lista', title: 'Prueba con una canción tuya', items: ['La estrofa y el coro suenan distintos aunque los acordes sean iguales.', 'La voz se entiende siempre por encima de la guitarra.', 'Hay por lo menos un silencio.', 'El final está decidido antes de empezar.'] } ] },
      { id: 'g35', title: 'Acompaña una canción que no conoces', goal: 'Seguir un método para no quedarte quieto.', steps: [
        { t: 'lista', title: 'El método, en orden', text: 'Ponla a sonar y marca cada paso.', items: ['Marco el pulso y sé si va en 3 o en 4.', 'Encontré la tónica en la sexta cuerda.', 'Probé el acorde mayor y el menor: ya sé cuál es.', 'Escribí la familia: I, IV, V y vi.', 'Doy un golpe por compás y oigo dónde cambia.', 'Anoté la serie de la estrofa y la del coro.', 'Elegí un patrón sencillo y toqué la canción entera sin parar.'] },
        { t: 'armoniza', title: 'Hazlo con esta', text: 'Escucha solo la melodía una vez y pon los acordes.', song: 'alegria', options: ['D', 'G', 'A7'], solution: ['D', 'A7', 'D', 'A7', 'D', 'A7', 'D', 'D'] },
        { t: 'improvisa', title: 'Y ahora suelto', text: 'Cuatro acordes de D mayor. Rasguea con la base, quítale los acordes y sostén tú la canción.', base: 'D Bm G A', root: 'B', scale: 'pentamenor', frets: [0, 4], pattern: 'D-DU-UDU', bpm: 88 },
        { t: 'texto', title: 'Si te pierdes', text: 'Vuelve al I y espera a que la voz empiece otra frase. Nadie nota un acorde repetido. Todos notan una guitarra que se detiene.\n\nEn **Tocar**, pestaña **Acordes**, hay canciones conocidas con su serie de acordes para practicar esto.' } ] } ] },
    { title: 'El tono según la voz', lessons: [
      { id: 'g36', title: 'Mide una voz', goal: 'Saber hasta dónde llega cómoda, abajo y arriba.', steps: [
        { t: 'texto', title: 'Cómoda, no máxima', text: 'Cada voz tiene un tramo donde suena bien sin esfuerzo. Ese es el que importa, no la nota más alta que alcanzas un día bueno.\n\nCanta una «a» en una nota fácil. Baja poco a poco y detente cuando se vuelva aire. Sube igual y detente **antes** de apretar la garganta.' },
        { t: 'voz', title: 'Tu tramo cómodo', text: 'Sostén cada nota cerca de un segundo para que cuente. Queda guardado para la herramienta del tono.' },
        { t: 'texto', title: 'Voces de referencia', text: 'Cada persona es distinta, pero sirve como punto de partida:\n\n- Hombre, voz media: de {A2!} a {F4!}.\n- Hombre, voz aguda: de {C3!} a {A4!}.\n- Mujer, voz grave: de {F3!} a {C5!}.\n- Mujer, voz aguda: de {C4!} a {A5!}.\n\nPor eso una canción grabada por una mujer rara vez le queda a un hombre en el mismo tono, y al revés.' },
        { t: 'pregunta', q: 'Llegas a {A4!}, pero solo gritando. ¿Qué nota anotas como límite?', options: ['{A4!}', 'La última que cantas sin apretar', 'Una más alta, para exigirte'], ok: 1, why: 'En una canción repites la nota más alta muchas veces. Tiene que salir cómoda cada vez.' } ] },
      { id: 'g37', title: '¿Le queda a esta voz?', goal: 'Reconocer cuándo hay que cambiar el tono.', steps: [
        { t: 'texto', title: 'Las señales', text: '- **Está muy alta**: en el coro se aprieta la garganta, se grita o se cambia de octava a mitad de frase.\n- **Está muy baja**: la estrofa casi no se oye o suena a aire.\n- **Está bien**: el coro pide energía, pero podrías cantarlo tres veces seguidas.\n\nNo es falta de talento. Es el tono.' },
        { t: 'lista', title: 'Prueba en dos minutos', text: 'Con cualquier canción que sepas tocar:', items: ['Canté lo más alto del coro sobre los acordes originales.', 'Canté lo más bajo de la estrofa.', 'Sé cuál de los dos extremos me cuesta.', 'Repetí el coro tres veces y noté si cansaba.'] },
        { t: 'pregunta', q: 'El coro sale bien, pero la estrofa queda tan grave que no se oye. ¿Qué haces?', options: ['Subir el tono un poco', 'Bajar el tono', 'Cantar más fuerte'], ok: 0, why: 'Si arriba sobra espacio, sube uno o dos semitonos hasta que la estrofa suene. Vigila que el coro siga cómodo.' },
        { t: 'pregunta', q: 'La canción llega a {E5!} y quien canta llega cómodo a {C5!}. ¿Cuánto hay que bajar como mínimo?', options: ['Dos semitonos', 'Cuatro semitonos', 'Una octava'], ok: 1, why: 'De {E5!} a {C5!} hay cuatro semitonos, o sea dos tonos. Con uno más quedaría algo de reserva.' } ] },
      { id: 'g38', title: 'Mover los acordes', goal: 'Pasar cualquier canción a otro tono.', steps: [
        { t: 'texto', title: 'Todos la misma distancia', text: 'Cambiar de tono es mover **todos** los acordes el mismo número de semitonos. Lo que va después de la letra no cambia: un menor sigue menor y un séptima sigue séptima.\n\nEl orden es {C4}, {C#4}, {D4}, {D#4}, {E4}, {F4}, {F#4}, {G4}, {G#4}, {A4}, {A#4}, {B4}, y vuelve a empezar. Entre {E4} y {F4}, y entre {B4} y {C5}, solo hay uno.' },
        { t: 'transporta', title: 'Míralo moverse', text: 'Sube y baja con los botones. La fila de grados no cambia: por eso la canción se reconoce igual en cualquier tono.', song: 'G D Em C', pattern: 'D-DU-UDU', bpm: 84 },
        { t: 'pregunta', q: 'G, D, Em, C sube un tono (dos semitonos). ¿Cómo queda?', options: ['A, E, F#m, D', 'A, E, F#, D', 'A, Eb, Fm, D'], ok: 0, why: 'G pasa a A, D a E, Em a F#m y C a D. El menor sigue siendo menor.' },
        { t: 'pregunta', q: 'Am, F, C, G baja tres semitonos. ¿Cuál es el primero?', options: ['F#m', 'Gm', 'C'], ok: 0, why: 'De A baja a G#, a G y a F#. Como era menor, queda F#m.' },
        { t: 'texto', title: 'Más rápido con grados', text: 'Si piensas la canción como I, V, vi, IV, no cuentas nada. En G es G, D, Em, C. En D es D, A, Bm, G. En C es C, G, Am, F.\n\nAprende la familia de cinco tonos cómodos en guitarra, C, G, D, A y E, y podrás cambiar en el momento.' } ] },
      { id: 'g39', title: 'El capo', goal: 'Subir el tono sin aprender acordes nuevos.', steps: [
        { t: 'texto', title: 'Una cejilla que no se cansa', text: 'El **capo** aprieta todas las cuerdas en un traste. Cada traste sube un semitono. Tú sigues haciendo las mismas posiciones.\n\n- Ponlo pegado al metal, no en medio.\n- Aprieta lo justo: demasiado desafina.\n- Afina de nuevo después de ponerlo.' },
        { t: 'transporta', title: 'El mismo sonido, otra mano', text: 'Sube la serie tres semitonos y compara: sin capo salen cejillas; con capo en el 3 vuelves a G, D, Em, C.', song: 'G D Em C', pattern: 'D-DU-UDU', bpm: 80 },
        { t: 'pregunta', q: 'Capo en el traste 2 y haces la posición de G. ¿Qué acorde suena?', options: ['A', 'G', 'F', 'B'], ok: 0, why: 'Dos semitonos por encima de G está A.' },
        { t: 'pregunta', q: 'La voz necesita la canción en Bb y quieres evitar cejillas. ¿Qué haces?', options: ['Capo en el 3 y posiciones de G', 'Capo en el 1 y posiciones de G', 'Capo en el 5 y posiciones de C'], ok: 0, why: 'Bb está tres semitonos sobre G. Con capo en el 1 sería la posición de A.' },
        { t: 'texto', title: '¿Y para bajar?', text: 'El capo solo sube. Para **bajar** un tono hay tres salidas:\n\n- Tocar los acordes del tono nuevo.\n- Buscar otra familia de posiciones más abajo y poner capo: si G queda alto y necesitas F, toca posiciones de D con capo en el 3, o de E con capo en el 1.\n- Afinar toda la guitarra más abajo.' } ] },
      { id: 'g40', title: 'Adapta una canción a quien canta', goal: 'Elegir el tono, los acordes y el capo para una voz.', steps: [
        { t: 'texto', title: 'De una voz a otra', text: 'Entre una canción pensada para mujer y una pensada para hombre suele haber una **cuarta** o una **quinta**: cinco o siete semitonos. Mover la canción cinco hacia abajo o siete hacia arriba lleva al mismo tono.\n\nPero no lo adivines. Mide la voz, mide la canción y mueve lo justo. Cuanto menos la muevas, más se parecerá a la original.' },
        { t: 'tono', title: 'Haz la prueba completa', text: 'Esta melodía va de {D4!} a {E5!}. Mira cuánto hay que moverla para tu voz y cambia de cantante para comparar.', song: 'G D Em C', span: [62, 76], pattern: 'D-DU-UDU', bpm: 84 },
        { t: 'lista', title: 'En el ensayo', items: ['Probamos el coro primero, no la estrofa.', 'Quien canta lo repitió tres veces sin cansarse.', 'Probamos también un semitono arriba y uno abajo.', 'Anoté el tono, el capo y las posiciones al lado del título.'] },
        { t: 'pregunta', q: 'La recomendación es bajar dos semitonos una canción en A. ¿Qué anotas?', options: ['Tono de G, sin capo', 'Tono de A, capo en el 2', 'Tono de B, sin capo'], ok: 0, why: 'A menos dos semitonos es G, y G se toca con posiciones abiertas.' },
        { t: 'texto', title: 'Con tus canciones', text: 'En **Herramientas**, abre **Tono para la voz**. Pega la letra con los acordes que ya sabes, canta el punto más bajo y el más alto, y la app te da el tono, los acordes nuevos y el capo. Guarda las voces de las personas con las que tocas.' } ] } ] } ] };

const piano: Course = {
  id: 'piano', title: 'Piano desde cero', text: 'Teclas, posición de cinco dedos, acordes, acompañamientos y las dos manos.', units: [
    { title: 'Las manos', lessons: [
      { id: 'p1', title: 'El teclado', goal: 'Encontrar cualquier {C4} en segundos.', steps: [
        { t: 'texto', title: 'Grupos de dos y de tres', fig: 'teclado', text: 'Las teclas negras forman grupos de dos y de tres. {C4} es la blanca justo a la izquierda de cada grupo de dos. El {C4} central queda cerca de la mitad del piano.' },
        { t: 'tocar', title: 'Busca los {C4}', notes: 'C4 C5 C3 C4' },
        { t: 'pregunta', q: '¿Qué hay a la izquierda de un grupo de tres negras?', options: ['{F4}', '{C4}', '{G4}'], ok: 0, why: '{F4} es la blanca a la izquierda del grupo de tres.' } ] },
      { id: 'p2', title: 'Postura y números', goal: 'Tocar con los dedos curvos y la muñeca suelta.', steps: [
        { t: 'texto', title: 'Del 1 al 5', fig: 'manos-piano', text: 'En las dos manos el pulgar es el **1** y el meñique el **5**. Imagina que sostienes una pelota pequeña: así queda la curva de los dedos.' },
        { t: 'lista', items: ['Los codos quedan a la altura del teclado.', 'La muñeca está recta y suelta.', 'Toco con la yema, cerca de la uña.', 'Los hombros están abajo.'] },
        { t: 'tocar', title: 'Cinco dedos', notes: 'C4 D4 E4 F4 G4 F4 E4 D4 C4' } ] },
      { id: 'p3', title: 'Leer en dos claves', goal: 'Reconocer {C4} en las dos claves.', steps: [
        { t: 'partitura', text: 'La mano derecha lee en clave de sol y la izquierda en clave de fa. El {C4} central vive entre las dos.', def: { fifths: 0, notes: 'C4q D4 E4 F4 | G4w |', left: 'C4q B3 A3 G3 | F3w |' } },
        { t: 'ejercicio', def: { title: 'Mano derecha en do', fifths: 0, tempo: 80, notes: 'C4q D4 E4 F4 | G4 G4 G4h | G4q F4 E4 D4 | C4w | C4q E4 G4 E4 | D4 F4 E4 C4 | D4h G4 | C4w |' } } ] } ] },
    { title: 'Dos manos', lessons: [
      { id: 'p4', title: 'Escala de {C4}', goal: 'Pasar el pulgar por debajo.', steps: [
        { t: 'texto', title: '1 2 3 1 2 3 4 5', text: 'Después del 3, el pulgar pasa por debajo y toca {F4}. Muévelo mientras suena el 2, para que llegue sin apuro. Al bajar, el 3 pasa por encima del pulgar.' },
        { t: 'tocar', notes: 'C4 D4 E4 F4 G4 A4 B4 C5 B4 A4 G4 F4 E4 D4 C4' } ] },
      { id: 'p5', title: 'Acordes de tres notas', goal: 'Tocar C, F y G con la mano izquierda.', steps: [
        { t: 'texto', title: 'Una sí, una no', text: 'Un acorde de tres notas se arma saltando teclas blancas: {C4}, {E4}, {G4}. Mueve la misma forma a {F4} y a {G4}.' },
        { t: 'ejercicio', def: { title: 'Tres acordes', fifths: 0, tempo: 66, notes: '[C4 E4 G4]w | [F4 A4 C5]w | [G4 B4 D5]w | [C4 E4 G4]w | [C4 E4 G4]h [F4 A4 C5] | [G4 B4 D5]h [C4 E4 G4] |' } } ] },
      { id: 'p6', title: 'Las dos manos juntas', goal: 'Tocar el Himno a la alegría.', steps: [
        { t: 'texto', title: 'Primero por separado', text: 'Aprende cada mano sola hasta que salga sin pensar. Luego júntalas al 40 % de velocidad, dos compases a la vez.' },
        { t: 'cancion', title: 'Himno a la alegría', song: 'alegria-piano' }, { t: 'cancion', title: 'Minueto en sol', song: 'minueto-piano' } ] } ] } ] };

const teoria: Course = {
  id: 'teoria', title: 'Leer música', text: 'Lo que necesitas para entender una partitura, con cualquier instrumento.', units: [
    { title: 'Ritmo y notas', lessons: [
      { id: 't1', title: 'Pentagrama y claves', goal: 'Saber qué nota marca cada clave.', steps: [
        { t: 'partitura', title: 'Clave de sol', text: 'Las líneas, de abajo hacia arriba, son {E4}, {G4}, {B4}, {D5} y {F5}. Los espacios son {F4}, {A4}, {C5} y {E5}.', def: { fifths: 0, notes: 'E4q G4 B4 D5 | F5 F4 A4 C5 | E5w |' } },
        { t: 'partitura', title: 'Clave de fa', text: 'La cuarta línea es {F3}. La usan la mano izquierda del piano, el violonchelo, el contrabajo y el bajo.', def: { fifths: 0, clef: 'F', notes: 'G2q B2 D3 F3 | A3w |' } },
        { t: 'pregunta', q: '¿Qué nota es?', options: ['{A4}', '{C5}', '{E5}'], ok: 1, why: 'El tercer espacio de la clave de sol es {C5}.', score: { notes: 'C5w |' } } ] },
      { id: 't2', title: 'Compás y pulso', goal: 'Entender 4/4, 3/4 y 6/8.', steps: [
        { t: 'texto', title: 'Dos números', text: 'El de **arriba** dice cuántos tiempos hay en cada compás. El de **abajo** dice qué figura vale un tiempo: 4 es la negra y 8 es la corchea.\n\nEn 6/8 hay seis corcheas, pero se sienten dos pulsos grandes de tres.' },
        { t: 'partitura', title: 'Tres ejemplos', def: { fifths: 0, beats: 3, notes: 'C5q C5 C5 | C5h C5q | C5h. |' } },
        { t: 'pregunta', q: '¿Cuántas negras caben en un compás de 3/4?', options: ['3', '4', '6'], ok: 0, why: 'El número de arriba es 3 y el de abajo, 4, indica negras.' } ] },
      { id: 't3', title: 'Puntillos, ligaduras y silencios', goal: 'Leer duraciones que no son exactas.', steps: [
        { t: 'partitura', title: 'El puntillo suma la mitad', text: 'Una blanca con puntillo dura tres tiempos. Una negra con puntillo, uno y medio.', def: { fifths: 0, notes: 'C5h. C5q | C5q. C5e C5h |' } },
        { t: 'partitura', title: 'Ligadura de duración', text: 'Une dos notas iguales: se toca una sola vez y dura la suma de las dos.', def: { fifths: 0, notes: 'C5h.~ C5q | C5h~ C5 | C5w |' } },
        { t: 'partitura', title: 'Silencios', text: 'Cada figura tiene su silencio. Se cuentan igual que las notas.', def: { fifths: 0, notes: 'C5q r C5 r | C5e r C5 r C5q r | C5h r | rw |' } } ] } ] },
    { title: 'Tonalidad', lessons: [
      { id: 't4', title: 'Sostenidos y bemoles', goal: 'Leer la armadura y las alteraciones.', steps: [
        { t: 'texto', title: 'Medio tono', text: 'El **sostenido ♯** sube la nota medio tono. El **bemol ♭** la baja medio tono. El **becuadro ♮** quita la alteración.\n\nLos que están junto a la clave forman la **armadura** y valen para toda la pieza. Los que aparecen junto a una nota valen solo hasta el final del compás.' },
        { t: 'partitura', title: 'Con armadura', text: 'Dos sostenidos: todas las {F4} y las {C5} suben medio tono.', def: { fifths: 2, notes: 'D4q F#4 A4 C#5 | D5w |' } },
        { t: 'pregunta', q: '¿{F#4} y {Gb4} suenan igual en el piano?', options: ['Sí', 'No'], ok: 0, why: 'Es la misma tecla con dos nombres. El nombre depende de la tonalidad.' },
        { t: 'texto', title: 'En la app', text: 'En Ajustes puedes mostrar ♯ y ♭ en todos los nombres, solo en los que se salen de la tonalidad o en ninguno.' } ] },
      { id: 't5', title: 'Escalas mayores y menores', goal: 'Construir una escala desde cualquier nota.', steps: [
        { t: 'texto', title: 'La fórmula mayor', text: 'Tono, tono, medio, tono, tono, tono, medio. Desde {C4} salen solo teclas blancas. Desde {G4} hace falta {F#4} para que la fórmula se cumpla.\n\nLa **menor natural** es: tono, medio, tono, tono, medio, tono, tono.' },
        { t: 'partitura', title: '{G4} mayor', def: { fifths: 1, notes: 'G4q A4 B4 C5 | D5 E5 F#5 G5 |' } },
        { t: 'pregunta', q: '¿Dónde está el primer medio tono de la escala mayor?', options: ['Entre 2 y 3', 'Entre 3 y 4', 'Entre 4 y 5'], ok: 1, why: 'Entre el tercer y cuarto grado, y otro entre el séptimo y el octavo.' } ] },
      { id: 't6', title: 'Intervalos y acordes', goal: 'Medir distancias y formar acordes.', steps: [
        { t: 'texto', title: 'Contar semitonos', text: 'Una **tercera mayor** son 4 semitonos y una **menor** 3. Una **quinta justa** son 7.\n\nAcorde mayor: tercera mayor y quinta. Acorde menor: tercera menor y quinta. Cambia una sola nota y cambia el ánimo.' },
        { t: 'partitura', title: 'Mayor y menor', def: { fifths: 0, notes: '[C4 E4 G4]h [C4 Eb4 G4] | [A4 C#5 E5]h [A4 C5 E5] |' } },
        { t: 'pregunta', q: '¿Qué nota cambia de C a Cm?', options: ['La tercera', 'La quinta', 'La raíz'], ok: 0, why: '{E4} baja a {Eb4}.' },
        { t: 'texto', title: 'Entrena', text: 'Los ejercicios **Intervalos** y **Acordes** de la sección Oído te ayudan a reconocerlos sin verlos.' } ] } ] } ] };

/** Suma las lecciones de ampliación. La que cierra el violín («Qué sigue») queda al final. */
const grow = (c: Course, last?: string): Course => { const end = c.units.flatMap((u) => u.lessons).find((l) => l.id === last); return { ...c, units: [...c.units.map((u) => ({ ...u, lessons: u.lessons.filter((l) => l !== end) })), ...moreFor(INSTRUMENTS.find((i) => i.id === c.id)!), ...(end ? [{ title: 'Para seguir', lessons: [end] }] : [])] }; };
/** Campos que se leen: los demás son datos (notas, acordes, identificadores). */
const TEXTS = new Set(['title', 'text', 'goal', 'q', 'options', 'why', 'items']);
export const COURSES: Course[] = trAll([grow(violin, 'v27'), grow(guitarra), grow(piano), ...INSTRUMENTS.filter((i) => !['violin', 'guitarra', 'piano'].includes(i.id)).map(basicCourse), { ...teoria, units: [...teoria.units, ...MORE_THEORY] }], TEXTS);
export const ALL = COURSES.flatMap((course) => course.units.flatMap((unit) => unit.lessons.map((lesson) => ({ course, unit, lesson }))));
export const courseFor = (ins: string) => COURSES.find((c) => c.id === ins) ?? teoria;
export const lessonsOf = (c: Course) => c.units.flatMap((u) => u.lessons);
/** Siguiente lección. `start` es donde el test de nivel recomendó empezar; vacío, si ya domina el curso. */
export function nextLesson(ins: string, done: Record<string, number>, start?: string) {
  const course = courseFor(ins), l = lessonsOf(course), from = start === '' ? l.length : Math.max(0, l.findIndex((x) => x.id === start)), lesson = l.slice(from).find((x) => !done[x.id]);
  return lesson ? { course, lesson, at: l.indexOf(lesson) + 1, done: l.filter((x) => done[x.id]).length, total: l.length } : null;
}

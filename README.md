# Cuerdas Novatas

Aprende violín, guitarra y piano con tu propio instrumento. La app te escucha por el micrófono y te muestra, nota por nota, si estás afinado, alto o bajo, sin detener la canción.

Funciona sin internet en Android, Windows y Linux, en español y en inglés. Es gratis, no tiene anuncios ni cuentas, y ni tu audio ni tus fotos salen del equipo ([privacidad](PRIVACIDAD.md)).

**Página de la app:** https://cifras-analisis.github.io/Cuerdas-Novatas/ ([in English](https://cifras-analisis.github.io/Cuerdas-Novatas/en/))

*Cuerdas Novatas teaches violin, guitar and piano with live pitch feedback. It works offline and is free. The app opens in Spanish: tap EN on the first screen, or in Ajustes, to switch it to English.*

![Práctica con afinación en tiempo real](docs/practica.jpg)

## Descargar

Los instaladores están en [Releases](https://github.com/Cifras-Analisis/Cuerdas-Novatas/releases/latest).

| Sistema | Archivo | Cómo instalar |
| --- | --- | --- |
| Android 8 o superior | `Cuerdas-Novatas-1.3.1.apk` | Ábrelo en el teléfono y permite instalar apps de esa fuente. |
| Windows 10 y 11 | `Cuerdas-Novatas-1.3.1-Windows-instalador.exe` | Ejecútalo. No está firmado: si aparece SmartScreen, elige «Más información» y «Ejecutar de todas formas». |
| Debian, Ubuntu, Mint | `Cuerdas-Novatas-1.3.1-Linux.deb` | `sudo apt install ./Cuerdas-Novatas-1.3.1-Linux.deb` |
| Otros Linux de 64 bits | `Cuerdas-Novatas-1.3.1-Linux.tar.gz` | Descomprime y ejecuta `./cuerdas-novatas`. |

Las descargas pesan entre 160 y 280 MB porque incluyen los modelos que leen partituras sin conexión. Cada versión trae `SHA256SUMS.txt`: en [SECURITY.md](SECURITY.md) se explica cómo comprobar que tu archivo es el original.

## Qué hace

**Afinación en tiempo real.** Tocas junto con la app y cada nota se pinta de verde si está afinada, de blanco con ↑ si está alta y de rojo con ↓ si está baja, con los cents exactos. La tarjeta del diapasón toma el mismo color, así lo ves de reojo. Al terminar ves qué notas te cuestan más y puedes repasar solo esos compases.

**El micrófono ignora a la app.** Aunque suenen la melodía y el metrónomo por el altavoz, la app los resta de lo que oye y califica solo tu instrumento.

**Partitura desde fotos o PDF.** Fotografía las hojas impresas o abre un PDF y la app las convierte en una sola partitura que se puede tocar y corregir. Puedes mezclar fotos, imágenes y PDF, cambiar el orden, girar cada hoja y agregar más después. Toma el título y el autor de la hoja. Al tocar una nota, te señala en qué hoja y dónde la leyó. También abre MusicXML, MXL y MIDI.

**Tablaturas y acordes.** Pega una tablatura, compártela desde el navegador en Android o abre un archivo de Guitar Pro (`.gp3` a `.gp`), de texto o ABC. Puedes leerla tal cual, ajustada al ancho de la pantalla y con desplazamiento automático, o pasarla a partitura para tocarla con la app. Entiende la cejilla y las afinaciones distintas. En guitarra, bajo y parecidos, cualquier partitura se puede ver como partitura, como tablatura o las dos juntas.

**Buscar partituras libres.** En Tocar, Internet, la app busca en tres bibliotecas abiertas y trae la partitura directamente: 1602 piezas de piano de dominio público publicadas en MuseScore, casi 200 cuartetos de cuerda y miles de melodías celtas. También abre en tu navegador la búsqueda de MuseScore, LaCuerda, Ultimate Guitar, IMSLP, Mutopia y ABCnotation.

**Dónde poner los dedos.** Cada nota lleva un punto con el color y el número del dedo, y debajo su letra. En el diapasón, los trastes se numeran abajo y las próximas notas se ven más transparentes. Puedes elegir C D E o Do Re Mi, y mostrar los sostenidos y bemoles siempre, solo cuando se salen de la tonalidad, o nunca.

**Controles sencillos.** Reiniciar, Atrás, Tocar o Pausar, Adelante y Repetir, siempre a la vista. Toca una nota y la canción sigue desde ella. Al crear el primer usuario, un tutorial de un minuto enseña a usarlos con una canción corta; se puede repetir desde Ajustes.

**Practicar por partes.** Pulsa Repetir y elige la parte A, B, C o D, o arrastra las marcas Inicio y Final sobre la partitura.

**Test de nivel.** Mide afinación, pulso, lectura, oído y teoría, y te dice en qué lección comenzar.

**Plan de práctica.** Al crear un usuario, la app propone cuántos minutos practicar al día y cómo repartirlos. Con el test de nivel la propuesta se ajusta a lo que ya sabes. También puedes elegir tu propio tiempo y los días.

**Recordatorios.** Un aviso a la hora que elijas, solo los días de práctica y solo si aún no cumpliste la meta. En Windows y Linux puede avisar con la app cerrada, si lo activas.

**Español e inglés.** La app abre en español. El idioma se cambia en la primera pantalla o en Ajustes, y cubre también las lecciones.

**Usuarios.** Cada persona guarda aparte sus avances, ajustes y grabaciones en el mismo equipo.

**Lecciones.** 326 en total: 37 de violín, 50 de guitarra, 18 de piano, 16 de lectura musical y entre 16 y 25 para cada uno de los demás instrumentos. Van desde sostener el instrumento hasta la tercera posición, los dobles y el vibrato en violín, y las cejillas, los solos y los arreglos en guitarra. Cada instrumento tiene lo suyo: bajo que camina, trémolo de mandolina, pasillo y bambuco en tiple, golpe trancado en cuatro. La app comprueba con el micrófono lo que tocas. En guitarra hay una unidad para acompañar canciones improvisando y otra para llevar una canción al tono de quien canta.

**Tono para la voz.** Mide hasta dónde llega una voz, compárala con la canción y la app te dice cuánto mover los acordes, cómo quedan y en qué traste poner el capo. Puedes pegar la letra con sus acordes y guardar varias voces.

**Repertorio.** 112 partituras sin conexión: piano clásico, melodías con acordes de folclor, música latina, jazz, blues y Navidad, temas de dominio público que se oyen en películas y videojuegos, y seis piezas originales. Aparte hay 23 canciones conocidas de rock y pop con su serie de acordes para acompañar.

**Oído.** Afinación fina, intervalos, acordes, escalas, grados, progresiones, dictado rítmico y melódico con frases distintas cada vez, eco con tu instrumento, y canto de octavas, terceras y quintas.

**Herramientas.** Afinador, metrónomo, nota pedal, escalas y arpegios, diccionario de acordes, círculo de quintas, lectura de notas, diapasón, grabadora y tono para la voz.

El instrumento se elige en Inicio y toda la app se ajusta a él: violín, viola, violonchelo, contrabajo, guitarra, bajo, ukelele, tiple colombiano, cuatro llanero, mandolina, piano y voz.

| Corregir lo leído en la foto | Practicar en el teléfono |
| --- | --- |
| ![Editor con la foto al lado](docs/foto.jpg) | ![Práctica en un teléfono](docs/telefono.jpg) |

## Qué tan bien funciona

Medido con las pruebas de este repositorio, en un computador de 12 hilos:

| Prueba | Resultado |
| --- | --- |
| Violín, 126 notas del Minueto en sol con desafinaciones de −26 a +33 cents | 125 calificadas bien, error medio de 1,9 cents |
| Lo mismo, con la melodía y el metrónomo entrando por el micrófono | 126 de 126 calificadas bien, error medio de 3,1 cents |
| Bajo, contrabajo y violonchelo, 42 notas cada uno con desafinaciones de −40 a +40 cents | 126 calificadas bien, error medio de 0,7 cents |
| Voz grave, de Mi 2 a Do 4, con el violín elegido | Todas las notas reconocidas, también con un micrófono de teléfono que recorta los graves |
| La app suena y nadie toca, 42 notas | 42 marcadas como no tocadas |
| Piano a dos manos, 46 notas | 46 reconocidas; 45 con la app sonando |
| Lectura de foto: Minueto en sol, Greensleeves, Himno a la alegría y Minueto a dos manos | 309 de 309 notas con altura y duración correctas, entre 31 y 39 segundos por hoja |
| PDF de dos hojas: Gimnopedia n.º 1 a dos manos | 455 de 455 notas y 78 de 78 compases, 136 segundos |

Hay que leer estas cifras con cuidado. Los instrumentos son grabaciones que entran por un micrófono simulado, y tanto la voz grave como las fotos se generaron por computador, estas últimas con perspectiva, curvatura, sombra y ruido. Con un instrumento en una sala ruidosa o una foto borrosa los resultados bajan.

Límites conocidos:

- Si la app toca la melodía por el altavoz a la vez que tú, con guitarra y bajo se le pueden escapar partes de las primeras notas, mientras aprende a separar su propio sonido del tuyo. Con audífonos no pasa.
- Las teclas más graves del piano, tocadas muy suave, se pierden en los teléfonos que recortan mucho los graves.
- En las fotos no se leen la escritura a mano ni los números de tablatura. Las tablaturas entran como texto o Guitar Pro.
- Una tablatura de texto casi nunca dice cuánto dura cada nota. La app lo calcula por la separación entre los números, así que hay que compararla con la canción. Los archivos de Guitar Pro sí traen el ritmo.
- MuseScore y Ultimate Guitar no permiten que otras apps descarguen de ellos, y LaCuerda no publica una vía para hacerlo. Los tres se abren en el navegador y tú traes el archivo o el texto.
- La música con derechos de autor, como la de películas, videojuegos o rock en español, no viene con la app. En la pestaña Internet hay accesos para buscar cada partitura en su página o en tiendas y luego abrirla aquí.
- Con varias notas a la vez, la app comprueba que suenen, pero no mide la afinación de cada una. Tampoco distingue siempre una nota de su octava.
- Restar el sonido de la app se midió con un altavoz simulado, no en teléfonos reales. Necesita un par de segundos para aprender cómo suena tu equipo, y si tocas mucho más bajo que el altavoz puede no oírte. Con audífonos mide mejor.
- Android puede atrasar un recordatorio unos minutos para cuidar la batería, y algunos teléfonos cierran las apps que llevan días sin abrirse. En Linux, los recordatorios con la app cerrada dependen del escritorio que uses.
- El título de las hojas se lee con un modelo de español; en otros idiomas puede equivocarse en alguna letra.
- En un teléfono, leer una foto tarda más que en un computador.

## Desarrollo

Requiere Node 22 o superior.

```bash
npm install
npm run modelos    # descarga los modelos del lector (160 MB)
npm run dev        # http://localhost:5173
npm test           # pruebas
```

| Orden | Resultado |
| --- | --- |
| `npm run build` | App web en `dist/` |
| `npm run desktop` | Abre la versión de escritorio |
| `npm run pagina` | Página web en `docs/`. Se corre al cambiar de versión |
| `npm run dist:win` | Instalador de Windows |
| `npm run dist:linux` | `.deb` y `.tar.gz` |
| `npm run apk` | APK firmado. Necesita JDK 17 o superior y el SDK de Android; no usa Gradle |
| `npm run apk -- --sin-firma` | APK sin firma, como lo necesita F-Droid. La receta está en [fdroid/](fdroid/org.cuerdasnovatas.app.yml) |
| `npm run omr` | Recompila el lector de partituras. Necesita Rust con `wasm32-unknown-unknown` |

Hay una sola base de código en TypeScript y Preact. Electron la muestra en el escritorio y un WebView en Android.

- `src/core/` contiene la música: detección de altura, calificación, digitación, MusicXML, reproducción y lector de fotos.
- `src/views/` y `src/components/` contienen la interfaz.
- `src/content/` contiene las lecciones y el repertorio.
- `src/i18n/en.json` contiene la traducción al inglés. `npm run textos` dice qué falta por traducir.
- `omr/` contiene el lector en Rust, con [los cambios hechos a homr-rs](omr/homr-rs/CAMBIOS.md).
- `public/partituras/` contiene las obras de dominio público que prepara `tools/repertorio.mjs`.
- `catalogo/` contiene las piezas que la app ofrece en línea. Puedes proponer más, siempre que sean de dominio público.

Dos pruebas se hacen con la app abierta: `tests/lector.html` lee una foto simulada y la compara con el original, y `tests/simulado.ts` toca por un micrófono simulado con la desafinación que le pidas. `node tests/escritorio.mjs` prueba la app de escritorio completa.

## Licencia y créditos

El código es [AGPL-3.0](LICENSE). Las piezas incluidas son de dominio público, tradicionales o escritas para esta app. De las canciones con derechos solo se incluyen los acordes.

- Uses [homr](https://github.com/liebharc/homr), licensed under AGPL-3.0. Homr model weights by the homr contributors, licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [homr-rs](https://github.com/pzfreo/homr-rs), AGPL-3.0, modificado para funcionar en varios hilos del navegador.
- [Verovio](https://www.verovio.org), LGPL-3.0, dibuja las partituras.
- [Tesseract](https://github.com/tesseract-ocr/tesseract) y [tesseract.js](https://github.com/naptha/tesseract.js), Apache-2.0, leen el título de las hojas.
- [PDF.js](https://github.com/mozilla/pdf.js) de Mozilla, Apache-2.0, abre los PDF.
- [alphaTab](https://github.com/CoderLine/alphaTab), MPL-2.0, abre los archivos de Guitar Pro.
- Buscadores en línea: [Keyframe library](https://github.com/NobiDevs/keyframe-library), con piezas de [PDMX](https://zenodo.org/records/15571083) (Long y otros, 2024), CC BY 4.0; [Segno](https://library.segno.band/) con cuartetos de OpenScore, CC0; y [The Session](https://thesession.org/).
- Partituras de piano de [MuseTrainer Library](https://github.com/musetrainer/library), dominio público. Melodías con acordes de [OpenEWLD](https://github.com/00sapo/OpenEWLD), licencia MIT, de Federico Simonetta.
- Sonidos FluidR3 GM de Frank Wen, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), a través de [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts).
- Tipografías Bodoni Moda y Albert Sans, SIL Open Font License.

// Escribe la página web de la app en docs/ (GitHub Pages): español en docs/index.html e inglés en docs/en/index.html.
// Toma la versión de package.json para los enlaces de descarga. Se corre con: npm run pagina
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const BASE = 'https://cifras-analisis.github.io/Cuerdas-Novatas/', REPO = 'https://github.com/Cifras-Analisis/Cuerdas-Novatas', CASA = 'https://cifras-analisis.github.io/';

const TEXTS = {
  es: {
    path: '', up: '', locale: 'es_CO', skip: 'Ir al contenido', langs: 'Idioma',
    title: 'Cuerdas Novatas: aprende violín, guitarra y piano gratis, sin internet',
    desc: 'App gratis para aprender violín, guitarra y piano. Te oye por el micrófono y muestra si estás afinado, alto o bajo. Lee partituras desde fotos. Android, Windows y Linux.',
    download: 'Descargar',
    h1: 'Toca. La app te dice si estás afinado.',
    lead: 'Cuerdas Novatas enseña violín, guitarra, piano y otros instrumentos con el tuyo en las manos. Te oye por el micrófono y pinta cada nota mientras tocas, sin detener la canción.',
    main: { android: 'Descargar para Android', windows: 'Descargar para Windows', deb: 'Descargar para Linux' },
    all: 'Ver todas las descargas',
    free: 'Gratis, sin anuncios ni cuentas. Funciona sin internet en Android, Windows y Linux.',
    try: { title: 'Prueba esta cuerda de violín', help: 'Mantén el dedo sobre la cuerda y deslízalo hasta el círculo punteado. Suena.', after: 'Eran las notas del Himno a la alegría. Toca la cuerda para empezar otra vez.', finger: 'Dedo sobre la cuerda D. Muévelo con las flechas.', notes: 'Notas de la melodía', ok: 'Afinado', high: 'alto', low: 'bajo', done: '¡Seis notas afinadas!' },
    play: { h: 'Lo ves de reojo mientras tocas', p: 'Suena la canción, avanza la partitura y la tarjeta de abajo toma el color de tu afinación. Al terminar sabes qué notas te cuestan más y repites solo esos compases.', ok: ['Verde', 'Estás afinado.'], high: ['Blanco con ↑', 'Quedaste alto. El número dice cuántos cents.'], low: ['Rojo con ↓', 'Quedaste bajo. Acerca un poco el dedo al puente.'], pc: 'Práctica del Minueto en sol en un computador, con notas en verde, blanco y rojo según la afinación', phone: 'Práctica del Himno a la alegría en un teléfono, con la tarjeta en verde: Afinado' },
    photo: { h: 'De la hoja de papel a la pantalla', p: ['Toma una foto de tus partituras o abre un PDF. La app lee las notas, las figuras y la tonalidad, y te deja la partitura lista para tocar. Puede tener varias hojas.', 'Si lee algo mal, tocas la nota y ves en qué parte de la foto la encontró, para corregirla. También abre MusicXML, MIDI, Guitar Pro y tablaturas de texto.'], alt: 'A la izquierda, la foto de una partitura impresa; a la derecha, la misma música leída por la app' },
    index: { h: 'Qué más trae', rows: [
      ['Los dedos, con color y número', 'Cada nota lleva un punto con el dedo que va y su nombre debajo. En el diapasón ves dónde ponerlo y cuál sigue. Eliges C D E o Do Re Mi, y cuándo mostrar sostenidos y bemoles.'],
      ['326 lecciones', '37 de violín, 50 de guitarra, 18 de piano, 16 de lectura musical y entre 16 y 25 para cada uno de los demás instrumentos. La app comprueba con el micrófono lo que tocas.'],
      ['Test de nivel y plan diario', 'Mide afinación, pulso, lectura, oído y teoría, y te dice en qué lección empezar. Luego propone cuántos minutos practicar al día y te avisa a la hora que elijas.'],
      ['Tu micrófono, no el altavoz', 'La app resta su propio sonido y el del metrónomo de lo que oye, para calificar solo tu instrumento. Con audífonos mide mejor.'],
      ['Entrenar el oído', 'Intervalos, acordes, escalas, progresiones, dictado rítmico y melódico, y un eco: la app toca una frase y tú la repites con tu instrumento.'],
      ['Canciones a tu voz', 'Mide hasta dónde llega una voz, la compara con la canción y te dice cuánto mover los acordes y dónde poner el capo.'],
      ['Repertorio', '112 partituras para tocar sin conexión, de Bach a música latina, y 23 canciones conocidas de rock y pop con sus acordes para acompañar.'],
      ['Herramientas', 'Afinador, metrónomo, nota pedal, escalas, diccionario de acordes, círculo de quintas, grabadora y diapasón.'],
    ] },
    who: { h: 'Para doce instrumentos', p: 'Violín, viola, violonchelo, contrabajo, guitarra, bajo, ukelele, tiple colombiano, cuatro llanero, mandolina, piano y voz.' },
    get: { h: 'Descargar', p: (v) => `Versión ${v}. Pesa bastante porque trae los modelos que leen partituras sin internet.`,
      android: ['Android 8 o superior', 'Ábrelo en el teléfono y permite instalar apps de esa fuente.'],
      windows: ['Windows 10 y 11', 'El instalador no tiene firma pagada. Si aparece el aviso azul de SmartScreen, elige «Más información» y «Ejecutar de todas formas».'],
      deb: ['Debian, Ubuntu y Mint', 'Instálalo con doble clic o con <code>sudo apt install ./archivo.deb</code>'],
      tar: ['Otros Linux de 64 bits', 'Descomprime y ejecuta <code>./cuerdas-novatas</code>'],
      note: `Descarga la app solo desde aquí o desde <a href="${REPO}/releases/latest">su página en GitHub</a>. Cada versión trae un archivo de comprobación, y en <a href="${REPO}/blob/main/SECURITY.md">SECURITY.md</a> se explica cómo usarlo para saber que tu descarga es la original.` },
    facts: { h: 'Qué tan bien oye y qué tan bien lee', p: 'Medido con las pruebas del proyecto, con grabaciones por un micrófono simulado y fotos generadas por computador.', rows: [
      ['Violín, 126 notas del Minueto en sol con desafinaciones a propósito', '125 calificadas bien, con un error medio de 1,9 cents'],
      ['Lo mismo, con la canción y el metrónomo sonando por el altavoz', '126 de 126 calificadas bien'],
      ['Bajo, contrabajo y violonchelo, 42 notas cada uno, también desafinadas a propósito', '126 calificadas bien, con un error medio de 0,7 cents'],
      ['Fotos de cuatro partituras impresas', '309 de 309 notas leídas bien, entre 31 y 39 segundos por hoja'],
    ], limits: ['En una sala ruidosa o con una foto borrosa, los resultados bajan.', 'No lee partituras escritas a mano.', 'Con acordes, comprueba que suenen las notas, pero no mide la afinación de cada una.', 'En un teléfono, leer una foto tarda más que en un computador.', 'La versión de Linux y los recordatorios de Android aún no se han probado en equipos reales.'] },
    faq: { h: 'Preguntas', rows: [
      ['¿Es gratis de verdad?', `Sí. No tiene anuncios, compras ni cuentas. El código es abierto, con licencia AGPL-3.0, y está en <a href="${REPO}">GitHub</a>.`],
      ['¿Qué pasa con mi audio y mis fotos?', `Se quedan en tu equipo. La app no los envía a ninguna parte. Lee la <a href="${REPO}/blob/main/PRIVACIDAD.md">política de privacidad</a>.`],
      ['¿Necesito saber leer partituras?', 'No. Cada nota trae el dedo y su nombre, y hay 16 lecciones de lectura desde cero.'],
      ['¿Sirve en iPhone, iPad o Mac?', 'Por ahora no. Hay versiones para Android, Windows y Linux.'],
      ['¿Para qué usa internet?', 'Solo para lo que tú pidas, como buscar partituras libres. Todo lo demás funciona sin conexión.'],
    ] },
    foot: { made: 'Cuerdas Novatas es un proyecto libre.', src: 'Código fuente', bug: 'Avisar de un error', priv: 'Privacidad', clean: 'Esta página no usa cookies ni rastreadores.', more: 'Otras apps gratis de la misma cuenta' },
    apps: ['Taller El Pistón', 'juego 3D para aprender mecánica diésel', 'Pintar por números', 'tu foto en una plantilla para pintar', 'Hilograma MyD', 'cuadros con clavos e hilo', 'Soroban y Mente', 'ábaco japonés y juegos de memoria'],
  },
  en: {
    path: 'en/', up: '../', locale: 'en_US', skip: 'Skip to content', langs: 'Language',
    title: 'Cuerdas Novatas: learn violin, guitar and piano free, offline',
    desc: 'Free app to learn violin, guitar and piano. It listens through the microphone and shows whether you are in tune, sharp or flat. Reads sheet music from photos. Android, Windows, Linux.',
    download: 'Download',
    h1: 'Play. The app tells you if you’re in tune.',
    lead: 'Cuerdas Novatas teaches violin, guitar, piano and other instruments with your own in your hands. It listens through the microphone and colours each note as you play, without stopping the song.',
    main: { android: 'Download for Android', windows: 'Download for Windows', deb: 'Download for Linux' },
    all: 'See all downloads',
    free: 'Free, with no ads and no accounts. Works offline on Android, Windows and Linux.',
    try: { title: 'Try this violin string', help: 'Hold your finger on the string and slide it to the dotted circle. It makes sound.', after: 'Those were notes from Ode to Joy. Touch the string to start again.', finger: 'Finger on the D string. Move it with the arrow keys.', notes: 'Notes of the melody', ok: 'In tune', high: 'sharp', low: 'flat', done: 'Six notes in tune!' },
    play: { h: 'You see it at a glance while you play', p: 'The song plays, the score moves along and the card below takes the colour of your tuning. When you finish, you know which notes are hardest for you and can repeat just those bars.', ok: ['Green', 'You are in tune.'], high: ['White with ↑', 'You are sharp. The number tells you how many cents.'], low: ['Red with ↓', 'You are flat. Move the finger a little towards the bridge.'], pc: 'Practising the Minuet in G on a computer, with notes in green, white and red according to the tuning', phone: 'Practising Ode to Joy on a phone, with the green card: In tune' },
    photo: { h: 'From the paper to the screen', p: ['Take a photo of your sheet music or open a PDF. The app reads the notes, their lengths and the key, and leaves the score ready to play. It can have several pages.', 'If it gets something wrong, tap the note to see where on the photo it was read, and correct it. It also opens MusicXML, MIDI, Guitar Pro and text tabs.'], alt: 'On the left, the photo of a printed score; on the right, the same music as read by the app' },
    index: { h: 'What else is in it', rows: [
      ['Fingers, by colour and number', 'Each note has a dot with the finger to use and its name below. On the fingerboard you see where to put it and which one comes next. Choose C D E or Do Re Mi, and when to show sharps and flats.'],
      ['326 lessons', '37 for violin, 50 for guitar, 18 for piano, 16 for reading music and between 16 and 25 for each of the other instruments. The app checks what you play through the microphone.'],
      ['Level test and daily plan', 'It measures tuning, pulse, reading, ear and theory, and tells you which lesson to start with. Then it suggests how many minutes to practise a day and reminds you at the time you choose.'],
      ['Your microphone, not the speaker', 'The app subtracts its own sound and the metronome from what it hears, so it only marks your instrument. It measures better with headphones.'],
      ['Ear training', 'Intervals, chords, scales, progressions, rhythmic and melodic dictation, and an echo: the app plays a phrase and you repeat it on your instrument.'],
      ['Songs in your key', 'It measures how far a voice reaches, compares it with the song and tells you how much to move the chords and where to put the capo.'],
      ['Repertoire', '112 scores to play offline, from Bach to Latin music, and 23 well-known rock and pop songs with their chords.'],
      ['Tools', 'Tuner, metronome, drone, scales, chord dictionary, circle of fifths, recorder and fingerboard.'],
    ] },
    who: { h: 'For twelve instruments', p: 'Violin, viola, cello, double bass, guitar, bass, ukulele, Colombian tiple, cuatro llanero, mandolin, piano and voice.' },
    get: { h: 'Download', p: (v) => `Version ${v}. The files are large because they include the models that read sheet music offline. The app opens in Spanish: tap EN on the first screen to switch it to English.`,
      android: ['Android 8 or later', 'Open it on the phone and allow installing apps from that source.'],
      windows: ['Windows 10 and 11', 'The installer has no paid signature. If the blue SmartScreen notice appears, choose “More info” and “Run anyway”.'],
      deb: ['Debian, Ubuntu and Mint', 'Install it with a double click or with <code>sudo apt install ./file.deb</code>'],
      tar: ['Other 64-bit Linux', 'Unpack it and run <code>./cuerdas-novatas</code>'],
      note: `Only download the app from here or from <a href="${REPO}/releases/latest">its GitHub page</a>. Each version comes with a checksum file, and <a href="${REPO}/blob/main/SECURITY.md">SECURITY.md</a> (in Spanish) explains how to use it to know your download is the original.` },
    facts: { h: 'How well it hears and how well it reads', p: 'Measured with the project’s own tests, using recordings through a simulated microphone and computer-generated photos.', rows: [
      ['Violin, 126 notes of the Minuet in G, out of tune on purpose', '125 marked correctly, with an average error of 1.9 cents'],
      ['The same, with the song and the metronome coming out of the speaker', '126 of 126 marked correctly'],
      ['Bass, double bass and cello, 42 notes each, also out of tune on purpose', '126 marked correctly, with an average error of 0.7 cents'],
      ['Photos of four printed scores', '309 of 309 notes read correctly, in 31 to 39 seconds per page'],
    ], limits: ['In a noisy room or with a blurry photo, results drop.', 'It does not read handwritten scores.', 'With chords, it checks that the notes sound but does not measure the tuning of each one.', 'On a phone, reading a photo takes longer than on a computer.', 'The Linux version and the Android reminders have not been tested on real devices yet.'] },
    faq: { h: 'Questions', rows: [
      ['Is it really free?', `Yes. No ads, no purchases, no accounts. The code is open under the AGPL-3.0 licence and is on <a href="${REPO}">GitHub</a>.`],
      ['What happens to my audio and photos?', `They stay on your device. The app does not send them anywhere. Read the <a href="${REPO}/blob/main/PRIVACIDAD.md">privacy policy</a> (in Spanish).`],
      ['Do I need to read music?', 'No. Each note shows the finger and its name, and there are 16 reading lessons from scratch.'],
      ['Does it work on iPhone, iPad or Mac?', 'Not for now. There are versions for Android, Windows and Linux.'],
      ['What does it use the internet for?', 'Only for what you ask, such as searching for free scores. Everything else works offline.'],
    ] },
    foot: { made: 'Cuerdas Novatas is a free software project.', src: 'Source code', bug: 'Report a problem', priv: 'Privacy', clean: 'This page uses no cookies and no trackers.', more: 'Other free apps from the same account' },
    apps: ['Taller El Pistón', '3D game to learn diesel mechanics, in Spanish', 'Paint by numbers', 'your photo as a template to paint', 'Hilograma MyD', 'pictures with nails and thread', 'Soroban y Mente', 'Japanese abacus and memory games, in Spanish'],
  },
};

const star = (x, y, r, n = 5, fill = '#fff') => `<polygon fill="${fill}" points="${Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n - Math.PI / 2, k = i % 2 ? r * (n === 5 ? 0.4 : 0.45) : r; return `${(x + k * Math.cos(a)).toFixed(1)},${(y + k * Math.sin(a)).toFixed(1)}`; }).join(' ')}"/>`;
const JACK = '<path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="m0 0 30 20M30 0 0 20"/><path stroke="#c8102e" stroke-width="1.500" d="m0 0 30 20M30 0 0 20"/><path stroke="#fff" stroke-width="6.600" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/>';
const south = (s) => `<path fill="#012169" d="M0 0h30v20H0z"/><svg width="15" height="10" viewBox="0 0 30 20">${JACK}</svg>${s}`;
const FLAGS = {
  co: '<path fill="#fcd116" d="M0 0h30v10H0z"/><path fill="#003893" d="M0 10h30v5H0z"/><path fill="#ce1126" d="M0 15h30v5H0z"/>',
  ie: '<path fill="#169b62" d="M0 0h10v20H0z"/><path fill="#fff" d="M10 0h10v20H10z"/><path fill="#ff883e" d="M20 0h10v20H20z"/>',
  ca: '<path fill="#fff" d="M0 0h30v20H0z"/><path fill="#d80621" d="M0 0h7.500v20H0zM22.500 0H30v20h-7.500z"/><path fill="#d80621" transform="translate(15 10) scale(.00345)" d="m-90 2030 45-863a95 95 0 0 0-111-98l-859 151 116-320a65 65 0 0 0-20-73l-941-762 212-99a65 65 0 0 0 34-79l-186-572 542 115a65 65 0 0 0 73-38l105-247 423 454a65 65 0 0 0 111-57l-204-1052 327 189a65 65 0 0 0 91-27l332-652 332 652a65 65 0 0 0 91 27l327-189-204 1052a65 65 0 0 0 111 57l423-454 105 247a65 65 0 0 0 73 38l542-115-186 572a65 65 0 0 0 34 79l212 99-941 762a65 65 0 0 0-20 73l116 320-859-151a95 95 0 0 0-111 98l45 863z"/>',
  jm: '<path fill="#009b3a" d="M0 0h30v20H0z"/><path fill="#000" d="m0 0 15 10L0 20zM30 0 15 10l15 10z"/><path stroke="#fed100" stroke-width="3.800" d="m0 0 30 20M30 0 0 20"/>',
  nz: south([[22.5, 16, 2.1], [19.2, 8.6, 1.8], [22.5, 4, 1.8], [25.7, 7.5, 1.6]].map(([x, y, r]) => star(x, y, r + 0.9) + star(x, y, r, 5, '#c8102e')).join('')),
  au: south(star(7.5, 15, 3, 7) + star(22.5, 16.7, 1.5, 7) + star(19, 9.3, 1.5, 7) + star(22.5, 3.5, 1.5, 7) + star(25.8, 7.8, 1.5, 7)),
  us: `<path fill="#fff" d="M0 0h30v20H0z"/>${Array.from({ length: 7 }, (_, i) => `<path fill="#b22234" d="M0 ${((i * 40) / 13).toFixed(1)}h30v1.540H0z"/>`).join('')}<path fill="#3c3b6e" d="M0 0h13v10.770H0z"/>`,
  gb: JACK,
};
const flag = (n, c = '') => `<svg class="flag${c}" viewBox="0 0 30 20" fill="none" aria-hidden="true">${FLAGS[n]}</svg>`;

const RIBBONS = `<svg class="ribbons" viewBox="0 0 800 520" preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><defs><linearGradient id="c1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a5218"/><stop offset=".25" stop-color="#e9bf5c"/><stop offset=".42" stop-color="#fff3c6"/><stop offset=".6" stop-color="#d49d37"/><stop offset="1" stop-color="#6d4712"/></linearGradient><linearGradient id="c2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5c3c0f"/><stop offset=".35" stop-color="#c08a2c"/><stop offset=".55" stop-color="#ffe9a8"/><stop offset=".8" stop-color="#b17c25"/><stop offset="1" stop-color="#4d320c"/></linearGradient></defs><path d="M590-10C560 60 610 118 676 146S790 196 810 262V214C786 160 742 132 696 108S628 50 648-10Z" fill="url(#c1)"/><path d="M648-10C628 50 650 84 696 108 660 104 606 84 600 30 598 10 604-4 610-10Z" fill="url(#c2)"/><path d="M572-10C540 70 592 134 664 164S784 220 806 290" fill="none" stroke="url(#c1)" stroke-width="2"/><path d="M700-10C696 30 730 66 810 84" fill="none" stroke="url(#c2)" stroke-width="1.500" opacity=".7"/></svg>`;

// El diapasón de la portada: las líneas claras son los lugares de los dedos 1 a 4
const fret = (s) => (90 + 875 * ((1 - 2 ** (-s / 12)) / (1 - 2 ** (-8.2 / 12)))).toFixed(1);
const NECK = `<svg viewBox="0 0 1000 236" preserveAspectRatio="none" aria-hidden="true"><path d="M90 14V206" stroke="#f8f2e4" stroke-width="7"/>${[1, 2, 3, 4, 5, 6, 7, 8].map((s) => `<path d="M${fret(s)} 18V202" stroke="#f8f2e4" stroke-width="${[2, 4, 5, 7].includes(s) ? 2.5 : 1}" opacity="${[2, 4, 5, 7].includes(s) ? 0.75 : 0.25}"/>`).join('')}<g fill="none" stroke="#e9c46a" vector-effect="non-scaling-stroke"><path d="M0 30H1000" stroke-width="1.200"/><path d="M0 90H1000" stroke-width="1.800"/><path id="cuerda-d" d="M0 150H1000" stroke-width="2.800"/><path d="M0 200H1000" stroke-width="3.600"/></g></svg>`;

const SIZES = { android: ['.apk', '169 MB'], windows: ['-Windows-instalador.exe', '254 MB'], deb: ['-Linux.deb', '268 MB'], tar: ['-Linux.tar.gz', '267 MB'] };

export function pages(version) {
  const file = (so) => `${REPO}/releases/download/v${version}/Cuerdas-Novatas-${version}${SIZES[so][0]}`;
  const html = (lang) => {
    const t = TEXTS[lang], a = `${t.up}pagina/`, url = BASE + t.path;
    const data = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Cuerdas Novatas', url, description: t.desc, applicationCategory: 'EducationalApplication', operatingSystem: 'Android 8+, Windows 10, Windows 11, Linux', softwareVersion: version, downloadUrl: `${REPO}/releases/latest`, inLanguage: ['es', 'en'], isAccessibleForFree: true, license: `${REPO}/blob/main/LICENSE`, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, screenshot: `${BASE}pagina/computador-${lang}.webp` };
    const langs = [['es', 'ES', 'Español', ['co']], ['en', 'EN', 'English', ['jm', 'ie', 'ca', 'au', 'nz', 'us', 'gb']]].map(([id, code, name, fl]) => `<a href="${t.up}${TEXTS[id].path}" hreflang="${id}" lang="${id}" aria-label="${name}"${id === lang ? ' aria-current="page"' : ''}>${code}<span>${fl.map((f, i) => flag(f, i > 0 ? ' more' : '')).join('')}</span></a>`).join('');
    const { try: y, play: p, photo: f, get: g, facts: k, foot: o } = t;
    const links = ['Taller-El-Piston/', `pintar-por-numeros/acerca/${t.path}`, `Hilograma-MyD/acerca/${t.path}`, 'Soroban-Mente/acerca/'];
    return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<title>${t.title}</title>
<meta name="description" content="${t.desc}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="es" href="${BASE}">
<link rel="alternate" hreflang="en" href="${BASE}en/">
<link rel="alternate" hreflang="x-default" href="${BASE}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Cuerdas Novatas">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${t.desc}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:image" content="${BASE}pagina/portada-${lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#080706">
<link rel="icon" type="image/png" href="${a}icono.png">
<link rel="preload" as="font" type="font/woff2" href="${a}bodoni-moda-latin-opsz-normal.woff2" crossorigin>
<link rel="stylesheet" href="${a}estilo.css">
<script src="${a}pagina.js" defer></script>
<script type="application/ld+json">${JSON.stringify(data)}</script>
</head>
<body>
<a class="skip" href="#contenido">${t.skip}</a>
<div class="hero">
${RIBBONS}
<div class="w">
<header class="top"><a class="brand" href="./">Cuerdas Novatas</a><nav class="langs" aria-label="${t.langs}">${langs}</nav></header>
<main id="contenido">
<div class="lead">
<h1>${t.h1}</h1>
<p>${t.lead}</p>
<div class="cta"><a class="btn" id="descargar-ya" href="#descargar" data-android="${t.main.android}" data-windows="${t.main.windows}" data-deb="${t.main.deb}">${t.download}</a><a href="#descargar">${t.all}</a></div>
<p>${t.free}</p>
</div>
<div class="try" data-textos='${JSON.stringify({ ok: y.ok, high: y.high, low: y.low, done: y.done, help: y.help, after: y.after })}'>
<div class="try-top"><h2>${y.title}</h2><div class="verdict"></div></div>
<div class="neck">${NECK}<span class="goal" aria-hidden="true"><b></b></span><span class="finger" role="slider" tabindex="0" aria-label="${y.finger}" aria-valuemin="35" aria-valuemax="800" aria-valuenow="290">2</span></div>
<div class="try-foot"><p>${y.help}</p><ol class="notes" aria-label="${y.notes}">${['F♯', 'G', 'A', 'G', 'F♯', 'E'].map((n) => `<li>${n}</li>`).join('')}</ol></div>
</div>

<section>
<h2>${p.h}</h2>
<p class="intro">${p.p}</p>
<div class="play"><div><img class="shot" src="${a}computador-${lang}.webp" width="1800" height="1200" alt="${p.pc}" loading="lazy">
<ul class="key"><li class="k-ok"><b>${p.ok[0]}</b>${p.ok[1]}</li><li class="k-high"><b>${p.high[0]}</b>${p.high[1]}</li><li class="k-low"><b>${p.low[0]}</b>${p.low[1]}</li></ul></div>
<img class="shot tel" src="${a}telefono-${lang}.webp" width="780" height="1688" alt="${p.phone}" loading="lazy"></div>
</section>

<section class="photo">
<div><h2>${f.h}</h2><p class="intro">${f.p[0]}</p><p>${f.p[1]}</p></div>
<img class="shot" src="${a}foto-a-partitura.webp" width="967" height="634" alt="${f.alt}" loading="lazy">
</section>

<section>
<h2>${t.index.h}</h2>
<dl class="index">${t.index.rows.map(([h, d]) => `<div><dt>${h}</dt><dd>${d}</dd></div>`).join('\n')}</dl>
</section>

<section>
<h2>${t.who.h}</h2>
<p class="who">${t.who.p}</p>
</section>

<section id="descargar">
<h2>${g.h}</h2>
<p class="intro">${g.p(version)}</p>
<ul class="get">${['android', 'windows', 'deb', 'tar'].map((so) => `<li data-so="${so}"><div><h3>${g[so][0]}</h3><p>${g[so][1]}</p></div><a class="btn" href="${file(so)}" aria-label="${t.download}: ${g[so][0]}">${t.download} <small>${SIZES[so][1]}</small></a></li>`).join('\n')}</ul>
<p class="note">${g.note}</p>
</section>

<section>
<h2>${k.h}</h2>
<p class="intro">${k.p}</p>
<table class="facts"><tbody>${k.rows.map(([h, d]) => `<tr><th scope="row">${h}</th><td>${d}</td></tr>`).join('')}</tbody></table>
<ul class="limits">${k.limits.map((l) => `<li>${l}</li>`).join('')}</ul>
</section>

<section>
<h2>${t.faq.h}</h2>
<div class="faq">${t.faq.rows.map(([q, r]) => `<details><summary>${q}</summary><p>${r}</p></details>`).join('\n')}</div>
</section>
</main>
</div>
</div>
<footer><div class="w">
<div><p><b>${o.made}</b></p><p><a href="${REPO}">${o.src}</a> · <a href="${REPO}/issues">${o.bug}</a> · <a href="${REPO}/blob/main/PRIVACIDAD.md">${o.priv}</a></p><p>${o.clean}</p></div>
<div><b>${o.more}</b><ul>${links.map((l, i) => `<li><a href="${CASA}${l}">${t.apps[i * 2]}</a>: ${t.apps[i * 2 + 1]}</li>`).join('')}</ul></div>
</div></footer>
</body>
</html>
`;
  };
  const alt = `<xhtml:link rel="alternate" hreflang="es" href="${BASE}"/><xhtml:link rel="alternate" hreflang="en" href="${BASE}en/"/>`;
  return {
    'docs/index.html': html('es'),
    'docs/en/index.html': html('en'),
    'docs/sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n<url><loc>${BASE}</loc>${alt}</url>\n<url><loc>${BASE}en/</loc>${alt}</url>\n</urlset>\n`,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  mkdirSync('docs/en', { recursive: true });
  for (const [f, text] of Object.entries(pages(version))) writeFileSync(f, text);
  console.log(`Página de la versión ${version} escrita en docs/`);
}

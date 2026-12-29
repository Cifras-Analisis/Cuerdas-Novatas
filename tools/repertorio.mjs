// Prepara las partituras de dominio público que vienen con la app.
//   node tools/repertorio.mjs <clon de musetrainer/library> <clon de 00sapo/OpenEWLD>
// Quita letras, imágenes, saltos de página y créditos sueltos, y escribe public/partituras/*.mxl.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const [mt, ew] = process.argv.slice(2), out = 'public/partituras';
// Solo obras tradicionales o de autores fallecidos hace 80 años o más.
// Piano: partituras originales del compositor, sin arreglos de terceros.
const PIANO = `
minueto-114|Minueto en sol, BWV Anh. 114|J. S. Bach / C. Petzold|1|Bach_Minuet_in_G_Major_BWV_Anh._114
preludio-846|Preludio en do, BWV 846|J. S. Bach|2|Prelude_I_in_C_major_BWV_846_-_Well_Tempered_Clavier_First_Book
preludio-847|Preludio en do menor, BWV 847|J. S. Bach|3|Prelude_No._2_BWV_847_in_C_Minor
sonata-545|Sonata en do, K. 545, primer movimiento|W. A. Mozart|2|Sonata_No._16_1st_Movement_K._545
marcha-turca|Marcha turca, K. 331|W. A. Mozart|3|Piano_Sonata_No._11_K._331_3rd_Movement_Rondo_alla_Turca
variaciones-265|Doce variaciones sobre «Estrellita», K. 265|W. A. Mozart|3|12_Variations_of_Twinkle_Twinkle_Little_Star
para-elisa|Para Elisa, completa|L. van Beethoven|2|Fur_Elise
claro-luna-1|Sonata «Claro de luna», primer movimiento|L. van Beethoven|2|Sonate_No._14_Moonlight_1st_Movement
claro-luna-3|Sonata «Claro de luna», tercer movimiento|L. van Beethoven|3|Sonate_No._14_Moonlight_3rd_Movement
patetica-2|Sonata «Patética», segundo movimiento|L. van Beethoven|2|Sonate_No._8_Pathetique_2nd_Movement
nocturno-9-1|Nocturno op. 9 n.º 1|F. Chopin|3|Chopin_-_Nocturne_Op._9_No._1
nocturno-9-2|Nocturno op. 9 n.º 2|F. Chopin|3|Chopin_-_Nocturne_Op_9_No_2_E_Flat_Major
nocturno-20|Nocturno en do sostenido menor|F. Chopin|3|Nocturne_No._20_in_C_Minor
preludio-28-4|Preludio en mi menor, op. 28 n.º 4|F. Chopin|2|Prlude_No._4_in_E_Minor_Op._28_-_Frdric_Chopin
vals-la-menor|Vals en la menor|F. Chopin|2|Waltz_in_A_MinorChopin
vals-64-2|Vals op. 64 n.º 2|F. Chopin|3|Waltz_Opus_64_No._2_in_C_Minor
balada-1|Balada n.º 1|F. Chopin|3|Chopin_-_Ballade_no._1_in_G_minor_Op._23
sueno-amor|Sueño de amor n.º 3|F. Liszt|3|Liebestraum_No._3_in_A_Major
campanella|La campanella|F. Liszt|3|La_Campanella_-_Grandes_Etudes_de_Paganini_No._3_-_Franz_Liszt
claro-de-luna|Claro de luna|C. Debussy|3|Clair_de_Lune__Debussy
arabesca-1|Arabesca n.º 1|C. Debussy|3|Arabesque_L._66_No._1_in_E_Major
gimnopedia-1|Gimnopedia n.º 1|E. Satie|2|Gymnopdie_No._1__Satie
gnossienne-1|Gnossienne n.º 1|E. Satie|2|Gnossienne_No._1
maple-leaf|Maple Leaf Rag|Scott Joplin|3|Maple_Leaf_Rag_Scott_Joplin
entertainer|The Entertainer|Scott Joplin|3|The_Entertainer_-_Scott_Joplin_-_1902`;
// Melodía con acordes: sirven para violín, para cantar y para acompañar con guitarra.
const HOJAS = `
clasica|bolero|Bolero (tema)|M. Ravel|2|Boléro
clasica|intermezzo|Intermezzo de «Cavalleria rusticana»|P. Mascagni|2|Intermezzo
clasica|babbino|O mio babbino caro|G. Puccini|2|O_mio_babbino_caro
clasica|je-crois|Je crois entendre encore|G. Bizet|2|Je_crois_entendre_encore
clasica|reverie|Rêverie (tema)|C. Debussy|3|Rêverie
clasica|hungara-5|Danza húngara n.º 5 (melodía)|J. Brahms|3|Hungarian_Dance_No._5_in_F♯_minor
clasica|abejorro|El vuelo del abejorro (melodía)|N. Rimski-Kórsakov|3|Flight_of_the_Bumblebee
clasica|radetzky|Marcha Radetzky|J. Strauss padre|2|Radetzky-Marsch
clasica|ave-maria-gounod|Ave María|J. S. Bach / C. Gounod|2|Ave_Maria|Charles_Gounod
clasica|jerusalem|Jerusalem|H. Parry|2|Jerusalem
clasica|barras-estrellas|Barras y estrellas|J. P. Sousa|3|The_Stars_and_Stripes_Forever
clasica|marsellesa|La Marsellesa|C. J. Rouget de Lisle|2|La_Marseillaise
latina|condor-pasa|El cóndor pasa|Daniel Alomía Robles|2|El_cóndor_pasa
latina|paloma|La paloma|Sebastián de Iradier|2|La_paloma
latina|golondrina|La golondrina|Narciso Serradell|2|La_golondrina
latina|amapola|Amapola|José María Lacalle|2|Amapola
italia|santa-lucia|Santa Lucía|Tradicional napolitana|1|Santa_Lucia
italia|funiculi|Funiculì, funiculà|Luigi Denza|2|Funiculì_funiculà
italia|ciribiribin|Ciribiribin|Alberto Pestalozza|2|Ciribiribin
folk|scarborough|Scarborough Fair|Tradicional inglesa|1|Scarborough_Fair
folk|danny-boy|Danny Boy (Londonderry Air)|Tradicional irlandesa|2|Danny_Boy
folk|skye|The Skye Boat Song|Tradicional escocesa|1|The_Skye_Boat_Song
folk|scotland|Scotland the Brave|Tradicional escocesa|2|Scotland_the_Brave
folk|shenandoah|Shenandoah|Tradicional estadounidense|1|Shenandoah
folk|loch-lomond|Loch Lomond|Tradicional escocesa|1|Loch_Lomond
folk|molly-malone|Molly Malone|Tradicional irlandesa|1|Molly_Malone
folk|wild-rover|The Wild Rover|Tradicional irlandesa|1|The_Wild_Rover
folk|black-velvet|The Black Velvet Band|Tradicional irlandesa|1|The_Black_Velvet_Band
folk|shady-grove|Shady Grove|Tradicional estadounidense|1|Shady_Grove
folk|red-river|Red River Valley|Tradicional estadounidense|1|Red_River_Valley
folk|old-smoky|On Top of Old Smoky|Tradicional estadounidense|1|On_Top_of_Old_Smoky
folk|claire-fontaine|À la claire fontaine|Tradicional francesa|1|À_la_claire_fontaine
folk|cerises|Le temps des cerises|Antoine Renard|2|Le_temps_des_cerises
folk|aloha-oe|Aloha Oe|Liliʻuokalani|1|Aloha_Oe
folk|beautiful-dreamer|Beautiful Dreamer|Stephen Foster|2|Beautiful_Dreamer
folk|kentucky|My Old Kentucky Home|Stephen Foster|1|My_Old_Kentucky_Home_-_Good-Night!
jazz|frankie|Frankie and Johnny|Tradicional estadounidense|1|Frankie_and_Johnny
jazz|careless-love|Careless Love|Tradicional estadounidense|1|Careless_Love
jazz|closer-walk|Just a Closer Walk with Thee|Tradicional estadounidense|1|Just_a_Closer_Walk_with_Thee
jazz|motherless|Sometimes I Feel Like a Motherless Child|Espiritual tradicional|1|Sometimes_I_Feel_Like_a_Motherless_Child
jazz|riverside|Down by the Riverside|Espiritual tradicional|1|Down_by_the_Riverside
jazz|swing-low|Swing Low, Sweet Chariot|Espiritual tradicional|1|Swing_Low,_Sweet_Chariot
jazz|jericho|Joshua Fit the Battle of Jericho|Espiritual tradicional|2|Joshua_Fit_the_Battle_of_Jericho
jazz|bill-bailey|Bill Bailey|Hughie Cannon|2|Bill_Bailey,_Won't_You_Please_Come_Home?
jazz|nobody-knows|Nobody Knows You When You're Down and Out|Jimmie Cox|2|Nobody_Knows_You_When_You're_down_and_Out
jazz|american-patrol|American Patrol|F. W. Meacham|2|American_Patrol
jazz|after-ball|After the Ball|Charles K. Harris|2|After_the_Ball
navidad|joy-world|Al mundo paz|Lowell Mason|1|Joy_to_the_World
navidad|merry-christmas|We Wish You a Merry Christmas|Tradicional inglesa|1|We_Wish_You_a_Merry_Christmas
navidad|adeste|Adeste fideles|Atribuida a J. F. Wade|1|O_Come,_All_Ye_Faithful
navidad|wenceslas|Good King Wenceslas|Tradicional|1|Good_King_Wenceslas
navidad|mountain|Go Tell It on the Mountain|Espiritual tradicional|1|Go_Tell_It_on_the_Mountain`;

// Las hojas no traen velocidad y a varias les falta la armadura: [negras por minuto, alteraciones].
const TEMPO = {
  bolero: [72], intermezzo: [66], babbino: [58], 'je-crois': [96], reverie: [76], 'hungara-5': [104], abejorro: [132], radetzky: [112], 'ave-maria-gounod': [72], jerusalem: [72], 'barras-estrellas': [120], marsellesa: [108],
  'condor-pasa': [92, 1], paloma: [104], golondrina: [76], amapola: [108], 'santa-lucia': [100], funiculi: [126, -1], ciribiribin: [112],
  scarborough: [108, 0], 'danny-boy': [80], skye: [108], scotland: [96], shenandoah: [84], 'loch-lomond': [84], 'molly-malone': [104], 'wild-rover': [126], 'black-velvet': [126], 'shady-grove': [84], 'red-river': [100], 'old-smoky': [104], 'claire-fontaine': [100], cerises: [100], 'aloha-oe': [96], 'beautiful-dreamer': [100], kentucky: [88],
  frankie: [104], 'careless-love': [100], 'closer-walk': [84, -2], motherless: [72], riverside: [120], 'swing-low': [84], jericho: [120], 'bill-bailey': [138], 'nobody-knows': [80], 'american-patrol': [120, -1], 'after-ball': [138],
  'joy-world': [92], 'merry-christmas': [138], adeste: [100], wenceslas: [112, -1], mountain: [96], entertainer: [72],
};
const MODO = { scarborough: 'dorian' };
for (const id of ['marcha-turca', 'preludio-847', 'claro-luna-1', 'claro-luna-3', 'para-elisa', 'nocturno-9-1', 'nocturno-20', 'preludio-28-4', 'vals-la-menor', 'vals-64-2', 'balada-1', 'gnossienne-1', 'je-crois', 'hungara-5', 'abejorro', 'condor-pasa', 'shady-grove', 'motherless', 'jericho']) MODO[id] = 'minor';

const rows = (t) => t.trim().split('\n').map((l) => l.split('|'));
const inner = (b) => { const z = unzipSync(new Uint8Array(b)), k = Object.keys(z).find((x) => /\.(musicxml|xml)$/i.test(x) && !x.startsWith('META')); return strFromU8(z[k]); };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function clean(x, title, composer, source) {
  x = x.replace(/<!DOCTYPE[^>]*>/, '').replace(/<(lyric|credit|defaults|print|identification|work|image|bookmark|midi-instrument|midi-device|score-instrument)(\s[^>]*)?>[\s\S]*?<\/\1>/g, '').replace(/<(print|midi-device|bookmark|lyric)(\s[^>]*)?\/>/g, '')
    .replace(/<movement-(title|number)>[\s\S]*?<\/movement-\1>|<movement-(title|number)\/>/g, '')
    .replace(/<(part-name|part-abbreviation)(\s[^>]*)?>[^<]*<\/\1>/g, '<$1></$1>').replace(/<(part-name|part-abbreviation)-display[\s\S]*?<\/\1-display>/g, '')
    .replace(/ (default|relative)-[xy]="[^"]*"| width="[^"]*"| (font-family|font-size|font-style|font-weight|color|bezier-[xy]2?|bezier-offset)="[^"]*"/g, '').replace(/>\s+</g, '><');
  const head = `<work><work-title>${esc(title)}</work-title></work><identification><creator type="composer">${esc(composer)}</creator><source>${esc(source)}</source></identification>`;
  if (!/<score-partwise[^>]*>/.test(x)) throw new Error('no es score-partwise: ' + title);
  return x.replace(/(<score-partwise[^>]*>)/, (m) => m + head);
}
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
/** Completa armadura, modo y velocidad en el primer compás. */
function complete(id, x) {
  const [bpm, fifths] = TEMPO[id] ?? [], mode = MODO[id] ?? 'major', old = +(/<fifths>\s*(-?\d+)/.exec(x)?.[1] ?? 0), key = `<key><fifths>${fifths ?? old}</fifths><mode>${mode}</mode></key>`;
  x = /<key[\s>][\s\S]*?<\/key>/.test(x) ? x.replace(/<key[\s>][\s\S]*?<\/key>/, key) : x.replace(/<\/divisions>/, (m) => m + key);
  // sin barras, la app vuelve a calcular alteraciones y agrupación con la armadura correcta
  if (fifths !== undefined && fifths !== old) x = x.replace(/<beam[\s>][\s\S]*?<\/beam>/g, '');
  if (bpm) x = x.replace(/<sound [^>]*tempo="[^"]*"[^>]*\/>/g, '').replace(/<\/attributes>/, (m) => `${m}<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>`);
  return [x, fifths ?? old, { major: 'mayor', minor: 'menor', dorian: 'dórico' }[mode]];
}
const index = [], put = (id, xml) => writeFileSync(`${out}/${id}.mxl`, zipSync({ 'partitura.xml': strToU8(xml) }, { level: 9, mtime: new Date(2026, 0, 1) }));
for (const [id, title, composer, level, file] of rows(PIANO)) {
  const [xml, fifths, mode] = complete(id, clean(inner(readFileSync(`${mt}/scores/${file}.mxl`)), title, composer, 'musetrainer/library')); put(id, xml);
  index.push({ id, title, composer, genre: 'piano', level: +level, fifths, mode });
}
const git = (...a) => execFileSync('git', ['-C', ew, '-c', 'core.quotepath=off', ...a], { maxBuffer: 1e8 });
const files = git('ls-tree', '-r', '--name-only', '-z', 'HEAD').toString('utf8').split('\0').filter((f) => /\.mxl$/.test(f));
for (const [genre, id, title, composer, level, song, author] of rows(HOJAS)) {
  const f = files.filter((x) => x.split('/')[2] === song && (!author || x.split('/')[1] === author));
  if (f.length !== 1) { console.log('NO', song, f); continue; }
  const [xml, fifths, mode] = complete(id, clean(inner(git('show', `HEAD:${f[0]}`)), title, composer, 'OpenEWLD')); put(id, xml);
  index.push({ id, title, composer, genre, level: +level, fifths, mode });
}
writeFileSync('src/content/scores.json', '[\n' + index.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(index.length, 'partituras');

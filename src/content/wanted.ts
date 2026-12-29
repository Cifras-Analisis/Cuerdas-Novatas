import { tr } from '../i18n';
// Obras con derechos de autor: la app no las incluye, solo ayuda a encontrar una edición legal. Cada entrada: título|obra o artista.
export const WANTED: [string, string[]][] = [
  [tr('Cine'), ['Concerning Hobbits|The Lord of the Rings', 'May It Be|The Lord of the Rings', 'The Breaking of the Fellowship|The Lord of the Rings', 'Main Theme|Star Wars', 'Imperial March|Star Wars', 'Hedwig’s Theme|Harry Potter', 'Theme|Jurassic Park', 'Theme|Schindler’s List', 'Raiders March|Indiana Jones', 'Main Theme|Interstellar', 'Time|Inception', 'Now We Are Free|Gladiator', 'He’s a Pirate|Pirates of the Caribbean', 'Love Theme|Cinema Paradiso']],
  ['Studio Ghibli', ['Merry-Go-Round of Life|Howl’s Moving Castle', 'One Summer’s Day|Spirited Away', 'My Neighbor Totoro|Joe Hisaishi', 'Princess Mononoke|Joe Hisaishi', 'A Town with an Ocean View|Kiki’s Delivery Service', 'Carrying You|Castle in the Sky']],
  [tr('Videojuegos'), ['Main Theme|The Legend of Zelda', 'Zelda’s Lullaby|Ocarina of Time', 'Song of Storms|Ocarina of Time', 'Main Theme|Super Mario Bros.', 'Megalovania|Undertale', 'Sweden|Minecraft', 'Dragonborn|Skyrim', 'To Zanarkand|Final Fantasy X', 'Main Theme|Halo', 'Main Theme|Pokémon', 'Main Theme|The Last of Us']],
  [tr('Rock en español'), ['De música ligera|Soda Stereo', 'Persiana americana|Soda Stereo', 'Lamento boliviano|Enanitos Verdes', 'Flaca|Andrés Calamaro', 'Eres|Café Tacvba', 'Rayando el sol|Maná', 'Entre dos tierras|Héroes del Silencio', 'La flaca|Jarabe de Palo', 'Matador|Los Fabulosos Cadillacs', 'Chica de ayer|Nacha Pop']],
  [tr('Pop y rock'), ['Bohemian Rhapsody|Queen', 'Viva la Vida|Coldplay', 'Let It Be|The Beatles', 'Hallelujah|Leonard Cohen', 'Nothing Else Matters|Metallica', 'Hotel California|Eagles', 'River Flows in You|Yiruma', 'Someone Like You|Adele']],
];
export const SHOPS: [string, string, (q: string) => string][] = [
  ['musescore', 'MuseScore', (q) => `https://musescore.com/sheetmusic?text=${q}`],
  ['musicnotes', 'Musicnotes', (q) => `https://www.musicnotes.com/search/go?w=${q}`],
  ['smp', 'Sheet Music Plus', (q) => `https://www.sheetmusicplus.com/en/search?Ntt=${q}`],
];

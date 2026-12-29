// El diccionario de tools/textos.mjs, puesto antes de que se arme el contenido: anota cada texto que se le pide.
import { useDict, type Dict } from '../i18n';
useDict('en', (globalThis as unknown as { DICT: Dict }).DICT);

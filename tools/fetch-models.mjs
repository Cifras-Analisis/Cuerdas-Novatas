// Descarga los modelos de homr (CC BY-SA 4.0) y los deja en public/omr/. Comprueba su SHA-256.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = join(process.env.HERRAMIENTAS ?? join(root, '..', '_herramientas'), 'modelos');
const out = join(root, 'public', 'omr');
const BASE = 'https://github.com/liebharc/homr/releases/download/onnx_checkpoints/';
const MODELS = {
  'segmentacion.onnx': ['segnet_308-3296ccd40960f90ca6ab9c035cca945675d30a0f', '6ed36640db4ef5d223098b6d5efe4eda97c66b24a2c72faab8a018c749003a8d'],
  'codificador.onnx': ['encoder_pytorch_model_617-b37c78a93962ecd3b4d64c17c1e4e9452e695497', '5d3e126bf82659119f043d02e175049fb6caee258d10722655baa2e5dbbc0101'],
  'decodificador.onnx': ['decoder_pytorch_model_617-b37c78a93962ecd3b4d64c17c1e4e9452e695497', 'a9ec701ded132e720807b1d0910bc6ee0677cba1c2807a4d4c82cdf5ba48c691'],
  'trozos.onnx': ['staff_pieces_h1-165e413e0edb2d8d2486e2bface8f345e6641ec9', '24c77f647cb0f8f01480089c2f43648c7aead76e75d0ab26667445f3e2fd3f65'],
  'relaciones.onnx': ['staff_relations_pdmx2-cc40992a36690003f7ed2bebe197016f19242fa6', '893336b40287303b335b3c9ff9c678316e6f00d95e87973fe12cd0e4d0b2a582'],
};
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
mkdirSync(out, { recursive: true });
await Promise.all(Object.entries(MODELS).map(async ([name, [src, hash]]) => {
  const file = join(out, name);
  if (existsSync(file) && sha(file) === hash) return console.log('listo', name);
  const local = join(cache, `${src}.onnx`);
  if (existsSync(local)) copyFileSync(local, file);
  else {
    const res = await fetch(`${BASE}${src}.zip`);
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    writeFileSync(file, Object.entries(files).find(([k]) => k.endsWith('.onnx'))[1]);
  }
  if (sha(file) !== hash) throw new Error(`${name}: la suma no coincide`);
  console.log('listo', name);
}));

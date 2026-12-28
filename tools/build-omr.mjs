// Compila el lector de partituras (Rust -> WebAssembly) en public/omr/.
// Genera dos variantes: "estricta" (SIMD normal) y "rapida" (relaxed SIMD); el worker elige.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tools = process.env.HERRAMIENTAS ?? join(root, '..', '_herramientas');
const local = join(tools, 'rust');
const env = { ...process.env };
if (existsSync(join(local, 'cargo', 'bin'))) {
  env.CARGO_HOME = join(local, 'cargo');
  env.RUSTUP_HOME = join(local, 'rustup');
}
const cargo = existsSync(join(local, 'cargo', 'bin', 'cargo.exe')) ? join(local, 'cargo', 'bin', 'cargo.exe') : 'cargo';
const out = join(root, 'public', 'omr');
mkdirSync(out, { recursive: true });
for (const [name, flags] of [
  ['estricta', '-C target-feature=+simd128'],
  ['rapida', '-C target-feature=+simd128,+relaxed-simd'],
]) {
  const target = join(tools, 'omr-target', name);
  execFileSync(cargo, ['build', '--release', '--target', 'wasm32-unknown-unknown', '--target-dir', target, '-j', '2'], {
    cwd: join(root, 'omr'), stdio: 'inherit', env: { ...env, RUSTFLAGS: flags },
  });
  const file = join(out, `omr-${name}.wasm`);
  copyFileSync(join(target, 'wasm32-unknown-unknown', 'release', 'omr.wasm'), file);
  console.log(name, (statSync(file).size / 1024).toFixed(0), 'KB');
}

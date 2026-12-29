// Construye el APK con las herramientas del SDK de Android, sin Gradle.
// Necesita JDK 17+ y build-tools/platforms del SDK. Se buscan en HERRAMIENTAS, JAVA_HOME y ANDROID_HOME.
// Uso: npm run apk            (compila la web y luego el APK)
//      npm run apk -- --solo-apk   (usa la carpeta dist que ya existe)
//      npm run apk -- --sin-firma  (para F-Droid, que firma con su propia clave)
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), win = process.platform === 'win32', exe = win ? '.exe' : '';
const tools = process.env.HERRAMIENTAS ?? join(root, '..', '_herramientas');
const last = (d) => join(d, readdirSync(d).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1));
const jdk = existsSync(join(tools, 'jdk')) ? last(join(tools, 'jdk')) : process.env.JAVA_HOME;
const sdk = existsSync(join(tools, 'android-sdk')) ? join(tools, 'android-sdk') : process.env.ANDROID_HOME;
if (!jdk || !sdk) throw new Error('Falta el JDK o el SDK de Android. Define JAVA_HOME y ANDROID_HOME.');
const bt = last(join(sdk, 'build-tools')), jar = join(last(join(sdk, 'platforms')), 'android.jar');
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', cwd: root });
const java = (...a) => run(join(jdk, 'bin', `java${exe}`), a);

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const [a, b, c] = pkg.version.split('.').map(Number), code = a * 10000 + b * 100 + c;
// F-Droid lee aquí la versión: debe coincidir con package.json
const said = readFileSync(join(root, 'android', 'version.properties'), 'utf8');
if (!said.includes(`versionCode=${code}\n`) || !said.includes(`versionName=${pkg.version}\n`)) throw new Error(`Pon versionCode=${code} y versionName=${pkg.version} en android/version.properties.`);
const src = join(root, 'android'), out = join(src, 'build'), dist = join(root, 'dist'), release = join(root, 'release');

if (!process.argv.includes('--solo-apk')) run(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build']);
for (const f of ['index.html', 'detector.js', 'omr/segmentacion.onnx', 'omr/codificador.onnx', 'omr/omr-rapida.wasm', 'sounds/index.json']) if (!existsSync(join(dist, f))) throw new Error(`Falta dist/${f}. Ejecuta npm run modelos y npm run build.`);

rmSync(out, { recursive: true, force: true });
for (const d of ['gen', 'classes', 'apk']) mkdirSync(join(out, d), { recursive: true });
mkdirSync(release, { recursive: true });
cpSync(dist, join(out, 'apk', 'assets', 'www'), { recursive: true });

const aapt2 = join(bt, `aapt2${exe}`), base = join(out, 'base.apk');
run(aapt2, ['compile', '--dir', join(src, 'res'), '-o', join(out, 'res.zip')]);
run(aapt2, ['link', '-o', base, '-I', jar, '--manifest', join(src, 'AndroidManifest.xml'), '--java', join(out, 'gen'),
  '--min-sdk-version', '26', '--target-sdk-version', '35', '--version-code', String(code), '--version-name', pkg.version, join(out, 'res.zip')]);

const javas = (d) => readdirSync(d, { recursive: true }).filter((f) => f.endsWith('.java')).map((f) => join(d, f));
run(join(jdk, 'bin', `javac${exe}`), ['-source', '17', '-target', '17', '-Xlint:-options', '-encoding', 'UTF-8', '-classpath', jar, '-d', join(out, 'classes'), ...javas(join(src, 'java')), ...javas(join(out, 'gen'))]);
const classes = readdirSync(join(out, 'classes'), { recursive: true }).filter((f) => f.endsWith('.class')).map((f) => join(out, 'classes', f));
java('-cp', join(bt, 'lib', 'd8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', jar, '--output', join(out, 'apk'), ...classes);

// Los archivos se agregan con `jar` y no con aapt2 -A: en Windows aapt2 los guarda con barras invertidas y Android no los encuentra.
const stage = join(out, 'apk'), files = readdirSync(stage, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).slice(stage.length + 1).replaceAll('\\', '/'));
const stored = (f) => /\.(onnx|wasm|mp3|woff2)$/.test(f), jarTool = join(jdk, 'bin', `jar${exe}`);
for (const [name, list, extra] of [['sin-comprimir', files.filter(stored), ['--no-compress']], ['comprimidos', files.filter((f) => !stored(f)), []]]) {
  const arg = join(out, `${name}.txt`);
  writeFileSync(arg, list.join('\n'));
  execFileSync(jarTool, ['--update', '--file', base, '--no-manifest', ...extra, `@${arg}`], { cwd: stage, stdio: 'inherit' });
}

if (process.argv.includes('--sin-firma')) {
  const apk = join(release, `Cuerdas-Novatas-${pkg.version}-sin-firma.apk`);
  run(join(bt, `zipalign${exe}`), ['-P', '16', '-f', '4', base, apk]);
  rmSync(out, { recursive: true, force: true });
  console.log(`${apk}  ${(statSync(apk).size / 1048576).toFixed(1)} MB`);
  process.exit(0);
}
// La firma identifica la app: sin este archivo no se pueden publicar actualizaciones que se instalen encima.
const firma = join(root, 'firma'), ks = join(firma, 'cuerdas-novatas.p12'), pass = join(firma, 'clave.txt');
if (!existsSync(ks)) {
  mkdirSync(firma, { recursive: true });
  writeFileSync(pass, randomBytes(24).toString('base64url'), { mode: 0o600 });
  run(join(jdk, 'bin', `keytool${exe}`), ['-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-alias', 'cuerdas', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '12000', '-dname', 'CN=Cuerdas Novatas', '-storepass:file', pass]);
  console.log('Creé la firma en firma/. Guarda una copia: no se sube a GitHub.');
}
const aligned = join(out, 'alineado.apk'), apk = join(release, `Cuerdas-Novatas-${pkg.version}.apk`), signer = join(bt, 'lib', 'apksigner.jar');
run(join(bt, `zipalign${exe}`), ['-P', '16', '-f', '4', base, aligned]);
java('-jar', signer, 'sign', '--ks', ks, '--ks-key-alias', 'cuerdas', '--ks-pass', `file:${pass}`, '--out', apk, aligned);
java('-jar', signer, 'verify', '--min-sdk-version', '26', '--print-certs', apk);
const inside = new Set(execFileSync(jarTool, ['--list', '--file', apk], { encoding: 'utf8', maxBuffer: 1e8 }).split(/\r?\n/)), lost = files.filter((f) => !inside.has(f));
if (lost.length || [...inside].some((f) => f.includes('\\'))) throw new Error(`El APK quedó incompleto: ${lost.slice(0, 5).join(', ')}`);
console.log(`${files.length} archivos dentro del APK, todos con su ruta correcta`);
rmSync(`${apk}.idsig`, { force: true });
rmSync(out, { recursive: true, force: true });
console.log(`${apk}  ${(statSync(apk).size / 1048576).toFixed(1)} MB`);

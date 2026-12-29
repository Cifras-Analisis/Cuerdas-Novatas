import { strToU8, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importFile } from '../src/core/files';

describe('archivos y permisos', () => {
  it('rechaza un comprimido que se infla para llenar la memoria', async () => {
    const z = zipSync({ 'a.xml': new Uint8Array(41e6) }, { level: 9 });
    expect(z.length).toBeLessThan(1e6);
    await expect(importFile(new File([z as Uint8Array<ArrayBuffer>], 'x.mxl'))).rejects.toThrow(/demasiado grande/);
  });
  it('rechaza un comprimido sin partitura', async () => { await expect(importFile(new File([zipSync({ 'a.exe': strToU8('MZ') }) as Uint8Array<ArrayBuffer>], 'x.mxl'))).rejects.toThrow(/no contiene/); });
  it('Android pide solo internet y micrófono, sin tráfico abierto ni copias en la nube', () => {
    const m = readFileSync('android/AndroidManifest.xml', 'utf8');
    expect([...m.matchAll(/uses-permission android:name="android\.permission\.(\w+)"/g)].map((x) => x[1]).sort()).toEqual(['INTERNET', 'MODIFY_AUDIO_SETTINGS', 'RECORD_AUDIO']);
    expect(m).toContain('usesCleartextTraffic="false"'); expect(m).toContain('allowBackup="false"'); expect(m).not.toContain('debuggable');
  });
  it('la versión es la misma en todas partes', () => {
    const v = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
    expect(readFileSync('src/views/Settings.tsx', 'utf8')).toContain(`VERSION = '${v}'`); expect(readFileSync('android/version.properties', 'utf8')).toContain(`versionName=${v}\n`); expect(readFileSync('README.md', 'utf8')).toContain(`Cuerdas-Novatas-${v}.apk`);
  });
  it('la política de contenido no deja ejecutar código de fuera', () => {
    for (const f of ['android/java/org/cuerdasnovatas/app/MainActivity.java', 'electron/main.cjs']) { const s = /script-src[^;"]*/.exec(readFileSync(f, 'utf8'))![0]; expect(s).not.toMatch(/blob:|https:|unsafe-inline|'unsafe-eval'/); }
  });
});

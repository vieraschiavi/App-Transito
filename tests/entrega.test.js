// Lo que se publica tiene que corresponder a lo que hay en el código: el APK que ofrece la landing,
// el video y la configuración del sitio. Estos tests fallan cuando algo quedó viejo o a medias.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { huellaApp } from '../scripts/huella_app.mjs';
import { GUION_VIDEO } from '../web/app/core/demo_guion.js';

const leer = (ruta) => readFile(new URL(`../${ruta}`, import.meta.url));
const json = async (ruta) => JSON.parse(await leer(ruta));

test('el APK publicado es el que dice su ficha y se armó con la app actual', async () => {
  const ficha = await json('web/descargas/mv-transito.json');
  const apk = await leer('web/descargas/mv-transito.apk');
  assert.equal(apk.subarray(0, 2).toString(), 'PK', 'el APK no es un archivo zip');
  assert.equal(apk.length, ficha.tamano, 'el tamaño del APK no coincide con su ficha');
  assert.equal(createHash('sha256').update(apk).digest('hex'), ficha.sha256, 'el APK cambió y su ficha no');
  assert.equal(ficha.huellaApp, await huellaApp(),
    'web/app cambió después de armar el APK: la landing ofrece una versión vieja. Corré `npm run android`.');
  const gradle = (await leer('android/app/build.gradle')).toString();
  assert.ok(gradle.includes(`versionName "${ficha.version}"`), 'la versión de la ficha no es la del proyecto Android');
  assert.equal((await json('package.json')).version, ficha.version, 'package.json y el APK tienen versiones distintas');
});

test('la app Android pide los permisos que usa y no exige hardware', async () => {
  const manifiesto = (await leer('android/app/src/main/AndroidManifest.xml')).toString();
  for (const permiso of ['INTERNET', 'CAMERA', 'RECORD_AUDIO', 'ACCESS_FINE_LOCATION']) {
    assert.ok(manifiesto.includes(`android.permission.${permiso}"`), `falta el permiso ${permiso}`);
  }
  assert.ok(!/uses-feature[^>]*required="true"/.test(manifiesto), 'un uses-feature obligatorio deja afuera teléfonos sin ese hardware');
  assert.ok(manifiesto.includes('android:allowBackup="false"'), 'los legajos no tienen que irse a una copia en la nube sin que la persona lo decida');
  const capacitor = await json('capacitor.config.json');
  assert.equal(capacitor.webDir, 'web/app');
  assert.ok(manifiesto.includes('android:name=".MainActivity"') && (await leer('android/app/build.gradle')).toString().includes(`applicationId "${capacitor.appId}"`));
});

test('el video de la demo está, es un MP4 y tiene su imagen fija', async () => {
  const mp4 = await leer('web/app/video/mv-transito-demo.mp4');
  assert.equal(mp4.subarray(4, 8).toString(), 'ftyp', 'el video no es un MP4');
  assert.ok(mp4.length > 500 * 1024 && mp4.length < 12 * 1024 * 1024, `el video pesa ${(mp4.length / 1048576).toFixed(1)} MB`);
  const jpg = await leer('web/app/video/mv-transito-demo.jpg');
  assert.ok(jpg[0] === 0xff && jpg[1] === 0xd8, 'la imagen fija no es un JPEG');
});

test('el guion del video: escenas con voz, pasos conocidos y los dos profesionales nombrados', () => {
  assert.ok(GUION_VIDEO.length >= 6);
  assert.equal(new Set(GUION_VIDEO.map((e) => e.id)).size, GUION_VIDEO.length, 'hay una escena repetida');
  const PASOS = ['ir', 'tocar', 'escribir', 'bajar', 'esperar'];
  for (const e of GUION_VIDEO) {
    assert.ok(e.voz.length > 30, `${e.id}: sin narración`);
    for (const p of e.pasos) assert.ok(Object.keys(p).length === 1 && PASOS.includes(Object.keys(p)[0]), `${e.id}: paso ${JSON.stringify(p)}`);
  }
  const todo = GUION_VIDEO.map((e) => e.voz).join(' ');
  assert.ok(todo.includes('Mateo Pacheco') && todo.includes('Maximiliano Piñero'));
});

test('vercel.json publica web/, deja usar cámara, micrófono y ubicación, y no abre de más', async () => {
  const v = await json('vercel.json');
  assert.equal(v.outputDirectory, 'web');
  const cabeceras = Object.fromEntries(v.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]));
  const csp = cabeceras['Content-Security-Policy'];
  assert.ok(csp.includes("default-src 'self'") && csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'none'"));
  assert.ok(/img-src[^;]*blob:/.test(csp), 'las fotos del legajo se muestran desde blob:');
  assert.ok(/script-src 'self' https:\/\/accounts\.google\.com\/gsi\/client(;|$)/.test(csp), 'script-src: solo lo propio y el botón de Google');
  assert.ok(!/script-src[^;]*unsafe/.test(csp), 'script-src no puede permitir código en línea');
  for (const permiso of ['camera', 'microphone', 'geolocation']) assert.ok(cabeceras['Permissions-Policy'].includes(`${permiso}=(self)`), permiso);
});

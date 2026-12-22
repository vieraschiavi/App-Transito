// Lo que se publica tiene que corresponder a lo que hay en el código: el APK que ofrece la landing,
// el video y la configuración del sitio. Estos tests fallan cuando algo quedó viejo o a medias.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { huellaApp } from '../scripts/huella_app.mjs';
import { GUION_VIDEO } from '../web/app/core/demo_guion.js';
import { VERSION } from '../web/app/core/config.js';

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
  assert.equal(VERSION, ficha.version, 'la versión que muestra la app no es la del APK');
});

test('la app Android pide los permisos que usa y no exige hardware', async () => {
  const manifiesto = (await leer('android/app/src/main/AndroidManifest.xml')).toString();
  for (const permiso of ['INTERNET', 'CAMERA', 'RECORD_AUDIO', 'ACCESS_FINE_LOCATION']) {
    assert.ok(manifiesto.includes(`android.permission.${permiso}"`), `falta el permiso ${permiso}`);
  }
  assert.ok(!/uses-feature[^>]*required="true"/.test(manifiesto), 'un uses-feature obligatorio deja afuera teléfonos sin ese hardware');
  assert.ok(manifiesto.includes('android:resource="@xml/shortcuts"'), 'falta el atajo del ícono');
  const atajos = (await leer('android/app/src/main/res/xml/shortcuts.xml')).toString();
  assert.ok(atajos.includes('android.intent.action.DIAL') && atajos.includes('tel:911') && !atajos.includes('action.CALL'), 'el atajo abre el marcador con el 911: nunca llama solo');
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

test('la copia para usar sin señal incluye todas las pantallas y está al día con el código', async () => {
  const { contenidoLista, ARCHIVO } = await import('../scripts/precache.mjs');
  const { readFile, readdir } = await import('node:fs/promises');
  const guardado = await readFile(ARCHIVO, 'utf8');
  assert.equal(guardado, await contenidoLista(), 'web/app/sw-lista.js quedó atrás del código: corré `npm run precache`');
  const lista = JSON.parse(guardado.slice(guardado.indexOf('{'), guardado.lastIndexOf('}') + 1));
  const app = new URL('../web/app/', import.meta.url);
  for (const carpeta of ['js', 'js/vistas', 'core', 'css']) {
    for (const nombre of await readdir(new URL(`${carpeta}/`, app))) {
      if (/\.(js|css)$/.test(nombre)) assert.ok(lista.base.includes(`${carpeta}/${nombre}`), `${carpeta}/${nombre} no está en la copia: esa pantalla no abriría sin señal`);
    }
  }
  const manifiesto = JSON.parse(await readFile(new URL('audio/manifest.json', app), 'utf8'));
  assert.equal(lista.audio.length, Object.keys(manifiesto).length, 'cada frase grabada tiene que estar en la copia');
  for (const [id, d] of Object.entries(manifiesto)) assert.ok(lista.audio.includes(`audio/${id}.mp3?v=${d.archivo ?? d.hash}`), `falta el audio ${id} con su huella`);
  assert.ok(!lista.base.some((r) => r.startsWith('video/') || r.startsWith('img/casos/')), 'el video y las fotos de la demo no se bajan de entrada');
  const sw = await readFile(new URL('sw.js', app), 'utf8');
  assert.match(sw, /importScripts\('sw-lista\.js'\)/);
});

test('iPhone: el proyecto de Xcode pide cada permiso con su motivo, usa la misma versión y tiene la marca propia', async () => {
  const plist = (await leer('ios/App/App/Info.plist')).toString();
  // Sin el texto del motivo, iOS cierra la app la primera vez que pide el permiso.
  for (const clave of ['NSCameraUsageDescription', 'NSPhotoLibraryUsageDescription', 'NSLocationWhenInUseUsageDescription', 'NSMicrophoneUsageDescription', 'NSSpeechRecognitionUsageDescription']) {
    const m = new RegExp(`<key>${clave}</key>\\s*<string>([^<]{20,})</string>`).exec(plist);
    assert.ok(m, `falta ${clave} (o su texto es demasiado corto)`);
  }
  assert.match(plist, /<key>CFBundleDevelopmentRegion<\/key>\s*<string>es<\/string>/);
  const pbx = (await leer('ios/App/App.xcodeproj/project.pbxproj')).toString();
  const versiones = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]);
  assert.ok(versiones.length > 0 && versiones.every((v) => v === VERSION), `la versión de iOS (${versiones}) no es ${VERSION}`);
  const gradle = (await leer('android/app/build.gradle')).toString();
  const codigoAndroid = /versionCode (\d+)/.exec(gradle)[1];
  assert.ok([...pbx.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].every((m) => m[1] === codigoAndroid), 'el número de compilación de iOS no acompaña al de Android');
  assert.match(pbx, /PRODUCT_BUNDLE_IDENTIFIER = uy\.mv\.transito;/);

  // El acceso rápido del ícono abre el marcador con el 911: el mismo identificador en el plist y en Swift.
  const tipo = /<key>UIApplicationShortcutItemType<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1];
  assert.equal(tipo, 'uy.mv.transito.llamar911');
  const escena = (await leer('ios/App/App/SceneDelegate.swift')).toString();
  assert.ok(escena.includes(`"${tipo}"`) && escena.includes('tel://911'), 'el acceso rápido no está atendido en Swift');

  // Ícono: 1024 × 1024 y sin canal alfa (la App Store rechaza un ícono con transparencia).
  const icono = await leer('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
  assert.equal(icono.readUInt32BE(16), 1024);
  assert.equal(icono.readUInt32BE(20), 1024);
  assert.equal(icono[25], 2, 'el ícono de iOS tiene que ser RGB, sin transparencia');
  // La pantalla de arranque no puede ser la de Capacitor que trae la plantilla.
  const plantilla = await readFile(new URL('../node_modules/@capacitor/cli/assets/ios-spm-template.tar.gz', import.meta.url)).catch(() => null);
  const arranque = await leer('ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png');
  assert.equal(arranque[25], 2, 'la pantalla de arranque es la de la marca (RGB), no la de la plantilla');
  assert.ok(!plantilla || !plantilla.includes(arranque.subarray(0, 64)), 'la pantalla de arranque sigue siendo la de Capacitor');
});

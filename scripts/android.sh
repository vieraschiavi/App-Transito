#!/usr/bin/env bash
# Arma el APK de Android (Capacitor) y lo deja donde la landing lo ofrece para descargar.
#
#   npm run android            compila y publica en web/descargas/mv-transito.apk
#
# Necesita Java 21, el SDK de Android (ANDROID_HOME o /opt/android-sdk) y Node 24 o más nuevo
# (lo exige la herramienta de Capacitor; la app y sus tests corren con Node 22).
# El APK sale firmado con la clave de DEPURACIÓN de esta máquina: sirve para instalar y probar,
# no para Google Play ni para actualizar encima de un APK compilado en otra máquina.
set -euo pipefail

cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
[ -d "$ANDROID_HOME" ] || { echo "No encuentro el SDK de Android en $ANDROID_HOME (definí ANDROID_HOME)." >&2; exit 1; }

if [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]; then
  [ -x /opt/node24/bin/node ] && export PATH="/opt/node24/bin:$PATH" || { echo "Capacitor necesita Node 24 o más nuevo (hay $(node -v))." >&2; exit 1; }
fi

echo "sdk.dir=$ANDROID_HOME" > android/local.properties
node scripts/precache.mjs
npx cap sync android
(cd android && ./gradlew --quiet assembleDebug)

origen=android/app/build/outputs/apk/debug/app-debug.apk
mkdir -p web/descargas
cp "$origen" web/descargas/mv-transito.apk

# Ficha del APK publicado: la landing muestra versión y tamaño, y un test avisa si quedó viejo.
node --input-type=module - <<'JS'
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { huellaApp } from './scripts/huella_app.mjs';
const apk = await readFile('web/descargas/mv-transito.apk');
const version = /versionName "([^"]+)"/.exec(await readFile('android/app/build.gradle', 'utf8'))[1];
const ficha = { version, firma: 'depuración', tamano: apk.length, sha256: createHash('sha256').update(apk).digest('hex'), huellaApp: await huellaApp() };
await writeFile('web/descargas/mv-transito.json', `${JSON.stringify(ficha, null, 2)}\n`);
console.log(`APK ${version} · ${(apk.length / 1048576).toFixed(1)} MB · web/descargas/mv-transito.apk`);
JS

// Arma web/app/sw-lista.js: la lista de lo que el service worker guarda al instalarse para que la
// app abra sin señal. Entra todo el código (cada pantalla es un módulo aparte: si faltara una, esa
// pantalla no abriría sin conexión) y, aparte, los audios de la voz.
//
//   npm run precache          reescribe web/app/sw-lista.js
//
// La versión es la huella de esos archivos: cambia un módulo, cambia la versión, y el navegador
// reemplaza la copia vieja entera. Un test avisa si la lista quedó atrás del código.

import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'web', 'app');
export const ARCHIVO = join(APP, 'sw-lista.js');

async function archivos(carpeta) {
  const lista = [];
  for (const e of await readdir(carpeta, { withFileTypes: true })) {
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) lista.push(...await archivos(ruta));
    else lista.push(relative(APP, ruta).split(sep).join('/'));
  }
  return lista;
}

/** Lo que tiene que estar para que cualquier pantalla abra: código, estilos, íconos y datos chicos. */
const esBase = (r) => /^(index\.html|manifest\.webmanifest|config\.json|audio\/manifest\.json)$/.test(r)
  || /^(css|js|core)\/.+\.(css|js)$/.test(r)
  || /^img\/[^/]+\.(svg|png)$/.test(r);

export async function contenidoLista() {
  const todos = (await archivos(APP)).sort();
  const base = todos.filter(esBase);
  const huella = createHash('sha256');
  for (const r of base) huella.update(r).update('\0').update(createHash('sha256').update(await readFile(join(APP, r))).digest());
  const manifiesto = JSON.parse(await readFile(join(APP, 'audio', 'manifest.json'), 'utf8'));
  const audio = Object.entries(manifiesto).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, d]) => `audio/${id}.mp3?v=${d.archivo ?? d.hash}`);
  const lista = { version: huella.digest('hex').slice(0, 16), base: ['./', ...base], audio };
  return `// Generado por scripts/precache.mjs (npm run precache). No se edita a mano.\nself.MVT_PRECACHE = ${JSON.stringify(lista, null, 1)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const contenido = await contenidoLista();
  await writeFile(ARCHIVO, contenido);
  const lista = JSON.parse(contenido.slice(contenido.indexOf('{'), contenido.lastIndexOf('}') + 1));
  console.log(`sw-lista.js: versión ${lista.version} · ${lista.base.length} archivos de la app · ${lista.audio.length} audios`);
}

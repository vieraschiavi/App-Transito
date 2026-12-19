// Huella de todo lo que viaja dentro de la app (web/app): sirve para saber si el APK publicado
// corresponde al código actual. Mismo contenido → misma huella, en cualquier máquina.
// Uso: node scripts/huella_app.mjs   (imprime la huella)

import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'web', 'app');

async function archivos(carpeta) {
  const lista = [];
  for (const e of await readdir(carpeta, { withFileTypes: true })) {
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) lista.push(...await archivos(ruta));
    else lista.push(ruta);
  }
  return lista;
}

export async function huellaApp() {
  const total = createHash('sha256');
  const rutas = (await archivos(APP)).map((r) => relative(APP, r).split(sep).join('/')).sort();
  for (const r of rutas) {
    total.update(r).update('\0');
    total.update(createHash('sha256').update(await readFile(join(APP, r))).digest());
  }
  return total.digest('hex').slice(0, 20);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await huellaApp());

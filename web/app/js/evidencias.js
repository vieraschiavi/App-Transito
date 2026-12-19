// Carga y muestra de evidencias (fotos y documentos) de un legajo.

import { archivos } from './db.js';
import { agregarEvidencia, quitarEvidencia } from '../core/legajo.js';
import { sha256 } from '../core/hash.js';
import { achicarFoto, ubicacionActual } from './plataforma.js';
import { guardarLegajo } from './estado.js';

const urls = new Map();

/** URL para mostrar un archivo guardado. Se reutiliza hasta `soltarUrls()`. */
export async function urlDe(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = await archivos.get(id);
  if (!blob) return '';
  const u = URL.createObjectURL(blob);
  urls.set(id, u);
  return u;
}

export function soltarUrls() {
  for (const u of urls.values()) URL.revokeObjectURL(u);
  urls.clear();
}

let ultimaUbicacion = null;
let cuandoUbicacion = 0;
async function ubicacionReciente() {
  if (ultimaUbicacion && Date.now() - cuandoUbicacion < 120000) return ultimaUbicacion;
  ultimaUbicacion = await ubicacionActual(6000);
  cuandoUbicacion = Date.now();
  return ultimaUbicacion;
}

/** Guarda los archivos elegidos como evidencia del legajo. Devuelve el legajo actualizado. */
export async function cargarEvidencias(legajo, categoria, listaArchivos) {
  let l = legajo;
  const ubic = await ubicacionReciente();
  for (const archivo of listaArchivos) {
    const blob = await achicarFoto(archivo);
    const huella = await sha256(blob);
    if (l.evidencias.some((e) => e.sha256 === huella)) continue; // la misma foto dos veces no suma
    l = agregarEvidencia(l, {
      categoria, nombre: archivo.name || 'foto.jpg', tipoMime: blob.type || archivo.type, tamano: blob.size, sha256: huella,
      lat: ubic?.lat ?? null, lng: ubic?.lng ?? null,
    });
    await archivos.set(l.evidencias.at(-1).id, blob);
  }
  await guardarLegajo(l);
  return l;
}

export async function borrarEvidencia(legajo, id) {
  const l = quitarEvidencia(legajo, id);
  await archivos.del(id);
  await guardarLegajo(l);
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  return l;
}

/** Abre el selector de archivos / cámara y resuelve con los archivos elegidos. */
export function elegirArchivos({ camara = true, varios = true } = {}) {
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (varios) input.multiple = true;
    if (camara) input.capture = 'environment';
    input.style.display = 'none';
    input.dataset.selector = 'evidencia';
    input.addEventListener('change', () => { ok([...input.files]); input.remove(); });
    input.addEventListener('cancel', () => { ok([]); input.remove(); });
    document.body.appendChild(input);
    input.click();
  });
}

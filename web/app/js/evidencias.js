// Carga y muestra de evidencias (fotos y documentos) de un legajo.

import { archivos } from './db.js';
import { agregarEvidencia, quitarEvidencia, nuevoId } from '../core/legajo.js';
import { sha256 } from '../core/hash.js';
import { achicarFoto, ubicacionReciente } from './plataforma.js';
import { actorActual } from './estado.js';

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

// Una foto "de cámara" que el archivo dice que es más vieja que esto se trata como de galería: en
// una computadora el botón de cámara abre el selector de archivos y se puede elegir cualquier foto.
const RECIEN_SACADA_MS = 10 * 60 * 1000;

/**
 * Guarda los archivos elegidos como evidencia. No recibe el legajo sino cómo leerlo y cómo cambiarlo
 * (`leer()` y `aplicar(fn)`), porque sellar una foto tarda y mientras tanto la persona puede haber
 * guardado otra cosa: cada foto se agrega sobre el legajo como está en ese momento, y se guarda foto
 * por foto, así una falla en la tercera no pierde las dos primeras.
 * @returns {{ sumadas: number, repetidas: number, fallo: boolean }}
 */
export async function cargarEvidencias({ leer, aplicar }, categoria, listaArchivos, { camara = false } = {}) {
  let sumadas = 0;
  let repetidas = 0;
  // La ubicación del teléfono solo dice dónde se sacó la foto si la foto se está sacando ahora.
  const ubic = camara ? await ubicacionReciente() : null;
  for (const archivo of listaArchivos) {
    try {
      const blob = await achicarFoto(archivo);
      const huella = await sha256(blob);
      if (leer().evidencias.some((e) => e.sha256 === huella)) { repetidas += 1; continue; } // la misma foto dos veces no suma
      const fechaArchivo = archivo.lastModified ? new Date(archivo.lastModified).toISOString() : null;
      const recien = camara && (!archivo.lastModified || Date.now() - archivo.lastModified < RECIEN_SACADA_MS);
      const original = blob !== archivo ? await sha256(archivo) : null;
      const id = nuevoId('ev');
      await archivos.set(id, blob);
      await aplicar((l) => agregarEvidencia(l, {
        id, categoria, nombre: archivo.name || 'foto.jpg', tipoMime: blob.type || archivo.type, tamano: blob.size, sha256: huella,
        // La huella es la de la copia que se guarda (achicada para poder mandarla); la del archivo original va aparte.
        ...(original ? { sha256Original: original } : {}),
        origen: recien ? 'camara' : 'galeria', fechaArchivo,
        lat: recien ? ubic?.lat ?? null : null, lng: recien ? ubic?.lng ?? null : null,
      }, new Date(), actorActual()));
      sumadas += 1;
    } catch (error) {
      console.error(error);
      return { sumadas, repetidas, fallo: true };
    }
  }
  return { sumadas, repetidas, fallo: false };
}

/** Quita una evidencia del legajo (queda en la bitácora) y borra su archivo. */
export async function borrarEvidencia({ aplicar }, id) {
  const l = await aplicar((actual) => quitarEvidencia(actual, id, new Date(), actorActual()));
  await archivos.del(id);
  if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
  return l;
}

/** Texto que dice de dónde salió una evidencia y qué significa su fecha. No afirma más de lo que se sabe. */
export function procedencia(e) {
  if (e.origen === 'camara') return 'Sacada con la app';
  if (e.origen === 'galeria') return 'Elegida de la galería';
  return '';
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

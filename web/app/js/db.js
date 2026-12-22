// Almacenamiento local (IndexedDB). Todo queda en el dispositivo de la persona: legajos, vehículos y
// las fotos como binarios. Interfaz chica a propósito, para poder cambiarla por un backend sin tocar
// las vistas: get/set de claves sueltas, y guardar/listar/borrar legajos y archivos.

// Hay una base por cuenta y otra para la demo (ver core/cuentas.js): `usarBase` elige con cuál se
// trabaja. La configuración del equipo (contactos de los profesionales) vive siempre en la original.
const ORIGINAL = 'mv-transito';
const VERSION = 1;
const conexiones = new Map();
let activa = ORIGINAL;

/** Elige la base con la que trabajan `kv`, `legajos` y `archivos`. Sufijo vacío: la original. */
export function usarBase(sufijo = '') {
  activa = sufijo ? `${ORIGINAL}-${sufijo}` : ORIGINAL;
}

function abrir(nombre = activa) {
  if (conexiones.has(nombre)) return conexiones.get(nombre);
  const conexion = new Promise((ok, mal) => {
    const req = indexedDB.open(nombre, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('legajos')) db.createObjectStore('legajos', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('archivos')) db.createObjectStore('archivos');
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => { conexiones.delete(nombre); mal(req.error ?? new Error('No se pudo abrir el almacenamiento del dispositivo.')); };
  });
  conexiones.set(nombre, conexion);
  return conexion;
}

async function tx(almacen, modo, fn, base = activa) {
  const db = await abrir(base);
  return new Promise((ok, mal) => {
    const t = db.transaction(almacen, modo);
    const s = t.objectStore(almacen);
    let resultado;
    const r = fn(s);
    if (r) r.onsuccess = () => { resultado = r.result; };
    t.oncomplete = () => ok(resultado);
    t.onerror = () => mal(t.error);
    t.onabort = () => mal(t.error ?? new Error('Operación cancelada.'));
  });
}

const clavesEn = (base) => ({
  get: (clave, porDefecto = null) => tx('kv', 'readonly', (s) => s.get(clave), base?.()).then((v) => (v === undefined ? porDefecto : v)),
  set: (clave, valor) => tx('kv', 'readwrite', (s) => s.put(valor, clave), base?.()),
  del: (clave) => tx('kv', 'readwrite', (s) => s.delete(clave), base?.()),
});

/** Claves sueltas de la cuenta activa (usuario, vehículos, preferencias). */
export const kv = clavesEn();
/** Claves del equipo, comunes a todas las cuentas (configuración de contactos). */
export const kvEquipo = clavesEn(() => ORIGINAL);

export const legajos = {
  todos: () => tx('legajos', 'readonly', (s) => s.getAll()).then((l) => (l ?? []).sort((a, b) => (a.hecho.fecha < b.hecho.fecha ? 1 : -1))),
  uno: (id) => tx('legajos', 'readonly', (s) => s.get(id)).then((l) => l ?? null),
  guardar: (legajo) => tx('legajos', 'readwrite', (s) => s.put(legajo)).then(() => legajo),
  borrar: (id) => tx('legajos', 'readwrite', (s) => s.delete(id)),
};

export const archivos = {
  get: (id) => tx('archivos', 'readonly', (s) => s.get(id)).then((b) => b ?? null),
  set: (id, blob) => tx('archivos', 'readwrite', (s) => s.put(blob, id)),
  del: (id) => tx('archivos', 'readwrite', (s) => s.delete(id)),
};

/** Vacía la base activa: legajos, fotos y claves. `conservar` son claves de `kv` que no se tocan. */
export async function borrarTodo({ conservar = [] } = {}) {
  const guardadas = [];
  for (const clave of conservar) {
    const v = await kv.get(clave, undefined);
    if (v !== undefined && v !== null) guardadas.push([clave, v]);
  }
  const db = await abrir();
  await Promise.all(['kv', 'legajos', 'archivos'].map((n) => new Promise((ok, mal) => {
    const t = db.transaction(n, 'readwrite');
    t.objectStore(n).clear();
    t.oncomplete = ok;
    t.onerror = () => mal(t.error);
  })));
  for (const [clave, v] of guardadas) await kv.set(clave, v);
}

/** Pide al navegador que no desaloje lo guardado (fotos incluidas) cuando le falte espacio. */
export async function pedirPersistencia() {
  try { return Boolean(await navigator.storage?.persist?.()); } catch { return false; }
}

// Almacenamiento local (IndexedDB). Todo queda en el dispositivo de la persona: legajos, vehículos y
// las fotos como binarios. Interfaz chica a propósito, para poder cambiarla por un backend sin tocar
// las vistas: get/set de claves sueltas, y guardar/listar/borrar legajos y archivos.

const NOMBRE = 'mv-transito';
const VERSION = 1;
let conexion = null;

function abrir() {
  if (conexion) return conexion;
  conexion = new Promise((ok, mal) => {
    const req = indexedDB.open(NOMBRE, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('legajos')) db.createObjectStore('legajos', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('archivos')) db.createObjectStore('archivos');
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error ?? new Error('No se pudo abrir el almacenamiento del dispositivo.'));
  });
  return conexion;
}

async function tx(almacen, modo, fn) {
  const db = await abrir();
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

export const kv = {
  get: (clave, porDefecto = null) => tx('kv', 'readonly', (s) => s.get(clave)).then((v) => (v === undefined ? porDefecto : v)),
  set: (clave, valor) => tx('kv', 'readwrite', (s) => s.put(valor, clave)),
  del: (clave) => tx('kv', 'readwrite', (s) => s.delete(clave)),
};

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

export async function borrarTodo() {
  const db = await abrir();
  await Promise.all(['kv', 'legajos', 'archivos'].map((n) => new Promise((ok, mal) => {
    const t = db.transaction(n, 'readwrite');
    t.objectStore(n).clear();
    t.oncomplete = ok;
    t.onerror = () => mal(t.error);
  })));
}

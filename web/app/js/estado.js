// Estado de la sesión y acceso a los datos guardados en el dispositivo.

import { kv, legajos as almacen, archivos, borrarTodo } from './db.js';
import { combinarConfig } from '../core/config.js';
import { crearLegajo } from '../core/legajo.js';
import { sembrarDemo, USUARIO_DEMO } from '../core/demo.js';
import { sha256, sellar } from '../core/hash.js';

export const estado = {
  usuario: null,          // { nombre, email, foto?, demo?, verificado? }
  config: combinarConfig(),
  vehiculos: [],
  voz: true,
  audio: {},              // manifiesto de frases grabadas: { id: { hash, seg } }
  experto: false,         // panel del profesional desbloqueado en esta sesión
};

async function leerJSON(ruta) {
  try {
    const r = await fetch(ruta, { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function iniciar() {
  const [usuario, vehiculos, voz, configLocal, publicada, audio] = await Promise.all([
    kv.get('usuario'), kv.get('vehiculos', []), kv.get('voz', true), kv.get('config', {}),
    leerJSON('config.json'), leerJSON('audio/manifest.json'),
  ]);
  estado.usuario = usuario;
  estado.vehiculos = vehiculos ?? [];
  estado.voz = voz !== false;
  estado.config = combinarConfig(publicada, configLocal);
  estado.audio = audio ?? {};
}

export async function guardarConfigLocal(cambios) {
  const previa = await kv.get('config', {});
  const nueva = { ...previa, ...cambios };
  await kv.set('config', nueva);
  estado.config = combinarConfig(await leerJSON('config.json'), nueva);
}

export async function entrar(usuario) {
  estado.usuario = usuario;
  await kv.set('usuario', usuario);
}

export async function entrarDemo() {
  await entrar({ ...USUARIO_DEMO });
  const { vehiculos, legajos, imagenes } = sembrarDemo(new Date());
  estado.vehiculos = vehiculos;
  await kv.set('vehiculos', vehiculos);
  // Las fotos de la demo son fotos de archivo (reales, con licencia libre) que vienen con la app.
  // Se guardan y se sellan igual que una foto propia. Si alguna no se puede leer, entra la ilustración.
  const leidas = new Map();
  const fotoDeArchivo = async (archivo) => {
    if (!leidas.has(archivo)) {
      leidas.set(archivo, fetch(`img/casos/${archivo}`).then((r) => (r.ok ? r.blob() : null)).catch(() => null));
    }
    return leidas.get(archivo);
  };
  for (const l of legajos) {
    const evidencias = [];
    for (const e of l.evidencias) {
      const { archivo, respaldo } = imagenes[e.id];
      const real = archivo ? await fotoDeArchivo(archivo) : null;
      const blob = real ? new Blob([real], { type: 'image/jpeg' }) : new Blob([respaldo], { type: 'image/svg+xml' });
      await archivos.set(e.id, blob);
      const { credito, fuente, ...resto } = e;
      evidencias.push({ ...(real ? e : resto), tipoMime: blob.type, tamano: blob.size, sha256: await sha256(blob) });
    }
    const { sellarAlSembrar, ...resto } = l;
    const completo = { ...resto, evidencias };
    await almacen.guardar(sellarAlSembrar ? await sellar(completo, new Date(completo.actualizado)) : completo);
  }
  await kv.set('correlativo', legajos.length);
}

export async function salir() {
  // Al salir de la demo se borra todo lo sintético. Con una cuenta propia los datos quedan en el equipo.
  if (estado.usuario?.demo) {
    await borrarTodo();
    estado.vehiculos = [];
  } else {
    await kv.del('usuario');
  }
  estado.usuario = null;
  estado.experto = false;
}

export async function borrarMisDatos() {
  await borrarTodo();
  estado.usuario = null;
  estado.vehiculos = [];
  estado.experto = false;
}

export async function guardarVehiculos(lista) {
  estado.vehiculos = lista;
  await kv.set('vehiculos', lista);
}

export async function guardarVoz(activa) {
  estado.voz = activa;
  await kv.set('voz', activa);
}

export async function nuevoLegajo(tipo, vehiculo) {
  const correlativo = (await kv.get('correlativo', 0)) + 1;
  await kv.set('correlativo', correlativo);
  const titular = { nombre: estado.usuario?.nombre ?? '', email: estado.usuario?.email ?? '', telefono: estado.usuario?.telefono ?? '' };
  const l = crearLegajo({ tipo, titular, vehiculo, correlativo });
  await almacen.guardar(l);
  return l;
}

export const guardarLegajo = (l) => almacen.guardar(l);
export const leerLegajo = (id) => almacen.uno(id);
export const listarLegajos = () => almacen.todos();
export async function borrarLegajo(l) {
  for (const e of l.evidencias) await archivos.del(e.id);
  await almacen.borrar(l.id);
}

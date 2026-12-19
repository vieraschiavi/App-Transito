// Estado de la sesión y acceso a los datos guardados en el dispositivo.

import { kv, kvEquipo, legajos as almacen, archivos, borrarTodo, usarBase, pedirPersistencia } from './db.js';
import { baseParaCuenta, SUFIJO_DEMO } from '../core/cuentas.js';
import { combinarConfig } from '../core/config.js';
import { crearLegajo } from '../core/legajo.js';
import { sembrarDemo } from '../core/demo.js';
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

// Qué base del equipo está en uso y qué cuentas ya entraron. Es un puntero, no un dato de la persona:
// por eso va en localStorage y no dentro de una de las bases.
const CLAVE_BASE = 'mvt.base';
const CLAVE_CUENTAS = 'mvt.cuentas';
function leerLocal(clave, porDefecto) {
  try { const v = localStorage.getItem(clave); return v === null ? porDefecto : JSON.parse(v); } catch { return porDefecto; }
}
function guardarLocal(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin localStorage se sigue con la base original */ }
}
function elegirBase(sufijo) {
  usarBase(sufijo);
  guardarLocal(CLAVE_BASE, sufijo);
}

/** Lee de la base activa lo que es de la cuenta: quién es, sus vehículos y si quiere la voz. */
async function cargarCuenta() {
  const [usuario, vehiculos, voz] = await Promise.all([kv.get('usuario'), kv.get('vehiculos', []), kv.get('voz', true)]);
  estado.usuario = usuario;
  estado.vehiculos = vehiculos ?? [];
  estado.voz = voz !== false;
  estado.experto = false;
}

export async function iniciar() {
  const guardada = leerLocal(CLAVE_BASE, '');
  usarBase(typeof guardada === 'string' && /^[\w-]*$/.test(guardada) ? guardada : '');
  const [, configLocal, publicada, audio] = await Promise.all([
    cargarCuenta(), kvEquipo.get('config', {}), leerJSON('config.json'), leerJSON('audio/manifest.json'),
  ]);
  // Una demo que quedó a medias (se cerró la app mientras se preparaba) no es una sesión: se descarta.
  if (leerLocal(CLAVE_BASE, '') === SUFIJO_DEMO && !estado.usuario?.demo) {
    await borrarTodo();
    elegirBase('');
    await cargarCuenta();
  }
  // Quien ya tenía la sesión abierta antes de que hubiera una base por cuenta queda anotado como la primera.
  if (estado.usuario && !estado.usuario.demo) {
    const { cuentas } = baseParaCuenta(leerLocal(CLAVE_CUENTAS, {}), estado.usuario);
    guardarLocal(CLAVE_CUENTAS, cuentas);
  }
  estado.config = combinarConfig(publicada, configLocal);
  estado.audio = audio ?? {};
}

export async function guardarConfigLocal(cambios) {
  const previa = await kvEquipo.get('config', {});
  const nueva = { ...previa, ...cambios };
  await kvEquipo.set('config', nueva);
  estado.config = combinarConfig(await leerJSON('config.json'), nueva);
}

/**
 * Abre la sesión de una cuenta en SU base. Si esa persona ya había usado la app en este equipo,
 * vuelve a encontrar sus vehículos, sus legajos y los datos que había cargado de sí misma.
 */
export async function entrar(usuario) {
  const { sufijo, cuentas } = baseParaCuenta(leerLocal(CLAVE_CUENTAS, {}), usuario);
  if (!usuario.demo) guardarLocal(CLAVE_CUENTAS, cuentas);
  elegirBase(sufijo);
  const anterior = usuario.demo ? null : await kv.get('perfil');
  const mismo = anterior && String(anterior.email ?? '').toLowerCase() === String(usuario.email ?? '').toLowerCase();
  const completo = mismo ? { ...anterior, ...usuario } : usuario;
  await kv.set('usuario', completo);
  await cargarCuenta();
}

/** Datos de la persona que se cargan después de crear la cuenta: celular, contacto de confianza, libreta. */
export async function guardarPerfil(cambios) {
  estado.usuario = { ...estado.usuario, ...cambios };
  await kv.set('usuario', estado.usuario);
}

export async function entrarDemo() {
  const { usuario, vehiculos, legajos, imagenes } = sembrarDemo(new Date());
  // La demo se arma en una base aparte y siempre desde cero: nunca toca los datos de una cuenta.
  elegirBase(SUFIJO_DEMO);
  await borrarTodo();
  await entrar(usuario);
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
  if (estado.usuario?.demo) {
    // Al salir de la demo se borra lo sintético (que vive en su propia base) y se vuelve a la base
    // original: si ahí había una sesión abierta, sigue abierta, con todo lo suyo.
    await borrarTodo();
    elegirBase('');
    await cargarCuenta();
    return;
  }
  // Con una cuenta propia los datos quedan en el equipo, en la base de esa cuenta. Lo que la persona
  // cargó de sí misma (celular, contacto de confianza) se guarda para cuando vuelva a entrar.
  await kv.set('perfil', estado.usuario);
  await kv.del('usuario');
  estado.usuario = null;
  estado.vehiculos = [];
  estado.experto = false;
}

/** Borra todo lo de la cuenta abierta: legajos, fotos, vehículos, chat y sus propios datos. */
export async function borrarMisDatos() {
  // En la base original también vive la configuración del equipo, que no es un dato de la persona.
  await borrarTodo({ conservar: ['config'] });
  estado.usuario = null;
  estado.vehiculos = [];
  estado.experto = false;
}

/** Quién figura en la bitácora por lo que se hace desde esta sesión. */
export const actorActual = () => (estado.experto ? 'experto' : 'cliente');

export async function guardarVehiculos(lista) {
  estado.vehiculos = lista;
  await kv.set('vehiculos', lista);
}

export async function guardarVoz(activa) {
  estado.voz = activa;
  await kv.set('voz', activa);
}

let creando = null;
/** Crea un legajo. Dos toques seguidos no crean dos: el segundo recibe el mismo que el primero. */
export function nuevoLegajo(tipo, vehiculo) {
  creando ??= crear(tipo, vehiculo).finally(() => { setTimeout(() => { creando = null; }, 1500); });
  return creando;
}

async function crear(tipo, vehiculo) {
  const correlativo = (await kv.get('correlativo', 0)) + 1;
  await kv.set('correlativo', correlativo);
  pedirPersistencia(); // sin esperar: es un pedido al navegador, no un paso del legajo
  const titular = { nombre: estado.usuario?.nombre ?? '', email: estado.usuario?.email ?? '', telefono: estado.usuario?.telefono ?? '' };
  const l = crearLegajo({ tipo, titular, vehiculo, correlativo });
  await almacen.guardar(l);
  return l;
}

export const guardarLegajo = (l) => almacen.guardar(l);

/**
 * Aplica un cambio sobre la última versión guardada del legajo, no sobre la copia que tenía la
 * pantalla: así un trabajo lento (sellar fotos, esperar el GPS) no pisa lo que se guardó mientras tanto.
 * `cambio` recibe el legajo actual y devuelve el nuevo.
 */
export async function modificarLegajo(id, cambio) {
  const actual = await almacen.uno(id);
  if (!actual) throw new Error('Este legajo ya no está en el equipo.');
  return almacen.guardar(await cambio(actual));
}
export const leerLegajo = (id) => almacen.uno(id);
export const listarLegajos = () => almacen.todos();
export async function borrarLegajo(l) {
  for (const e of l.evidencias) await archivos.del(e.id);
  await almacen.borrar(l.id);
}

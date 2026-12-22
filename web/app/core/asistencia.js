// Lo que se necesita a mano en el momento: el seguro del vehículo a un toque, el aviso a un contacto,
// la tarjeta de datos para el otro conductor, el aviso a la aseguradora y qué vence pronto.
// Funciones puras, sin DOM. Regla de la casa: acá no se inventa un teléfono; si no hay dato, se dice.

import { buscarAseguradora } from './directorio.js';
import { enlaceTel, enlaceMapa, numeroWhatsApp } from './enlaces.js';
import { TIPO_POR_ID } from './tipos.js';
import { fechaLarga } from './texto.js';

export const DIAS_AVISO_VENCIMIENTO = 30;
const MS_DIA = 86400000;

const accion = (id, rotulo, detalle, url, extra = {}) => ({ id, rotulo, detalle, url, ...extra });

/**
 * El seguro de un vehículo, listo para usar: a quién llamar y cómo.
 * `estado`: sin_vehiculo | sin_seguro | sin_cargar | directorio | propio | sin_telefonos | demo
 */
export function seguroDe(vehiculo, { demo = false } = {}) {
  const base = { nombre: '', poliza: vehiculo?.poliza ?? '', aseguradora: null, acciones: [], nota: '' };
  if (!vehiculo) return { ...base, estado: 'sin_vehiculo', nota: 'Cargá tu vehículo y tu seguro para tener sus teléfonos a un toque.' };
  if (vehiculo.cobertura === 'ninguno') return { ...base, estado: 'sin_seguro', nota: 'Este vehículo figura sin seguro. El SOA es obligatorio para circular.' };
  const nombre = String(vehiculo.aseguradora ?? '').trim();
  if (!nombre) return { ...base, estado: 'sin_cargar', nota: 'Falta cargar la aseguradora de este vehículo.' };

  const a = buscarAseguradora(nombre);
  const propioSiniestros = enlaceTel(vehiculo.telSiniestros);
  const propioAuxilio = enlaceTel(vehiculo.telAuxilio);

  if (demo && !a && !propioSiniestros) {
    return { ...base, nombre, estado: 'demo', nota: 'Aseguradora inventada para la demo. Con tu seguro real, estos botones llaman a su central de siniestros.',
      acciones: [
        accion('siniestros', 'Siniestros', 'Línea de 24 horas', '', { simulada: true, principal: true }),
        accion('auxilio', 'Auxilio y grúa', 'Mecánica y traslado', '', { simulada: true }),
        accion('whatsapp', 'WhatsApp', 'Chat de la aseguradora', '', { simulada: true }),
      ] };
  }

  const acciones = [];
  const telSiniestros = propioSiniestros || enlaceTel(a?.siniestros?.tel);
  const telAuxilio = propioAuxilio || enlaceTel(a?.auxilio?.tel);
  const mismoNumero = telSiniestros && telAuxilio === telSiniestros;
  if (telSiniestros) {
    acciones.push(accion('siniestros', mismoNumero ? 'Siniestros y auxilio' : 'Siniestros',
      propioSiniestros ? vehiculo.telSiniestros : a.siniestros.muestra, telSiniestros, { principal: true }));
  }
  if (telAuxilio && !mismoNumero) acciones.push(accion('auxilio', 'Auxilio y grúa', propioAuxilio ? vehiculo.telAuxilio : a.auxilio.muestra, telAuxilio));
  if (a?.whatsapp) acciones.push(accion('whatsapp', 'WhatsApp', a.whatsapp.nota, `https://wa.me/${numeroWhatsApp(a.whatsapp.numero)}`));
  if (a?.denuncia_url) acciones.push(accion('denuncia_web', 'Denuncia web', 'Formulario de la aseguradora', a.denuncia_url));
  if (a?.web) acciones.push(accion('sitio', 'Sitio', 'Página oficial', a.web));

  if (a) {
    const faltaSiniestros = !telSiniestros ? ' No publica teléfono de siniestros: usá el que figura en tu póliza.' : '';
    return { ...base, nombre: a.nombre_corto, aseguradora: a, estado: 'directorio', acciones, nota: `${a.nota}${faltaSiniestros}`.trim() };
  }
  if (acciones.length) return { ...base, nombre, estado: 'propio', acciones, nota: 'Teléfonos cargados por vos desde tu póliza.' };
  return { ...base, nombre, estado: 'sin_telefonos', nota: 'Esta aseguradora no está en el directorio. Cargá el teléfono de siniestros que figura en tu póliza y queda a un toque.' };
}

const DIA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Días desde hoy (fecha local de `ahora`) hasta un día AAAA-MM-DD. null si la fecha no existe. */
function diasHasta(dia, ahora) {
  const m = DIA_ISO.exec(String(dia ?? ''));
  if (!m) return null;
  const [y, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(Date.UTC(y, mes - 1, d));
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== d) return null;
  return Math.round((f.getTime() - Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())) / MS_DIA);
}

const estadoVencimiento = (restan) => (restan < 0 ? 'vencido' : restan <= DIAS_AVISO_VENCIMIENTO ? 'pronto' : 'ok');

/** Lo que vence: el seguro de cada vehículo y la libreta de conducir. Primero lo más urgente. */
export function vencimientos({ vehiculos = [], usuario = null } = {}, ahora = new Date()) {
  const lista = [];
  for (const v of vehiculos ?? []) {
    if (v.cobertura === 'ninguno') continue;
    const restan = diasHasta(v.vencimiento, ahora);
    if (restan === null) continue;
    lista.push({ id: `seguro:${v.id}`, clase: 'seguro', titulo: `Seguro del ${[v.marca, v.modelo].filter(Boolean).join(' ') || 'vehículo'}`,
      detalle: [v.matricula, v.aseguradora || 'aseguradora sin cargar'].filter(Boolean).join(' · '), vence: v.vencimiento, restan, estado: estadoVencimiento(restan), ruta: '#/vehiculos' });
  }
  const libreta = diasHasta(usuario?.libretaVence, ahora);
  if (libreta !== null) {
    lista.push({ id: 'libreta', clase: 'libreta', titulo: 'Libreta de conducir', detalle: 'La renovás en la intendencia',
      vence: usuario.libretaVence, restan: libreta, estado: estadoVencimiento(libreta), ruta: '#/mis-datos' });
  }
  return lista.sort((a, b) => a.restan - b.restan);
}

/** Mensaje para el contacto de confianza. Dice dónde está la persona; no afirma cómo está nadie. */
export function mensajeUbicacion({ nombre = '', lat = null, lng = null, lugar = '' } = {}) {
  const mapa = enlaceMapa(lat, lng);
  return [
    `Soy ${nombre || 'yo'}. Tuve un siniestro de tránsito y te aviso desde MV Tránsito.`,
    lugar && `Lugar: ${lugar}`,
    mapa && `Mi ubicación: ${mapa}`,
    'Te llamo en cuanto pueda.',
  ].filter(Boolean).join('\n');
}

/** Los datos que se intercambian con el otro conductor. Ni cédula ni mail: lo que hace falta y nada más. */
export function tarjetaIntercambio({ usuario = {}, vehiculo = null } = {}) {
  const conSeguro = vehiculo && vehiculo.cobertura !== 'ninguno';
  const filas = [
    ['Conductor', usuario?.nombre],
    ['Celular', usuario?.telefono],
    ['Vehículo', vehiculo && [vehiculo.marca, vehiculo.modelo, vehiculo.anio].filter(Boolean).join(' ')],
    ['Matrícula', vehiculo?.matricula],
    ['Aseguradora', conSeguro && vehiculo.aseguradora],
    ['Póliza', conSeguro && vehiculo.poliza],
  ].filter(([, valor]) => valor);
  return { filas, texto: ['Mis datos por el siniestro de tránsito:', ...filas.map(([rotulo, valor]) => `${rotulo}: ${valor}`)].join('\n') };
}

/** Aviso del siniestro a la aseguradora propia: hechos del legajo, sin opinar sobre quién tuvo la culpa. */
export function avisoAseguradora(legajo) {
  const h = legajo.hecho;
  const v = legajo.vehiculo;
  const lesionados = h.lesionados === true ? `Con lesionados${h.lesionadosDetalle ? `: ${h.lesionadosDetalle}` : ''}` : h.lesionados === false ? 'Sin lesionados' : 'Lesionados: a confirmar';
  const L = [
    'Aviso de siniestro de tránsito',
    '',
    `Asegurado: ${legajo.titular?.nombre || 'a completar'}${legajo.titular?.telefono ? ` · ${legajo.titular.telefono}` : ''}`,
    v && `Vehículo: ${[v.marca, v.modelo, v.anio].filter(Boolean).join(' ')} · matrícula ${v.matricula || 'a completar'}`,
    v?.poliza && `Póliza: ${v.poliza}`,
    '',
    `Tipo: ${TIPO_POR_ID[legajo.tipo].nombre}`,
    `Fecha y hora: ${fechaLarga(h.fecha, { hora: true })}`,
    `Lugar: ${h.lugar?.texto || 'a completar'}`,
    lesionados,
    h.policia?.intervino === true && `Intervino la policía${h.policia.seccional ? ` (${h.policia.seccional})` : ''}${h.policia.novedad ? ` · novedad ${h.policia.novedad}` : ''}`,
  ];
  if (legajo.terceros.length) {
    L.push('', 'Otros involucrados:');
    for (const t of legajo.terceros) {
      L.push(`- ${[t.nombre, t.matricula && `matrícula ${t.matricula}`, [t.marca, t.modelo].filter(Boolean).join(' '), t.aseguradora && `seguro ${t.aseguradora}`, t.poliza && `póliza ${t.poliza}`].filter(Boolean).join(' · ') || 'sin datos'}`);
    }
  }
  if (h.relato) L.push('', 'Cómo ocurrió:', h.relato);
  L.push('', `Tengo ${legajo.evidencias.length} foto${legajo.evidencias.length === 1 ? '' : 's'} y el detalle en el legajo ${legajo.numero} de MV Tránsito.`);
  return L.filter((x) => x !== false && x !== null && x !== undefined).join('\n');
}

// Búsquedas "cerca de mí" en el mapa del teléfono. No usan ningún dato propio: las resuelve el mapa.
export const CERCA = Object.freeze([
  { id: 'seccional', nombre: 'Seccional policial', icono: 'escudo', consulta: 'seccional policial' },
  { id: 'emergencia', nombre: 'Emergencia médica', icono: 'cruz', consulta: 'emergencia hospital' },
  { id: 'grua', nombre: 'Grúa y auxilio', icono: 'grua', consulta: 'grúa auxilio mecánico' },
  { id: 'taller', nombre: 'Taller de chapa', icono: 'llave', consulta: 'taller chapa y pintura' },
  { id: 'gomeria', nombre: 'Gomería', icono: 'rueda', consulta: 'gomería' },
  { id: 'estacion', nombre: 'Estación de servicio', icono: 'surtidor', consulta: 'estación de servicio' },
]);

export function enlaceCerca(id) {
  const c = CERCA.find((x) => x.id === id);
  return c ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.consulta)}` : '';
}

/** Qué conviene dejar cargado antes de necesitarlo. */
export function preparacion({ usuario = {}, vehiculos = [] } = {}) {
  const lista = vehiculos ?? [];
  const conSeguro = lista.some((v) => v.cobertura === 'ninguno' || (v.aseguradora && v.poliza));
  const pasos = [
    { id: 'vehiculo', titulo: 'Tu vehículo', detalle: 'Marca, modelo, año y matrícula', hecho: lista.length > 0, ruta: '#/vehiculos' },
    { id: 'seguro', titulo: 'Tu seguro y la póliza', detalle: 'Para llamar a siniestros con un toque', hecho: lista.length > 0 && conSeguro, ruta: '#/vehiculos' },
    { id: 'celular', titulo: 'Tu celular', detalle: 'Va en la tarjeta para el otro conductor', hecho: String(usuario?.telefono ?? '').replace(/\D/g, '').length >= 8, ruta: '#/mis-datos' },
    { id: 'contacto', titulo: 'Un contacto de confianza', detalle: 'Para avisarle dónde estás', hecho: numeroWhatsApp(usuario?.contacto?.whatsapp).length >= 10, ruta: '#/mis-datos' },
  ];
  const hechos = pasos.filter((p) => p.hecho).length;
  return { pasos, hechos, completa: hechos === pasos.length };
}

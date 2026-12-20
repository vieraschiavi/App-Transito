// El legajo: todo lo que se junta sobre un siniestro. Funciones puras: cada una devuelve un legajo
// NUEVO y nunca modifica el que recibe, así la bitácora no se puede "corregir" por accidente.

import { ESTADO_POR_ID, TIPO_POR_ID, CATEGORIA_POR_ID } from './tipos.js';
import { fechaLarga } from './texto.js';

let contador = 0;
export function nuevoId(prefijo = 'x') {
  contador += 1;
  const azar = Math.random().toString(36).slice(2, 8);
  return `${prefijo}_${Date.now().toString(36)}${contador.toString(36)}${azar}`;
}

/** MVT-2026-0007: año del hecho + correlativo del dispositivo. */
export function numeroLegajo(anio, correlativo) {
  return `MVT-${anio}-${String(correlativo).padStart(4, '0')}`;
}

export function crearLegajo({ tipo = 'choque', titular = {}, vehiculo = null, correlativo = 1, ahora = new Date(), demo = false } = {}) {
  if (!TIPO_POR_ID[tipo]) throw new Error(`Tipo de siniestro desconocido: ${tipo}`);
  const ts = ahora.toISOString();
  return {
    id: nuevoId('leg'),
    numero: numeroLegajo(ahora.getFullYear(), correlativo),
    creado: ts,
    actualizado: ts,
    estado: 'en_calle',
    tipo,
    titular: { nombre: titular.nombre ?? '', email: titular.email ?? '', telefono: titular.telefono ?? '', ci: titular.ci ?? '' },
    vehiculo: vehiculo ? { ...vehiculo } : null,
    hecho: {
      fecha: ts,
      lugar: { texto: '', lat: null, lng: null, precision: null },
      relato: '',
      lesionados: null,
      lesionadosDetalle: '',
      policia: { intervino: null, seccional: '', novedad: '' },
      avisoAseguradora: { hecho: false, fecha: null, numero: '' },
    },
    terceros: [],
    testigos: [],
    evidencias: [],
    pasos: {},
    chat: [],
    notasExperto: [],
    derivaciones: [],
    sello: null,
    bitacora: [{ ts, actor: 'sistema', accion: 'Legajo creado', detalle: TIPO_POR_ID[tipo].nombre }],
    demo,
  };
}

/** Agrega un renglón a la bitácora. `actor`: cliente | vera | experto | sistema. */
export function anotar(legajo, actor, accion, detalle = '', ahora = new Date()) {
  const ts = ahora.toISOString();
  return { ...legajo, actualizado: ts, bitacora: [...legajo.bitacora, { ts, actor, accion, detalle }] };
}

export function actualizarHecho(legajo, cambios, ahora = new Date()) {
  return { ...legajo, actualizado: ahora.toISOString(), hecho: { ...legajo.hecho, ...cambios } };
}

export function cambiarEstado(legajo, estado, actor = 'sistema', ahora = new Date()) {
  if (!ESTADO_POR_ID[estado]) throw new Error(`Estado desconocido: ${estado}`);
  if (legajo.estado === estado) return legajo;
  return anotar({ ...legajo, estado }, actor, 'Cambio de estado', `${ESTADO_POR_ID[legajo.estado]?.nombre ?? legajo.estado} → ${ESTADO_POR_ID[estado].nombre}`, ahora);
}

export function agregarTercero(legajo, tercero, ahora = new Date(), actor = 'cliente') {
  const t = { id: nuevoId('ter'), rol: 'Conductor del otro vehículo', ...tercero };
  return anotar({ ...legajo, terceros: [...legajo.terceros, t] }, actor, 'Datos de un tercero', [t.nombre, t.matricula].filter(Boolean).join(' · '), ahora);
}

export function actualizarTercero(legajo, id, cambios, ahora = new Date()) {
  return { ...legajo, actualizado: ahora.toISOString(), terceros: legajo.terceros.map((t) => (t.id === id ? { ...t, ...cambios } : t)) };
}

export function quitarTercero(legajo, id, ahora = new Date(), actor = 'cliente') {
  const t = legajo.terceros.find((x) => x.id === id);
  if (!t) return legajo;
  // Quitar también es un hecho del legajo: la bitácora tiene que contar todo lo que pasó.
  return anotar({ ...legajo, terceros: legajo.terceros.filter((x) => x.id !== id) }, actor, 'Tercero quitado', [t.nombre, t.matricula].filter(Boolean).join(' · '), ahora);
}

export function agregarTestigo(legajo, testigo, ahora = new Date(), actor = 'cliente') {
  const t = { id: nuevoId('tes'), ...testigo };
  return anotar({ ...legajo, testigos: [...legajo.testigos, t] }, actor, 'Testigo agregado', t.nombre ?? '', ahora);
}

export function quitarTestigo(legajo, id, ahora = new Date(), actor = 'cliente') {
  const t = legajo.testigos.find((x) => x.id === id);
  if (!t) return legajo;
  return anotar({ ...legajo, testigos: legajo.testigos.filter((x) => x.id !== id) }, actor, 'Testigo quitado', t.nombre ?? '', ahora);
}

/**
 * `capturada` es el momento en que el archivo entró al legajo, no necesariamente cuando se sacó la
 * foto: una foto elegida de la galería puede ser de otro día. Por eso `origen` dice de dónde vino
 * ('camara' | 'galeria') y, si el archivo trae su propia fecha, va aparte en `fechaArchivo`.
 */
export function agregarEvidencia(legajo, evidencia, ahora = new Date(), actor = 'cliente') {
  if (!CATEGORIA_POR_ID[evidencia.categoria]) throw new Error(`Categoría de evidencia desconocida: ${evidencia.categoria}`);
  const e = { id: nuevoId('ev'), capturada: ahora.toISOString(), ...evidencia };
  // Evidencia nueva = el sello anterior ya no cubre todo: se borra para que se vuelva a sellar.
  return anotar({ ...legajo, evidencias: [...legajo.evidencias, e], sello: null }, actor, 'Evidencia agregada',
    `${CATEGORIA_POR_ID[e.categoria].nombre}${e.sha256 ? ` · ${e.sha256.slice(0, 12)}…` : ''}`, ahora);
}

export function quitarEvidencia(legajo, id, ahora = new Date(), actor = 'cliente') {
  const e = legajo.evidencias.find((x) => x.id === id);
  if (!e) return legajo;
  return anotar({ ...legajo, evidencias: legajo.evidencias.filter((x) => x.id !== id), sello: null }, actor, 'Evidencia quitada',
    CATEGORIA_POR_ID[e.categoria]?.nombre ?? e.categoria, ahora);
}

export function marcarPaso(legajo, pasoId, hecho = true, ahora = new Date()) {
  return { ...legajo, actualizado: ahora.toISOString(), pasos: { ...legajo.pasos, [pasoId]: hecho } };
}

export function agregarMensaje(legajo, de, texto, extra = {}, ahora = new Date()) {
  return { ...legajo, actualizado: ahora.toISOString(), chat: [...legajo.chat, { ts: ahora.toISOString(), de, texto, ...extra }] };
}

export function agregarNotaExperto(legajo, autor, texto, ahora = new Date()) {
  const nota = { ts: ahora.toISOString(), autor, texto };
  return anotar({ ...legajo, notasExperto: [...legajo.notasExperto, nota] }, 'experto', 'Nota del profesional', autor, ahora);
}

export function registrarDerivacion(legajo, a, canal, ahora = new Date()) {
  const quien = a === 'escribano' ? 'escribano' : 'abogado';
  const con = { ...legajo, derivaciones: [...legajo.derivaciones, { ts: ahora.toISOString(), a: quien, canal }] };
  // Lo que la app sabe es que se abrió el canal con el mensaje armado: mandarlo depende de la persona.
  return anotar(con, 'cliente', `Envío al ${quien} preparado`, canal, ahora);
}

/** Cambia (o quita, con null) el vehículo propio del legajo. Queda anotado en la bitácora. */
export function cambiarVehiculo(legajo, vehiculo, actor = 'cliente', ahora = new Date()) {
  const antes = legajo.vehiculo?.matricula ?? '';
  const despues = vehiculo?.matricula ?? '';
  if (antes === despues && Boolean(legajo.vehiculo) === Boolean(vehiculo)) return legajo;
  return anotar({ ...legajo, vehiculo: vehiculo ? { ...vehiculo } : null }, actor, vehiculo ? 'Vehículo del legajo' : 'Vehículo quitado del legajo',
    vehiculo ? [vehiculo.marca, vehiculo.modelo, vehiculo.matricula].filter(Boolean).join(' ') : antes, ahora);
}

/** La documentación pedida por la aseguradora (Ley 19.678, art. 36) ya se entregó, o se desmarca. */
export function marcarDocumentacion(legajo, hecho = true, actor = 'cliente', ahora = new Date()) {
  const con = actualizarHecho(legajo, { documentacionAseguradora: { hecho, fecha: hecho ? ahora.toISOString() : null } }, ahora);
  return anotar(con, actor, hecho ? 'Documentación entregada a la aseguradora' : 'Documentación a la aseguradora: pendiente', '', ahora);
}

/** La aseguradora respondió el reclamo por SOA (o se desmarca). */
export function marcarRespuestaReclamo(legajo, respondido = true, actor = 'experto', ahora = new Date()) {
  if (!legajo.reclamo?.fecha) return legajo;
  return anotar({ ...legajo, reclamo: { ...legajo.reclamo, respondido } }, actor,
    respondido ? 'La aseguradora respondió el reclamo' : 'Respuesta de la aseguradora: pendiente', '', ahora);
}

/** Tipos de siniestro en los que la persona puede no haber ido en un vehículo propio. */
export const SIN_VEHICULO_PROPIO = Object.freeze(['peaton', 'ciclista', 'pasajero']);

// Qué tiene que tener un legajo para que un profesional pueda trabajar sin volver a preguntar.
const REQUISITOS = [
  { id: 'fecha', nombre: 'Fecha y hora del hecho', ok: (l) => Boolean(l.hecho.fecha) },
  { id: 'lugar', nombre: 'Lugar', ok: (l) => Boolean(l.hecho.lugar.texto || l.hecho.lugar.lat != null) },
  { id: 'relato', nombre: 'Relato de lo que pasó', ok: (l) => (l.hecho.relato ?? '').trim().length >= 20 },
  { id: 'lesionados', nombre: 'Si hubo lesionados', ok: (l) => l.hecho.lesionados !== null },
  { id: 'vehiculo', nombre: 'Tu vehículo y tu seguro', ok: (l) => Boolean(l.vehiculo?.matricula),
    // A pie, en bicicleta o de pasajero puede no haber vehículo propio: solo se pide si se cargó uno.
    aplica: (l) => Boolean(l.vehiculo) || !SIN_VEHICULO_PROPIO.includes(l.tipo) },
  { id: 'tercero', nombre: 'Datos del otro vehículo o persona', ok: (l) => l.terceros.some((t) => t.matricula || t.nombre),
    aplica: (l) => !['objeto', 'animal', 'estacionado', 'fuga'].includes(l.tipo) },
  { id: 'seguro_tercero', nombre: 'Seguro del otro', ok: (l) => l.terceros.some((t) => t.aseguradora),
    aplica: (l) => !['objeto', 'animal', 'estacionado', 'fuga', 'sin_seguro', 'peaton', 'ciclista'].includes(l.tipo) },
  { id: 'fotos', nombre: 'Al menos 4 fotos', ok: (l) => l.evidencias.length >= 4 },
  { id: 'policia', nombre: 'Si intervino la policía', ok: (l) => l.hecho.policia.intervino !== null },
];

export function completitud(legajo) {
  const aplican = REQUISITOS.filter((r) => !r.aplica || r.aplica(legajo));
  const items = aplican.map((r) => ({ id: r.id, nombre: r.nombre, ok: Boolean(r.ok(legajo)) }));
  const hechos = items.filter((i) => i.ok).length;
  return { items, hechos, total: items.length, porcentaje: Math.round((hechos / items.length) * 100), faltan: items.filter((i) => !i.ok) };
}

/** Resumen en texto plano para mandar por WhatsApp o mail. Sin datos que no estén cargados. */
export function resumenTexto(legajo, { para = 'abogado' } = {}) {
  const t = TIPO_POR_ID[legajo.tipo];
  const h = legajo.hecho;
  const L = [];
  L.push(`*MV Tránsito · Legajo ${legajo.numero}*`);
  // Desde la demo el mensaje puede llegarle a un profesional de verdad: que no lo confunda con un caso.
  if (legajo.demo) L.push('_Legajo de DEMOSTRACIÓN: personas, vehículos y pólizas inventados. No es un caso real._');
  L.push(`${t.nombre} · ${fechaLarga(h.fecha, { hora: true })}`);
  if (h.lugar.texto) L.push(`Lugar: ${h.lugar.texto}`);
  if (h.lugar.lat != null) L.push(`Mapa: https://maps.google.com/?q=${h.lugar.lat},${h.lugar.lng}`);
  L.push('');
  L.push(`Titular: ${legajo.titular.nombre || 'sin nombre'}${legajo.titular.telefono ? ` · ${legajo.titular.telefono}` : ''}`);
  if (legajo.vehiculo) {
    const v = legajo.vehiculo;
    L.push(`Vehículo: ${[v.marca, v.modelo, v.anio].filter(Boolean).join(' ')} · ${v.matricula ?? 's/m'}`);
    if (v.aseguradora) L.push(`Seguro: ${v.aseguradora}${v.poliza ? ` · póliza ${v.poliza}` : ''}`);
  }
  L.push(`Lesionados: ${h.lesionados === null ? 'sin dato' : h.lesionados ? `sí${h.lesionadosDetalle ? ` (${h.lesionadosDetalle})` : ''}` : 'no'}`);
  L.push(`Policía: ${h.policia.intervino === null ? 'sin dato' : h.policia.intervino ? `sí${h.policia.novedad ? ` · novedad ${h.policia.novedad}` : ''}` : 'no'}`);
  for (const x of legajo.terceros) {
    L.push(`${x.rol ?? 'Tercero'}: ${[x.nombre, x.matricula, x.aseguradora && `seguro ${x.aseguradora}`, x.poliza && `póliza ${x.poliza}`, x.telefono].filter(Boolean).join(' · ') || 'sin datos'}`);
  }
  if (legajo.testigos.length) L.push(`Testigos: ${legajo.testigos.map((x) => [x.nombre, x.telefono].filter(Boolean).join(' ')).join('; ')}`);
  L.push(`Evidencia: ${legajo.evidencias.length} archivo(s)${legajo.sello ? ` · sello ${legajo.sello.hash.slice(0, 16)}…` : ''}`);
  if (h.relato) { L.push(''); L.push(`Relato: ${h.relato}`); }
  L.push('');
  L.push(para === 'escribano'
    ? 'Solicito presupuesto y coordinación para un acta notarial de constatación sobre esta evidencia.'
    : 'Solicito asesoramiento sobre cómo seguir con este caso.');
  return L.join('\n');
}

/** Copia serializable para exportar (sin los binarios, que viajan aparte). */
export function exportable(legajo) {
  return { formato: 'mv-transito/legajo', version: 1, exportado: new Date().toISOString(), legajo };
}

const RE_ID = /^[\w-]{3,64}$/;
const RE_NUMERO = /^[A-Z]{2,5}-\d{4}-\d{3,6}$/;
const LISTAS_DEL_LEGAJO = ['terceros', 'testigos', 'evidencias', 'chat', 'notasExperto', 'derivaciones', 'bitacora'];
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Lee un legajo exportado. El archivo viene de afuera (lo manda un cliente, pasa por un mail o un
 * chat), así que no se confía en él: tiene que tener la forma completa, categorías que la app conoce
 * y ningún enlace que no sea https.
 */
export function importar(objeto) {
  if (objeto?.formato !== 'mv-transito/legajo' || !objeto.legajo?.id || !objeto.legajo?.numero) {
    throw new Error('El archivo no es un legajo de MV Tránsito.');
  }
  const l = objeto.legajo;
  if (!TIPO_POR_ID[l.tipo] || !ESTADO_POR_ID[l.estado]) throw new Error('El legajo tiene un tipo o un estado que esta versión no conoce.');
  const completo = LISTAS_DEL_LEGAJO.every((k) => Array.isArray(l[k]))
    && esObjeto(l.titular) && esObjeto(l.pasos) && esObjeto(l.hecho)
    && esObjeto(l.hecho.lugar) && esObjeto(l.hecho.policia) && esObjeto(l.hecho.avisoAseguradora);
  if (!completo) throw new Error('El legajo está incompleto o dañado.');
  if (l.evidencias.some((e) => !esObjeto(e) || typeof e.id !== 'string' || !CATEGORIA_POR_ID[e.categoria])) {
    throw new Error('El legajo trae una evidencia que esta versión no conoce.');
  }
  if (!RE_ID.test(String(l.id)) || !RE_NUMERO.test(String(l.numero))) throw new Error('El legajo tiene un número o un identificador con un formato que no es el de MV Tránsito.');
  if (l.evidencias.some((e) => !RE_ID.test(e.id))) throw new Error('El legajo trae una evidencia con un identificador inválido.');
  const coord = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const evidencias = l.evidencias.map(({ fuente, lat, lng, ...e }) => ({
    ...e, lat: coord(lat), lng: coord(lng),
    ...(typeof fuente === 'string' && /^https:\/\//.test(fuente) ? { fuente } : {}),
  }));
  const lugar = { ...l.hecho.lugar, lat: coord(l.hecho.lugar.lat), lng: coord(l.hecho.lugar.lng) };
  return { ...l, hecho: { ...l.hecho, lugar }, evidencias, demo: false, importado: true };
}

/** Copia de un legajo importado con identificador nuevo, para que no pise a uno que ya está en el equipo. */
export function conIdNuevo(legajo) {
  return { ...legajo, id: nuevoId('leg') };
}

/** Nombre de archivo seguro a partir de un texto que puede venir de afuera. */
export function nombreSeguro(texto, respaldo = 'legajo') {
  const limpio = String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return limpio || respaldo;
}

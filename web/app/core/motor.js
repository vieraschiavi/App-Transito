// Motor de respuestas de Vera, sin red: busca en la base de conocimiento la entrada que mejor
// contesta la pregunta. Responde al instante (y por eso la voz no tiene latencia: cada respuesta
// ya tiene su audio grabado). Si no encuentra nada con confianza, lo dice y deriva; no improvisa.

import { KB, KB_POR_ID, FRASES } from './kb.js';
import { normalizar, raices, raiz } from './texto.js';

// Señales de que hay una persona en riesgo: pasan por delante de cualquier otra respuesta.
const URGENCIA = /\b(herid[oa]s?|lesionad[oa]s?|sangr\w*|inconscient\w*|no respira|atrapad[oa]s?|desmay\w*|convulsion\w*|se muere|murio|fallec\w*|no se mueve|no reacciona)\b/;
// "No hay heridos", "nadie salió lastimado": la palabra está, la urgencia no.
const NEGADORES = new Set(['no', 'sin', 'nadie', 'ningun', 'ninguno', 'ninguna', 'ni', 'tampoco', 'nunca']);
// Algo que pasó hace tiempo no es una emergencia de ahora.
const PASADO = /\bhace (?:\w+ ){0,2}(?:dias?|semanas?|mes|meses|anos?)\b|\b(?:el ano|el mes|la semana) pasad[oa]\b|\b(?:ayer|anteayer|antes de ayer)\b/;
// Preguntas sobre qué cubre o cómo se reclama: se contestan, con el 911 como recordatorio arriba.
const INFORMATIVA = /\b(?:cubre|cubren|cobertura|indemniza\w*|cuanto (?:se )?(?:paga|cobra|pagan)|plazos?|prescrib\w*|reclam\w*|que es|para que sirve|quien paga)\b/;

/**
 * ¿Hay una persona en riesgo ahora? 'si': se responde con la emergencia. 'aviso': la pregunta es
 * informativa pero nombra heridos; se contesta y se recuerda el 911. 'descartada': nombra heridos
 * para decir que no los hay, o habla de algo que ya pasó. 'no': no los nombra.
 */
export function urgenciaDe(textoNormalizado) {
  const t = textoNormalizado;
  let nombra = false;
  let hay = false;
  for (const m of t.matchAll(new RegExp(URGENCIA.source, 'g'))) {
    nombra = true;
    const antes = t.slice(0, m.index).trim().split(' ').slice(-3);
    if (!antes.some((p) => NEGADORES.has(p))) { hay = true; break; }
  }
  if (!nombra) return 'no';
  if (!hay || PASADO.test(t)) return 'descartada';
  return INFORMATIVA.test(t) ? 'aviso' : 'si';
}

const SALUDO = /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|que tal|hey|ey)\b/;
const GRACIAS = /\b(gracias|muchas gracias|genial gracias|te agradezco|barbaro gracias)\b/;

const UMBRAL = 3;

// Índice: por cada entrada, sus claves como frases normalizadas y como raíces sueltas.
const INDICE = KB.map((e) => {
  const frases = e.claves.map(normalizar).filter(Boolean);
  const sueltas = new Set();
  for (const f of frases) for (const p of f.split(' ')) if (p.length > 2) sueltas.add(raiz(p));
  const titulo = new Set(raices(e.titulo));
  return { id: e.id, frases, sueltas, titulo };
});

function puntuar(idx, textoNorm, raicesPregunta) {
  let puntos = 0;
  const conEspacios = ` ${textoNorm} `;
  for (const f of idx.frases) {
    if (conEspacios.includes(` ${f} `)) puntos += f.includes(' ') ? 3 + f.split(' ').length : 3;
  }
  for (const r of raicesPregunta) {
    if (idx.sueltas.has(r)) puntos += 1;
    if (idx.titulo.has(r)) puntos += 1;
  }
  return puntos;
}

/**
 * @param {string} pregunta
 * @param {{ tipo?: string }} contexto  tipo de siniestro del legajo abierto, si hay
 * @returns {{ id: string, entrada: object|null, texto: string, voz: string, audio: string,
 *             confianza: number, sugerencias: object[], derivar: string|null, urgente: boolean,
 *             aviso911: boolean }}  aviso911: la pregunta nombra heridos; se contesta y se recuerda el 911
 */
export function responder(pregunta, contexto = {}) {
  const t = normalizar(pregunta);
  const frase = (clave) => ({ id: clave, entrada: null, texto: FRASES[clave].texto, voz: FRASES[clave].voz, audio: `frase_${clave}`,
    confianza: 1, sugerencias: sugeridas(['primeros_pasos', 'plazos', 'abogado_cuando']), derivar: null, urgente: false });

  if (!t) return frase('saludo');

  const urgencia = urgenciaDe(t);
  if (urgencia === 'si') return armar(KB_POR_ID.emergencia_heridos, 99, true);
  const aviso911 = urgencia === 'aviso';

  const rs = raices(t);
  let mejor = null;
  let segundo = null;
  for (const idx of INDICE) {
    // Si la persona dijo que no hay heridos, la respuesta de emergencia no puede ganar por sus palabras.
    if (urgencia === 'descartada' && idx.id === 'emergencia_heridos') continue;
    let p = puntuar(idx, t, rs);
    // Un empujón chico a las entradas del tipo de caso que la persona tiene abierto.
    if (p > 0 && contexto.tipo && TIPO_A_KB[contexto.tipo]?.includes(idx.id)) p += 1;
    if (!mejor || p > mejor.p) { segundo = mejor; mejor = { idx, p }; } else if (!segundo || p > segundo.p) { segundo = { idx, p }; }
  }

  // La entrada general ("qué hago si choqué") comparte palabras con casi todo: si hay otra más
  // específica que también alcanza, gana la específica.
  if (mejor && KB_POR_ID[mejor.idx.id].general && segundo && segundo.p >= UMBRAL + 1 && segundo.p >= mejor.p * 0.45) {
    [mejor, segundo] = [segundo, mejor];
  }

  if (!mejor || mejor.p < UMBRAL) {
    if (SALUDO.test(t) && rs.length <= 3) return frase('saludo');
    if (GRACIAS.test(t)) return frase('gracias');
    const r = frase('no_se');
    return { ...r, confianza: 0, derivar: 'abogado', aviso911 };
  }
  return { ...armar(KB_POR_ID[mejor.idx.id], mejor.p, false, segundo && segundo.p >= UMBRAL ? [segundo.idx.id] : []), aviso911 };
}

function sugeridas(ids) {
  return ids.map((id) => KB_POR_ID[id]).filter(Boolean).map((e) => ({ id: e.id, titulo: e.titulo }));
}

function armar(entrada, confianza, urgente, extra = []) {
  const ids = [...new Set([...extra, ...(entrada.sugerir ?? [])])].filter((id) => id !== entrada.id).slice(0, 3);
  return {
    id: entrada.id, entrada, texto: entrada.respuesta, voz: entrada.voz, audio: `kb_${entrada.id}`,
    confianza, sugerencias: sugeridas(ids), derivar: entrada.derivar ?? null, urgente, aviso911: false,
  };
}

export function porId(id) {
  const e = KB_POR_ID[id];
  return e ? armar(e, 99, id === 'emergencia_heridos') : null;
}

// Qué entradas de la base son las propias de cada tipo de siniestro.
export const TIPO_A_KB = Object.freeze({
  choque: ['primeros_pasos', 'datos_tercero', 'danos_materiales', 'aviso_seguro'],
  moto: ['moto', 'soa_reclamo', 'atencion_medica'],
  peaton: ['peaton_ciclista', 'emergencia_heridos', 'soa_reclamo', 'penal'],
  ciclista: ['peaton_ciclista', 'soa_reclamo', 'atencion_medica'],
  cadena: ['cadena', 'datos_tercero', 'danos_materiales'],
  estacionado: ['estacionado', 'testigos', 'aviso_seguro'],
  fuga: ['sin_seguro_fuga', 'policia_denuncia', 'testigos'],
  sin_seguro: ['sin_seguro_fuga', 'danos_materiales', 'soa_reclamo'],
  pasajero: ['pasajero', 'soa_reclamo', 'atencion_medica'],
  animal: ['animal', 'policia_denuncia', 'aviso_seguro'],
  objeto: ['pozo_obra', 'escribano_acta', 'aviso_seguro'],
});

/** Preguntas que se ofrecen como atajos al abrir el chat. */
export const ATAJOS = Object.freeze([
  { texto: 'Acabo de chocar, ¿qué hago?', id: 'primeros_pasos' },
  { texto: '¿Puedo mover el auto?', id: 'mover_vehiculos' },
  { texto: '¿Qué cubre el SOA?', id: 'soa_que_es' },
  { texto: '¿Cuánto tiempo tengo para reclamar?', id: 'plazos' },
  { texto: 'El otro no tiene seguro', id: 'sin_seguro_fuga' },
  { texto: 'Me ofrecen un arreglo', id: 'oferta' },
  { texto: '¿Para qué sirve el escribano?', id: 'escribano_acta' },
]);

// Vera en línea (opcional). La app responde sola, sin red, con su base verificada. Esta función
// solo entra cuando la base no tiene la respuesta y el dueño de la app activó "IA en línea".
//
// Reglas que este archivo hace cumplir:
//  - La clave vive en el servidor (variable de entorno). Nunca viaja a la app ni al navegador.
//  - A la IA le llega la pregunta, el tipo de caso y hasta seis mensajes anteriores. No le llegan
//    fotos, nombres, matrículas guardadas ni datos de terceros del legajo.
//  - La IA responde SOLO con lo que está en la base de MV Tránsito. Si no está, lo dice y deriva.
//  - Entradas acotadas y un tope de pedidos por minuto, para que no se use como chat gratis.
//
// Variables de entorno: ANTHROPIC_API_KEY (obligatoria para que funcione), MVT_ORIGENES (opcional,
// orígenes extra permitidos separados por coma, p. ej. el dominio propio).

import Anthropic from '@anthropic-ai/sdk';
import { KB, TEMAS, FECHA_VERIFICACION } from '../web/app/core/kb.js';
import { PLAZOS, DIAS_HABILES_RESPUESTA_SOA } from '../web/app/core/plazos.js';
import { EMERGENCIAS } from '../web/app/core/directorio.js';

export const MODELO = 'claude-opus-5-5';
export const LIMITES = Object.freeze({ pregunta: 600, mensaje: 1200, historial: 6, porMinuto: 12, porDia: 600, cuerpoBytes: 16000, tokensRespuesta: 1500 });
const ORIGENES_APP = ['https://localhost', 'capacitor://localhost', 'http://localhost:8787'];

/** Todo lo que Vera sabe, en un solo texto estable (así el servidor de IA lo guarda en caché). */
export function contextoBase() {
  const porTema = Object.entries(TEMAS).map(([tema, nombre]) => {
    const entradas = KB.filter((e) => e.tema === tema).map((e) => {
      const fuentes = e.fuentes.length ? `\nFuentes: ${e.fuentes.map((f) => f.t).join('; ')}` : '';
      const deriva = e.derivar ? `\nSi hace falta un profesional: ${e.derivar}` : '';
      return `### ${e.titulo}\n${e.respuesta}${fuentes}${deriva}`;
    });
    return `## ${nombre}\n\n${entradas.join('\n\n')}`;
  });
  const plazos = Object.values(PLAZOS).map((p) => `- ${p.nombre}: ${p.dias ? `${p.dias} días corridos` : `${p.anios} años`} (${p.norma}). ${p.detalle}`);
  plazos.push(`- Respuesta de la aseguradora a un reclamo por SOA: ${DIAS_HABILES_RESPUESTA_SOA} días hábiles (Ley 18.412, art. 12).`);
  const emergencia = EMERGENCIAS.find((e) => e.principal);
  return [
    `# Base de conocimiento de MV Tránsito (Uruguay) · verificada el ${FECHA_VERIFICACION}`,
    ...porTema,
    `## Plazos generales\n\n${plazos.join('\n')}`,
    `## Emergencias\n\n- ${emergencia.nombre}: ${emergencia.telefono}. ${emergencia.para}`,
  ].join('\n\n');
}

export const INSTRUCCIONES = `Sos Vera, la asistente de MV Tránsito: una app uruguaya que acompaña a personas que tuvieron un siniestro de tránsito. Hablás en español rioplatense, de vos, con calma y sin vueltas. Quien te escribe puede estar en la calle, nervioso, leyendo en el teléfono.

Tu trabajo es orientar con la base de conocimiento que viene abajo. Esa base fue verificada contra la normativa uruguaya; tu memoria general no. Por eso:

- Respondé solo con lo que la base dice. No agregues artículos, plazos, montos, multas, teléfonos ni requisitos que no estén ahí, aunque creas saberlos: un dato legal equivocado le puede costar el reclamo a la persona.
- Si la base no alcanza para contestar, decilo en una frase y derivá al abogado. Eso es una buena respuesta, no una falla.
- No evalúes quién tuvo la culpa, cuánto vale un reclamo ni si conviene aceptar una oferta: eso lo define el abogado con las pruebas.
- Si en el mensaje hay señales de personas heridas o en peligro, lo primero que decís es que llamen al 911.
- No sos abogada ni escribana y esto es orientación general. No hace falta repetirlo en cada respuesta: la app ya lo muestra.

El abogado del equipo es el Dr. Mateo Pacheco y el escribano es el Esc. Maximiliano Piñero. Al escribano se deriva lo que necesita fe pública: actas de constatación, certificar la evidencia del legajo, cartas poder, acuerdos. Lo demás que excede la orientación va al abogado.

Formato: la respuesta se muestra en una burbuja de chat y además se lee en voz alta. Escribí de 2 a 6 oraciones, o una lista corta con guiones si son pasos. Podés marcar en **negrita** lo más importante. Sin títulos, sin tablas, sin enlaces.

Al final, en una línea aparte, escribí exactamente una de estas tres marcas, que la app usa para ofrecer el botón de contacto y no se le muestra a la persona:
DERIVAR: abogado
DERIVAR: escribano
DERIVAR: ninguno`;

const esTexto = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

/** Valida el pedido. Devuelve { ok, datos } o { ok: false, error }. No confía en nada de lo que llega. */
export function validar(cuerpo) {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return { ok: false, error: 'El pedido tiene que ser un objeto JSON.' };
  if (!esTexto(cuerpo.pregunta, LIMITES.pregunta)) return { ok: false, error: `La pregunta es obligatoria y no puede pasar de ${LIMITES.pregunta} caracteres.` };
  const historial = cuerpo.historial ?? [];
  if (!Array.isArray(historial) || historial.length > LIMITES.historial) return { ok: false, error: `El historial admite hasta ${LIMITES.historial} mensajes.` };
  const limpio = [];
  for (const m of historial) {
    if (!m || !['yo', 'vera'].includes(m.de) || typeof m.texto !== 'string' || m.texto.length > LIMITES.mensaje) return { ok: false, error: 'Hay un mensaje del historial con formato inválido.' };
    if (m.texto.trim()) limpio.push({ de: m.de, texto: m.texto.trim() });
  }
  let caso = null;
  if (cuerpo.caso != null) {
    const c = cuerpo.caso;
    if (typeof c !== 'object' || !esTexto(c.tipo, 60) || ![true, false, null, undefined].includes(c.lesionados) || (c.dias != null && !(Number.isFinite(c.dias) && c.dias >= 0 && c.dias < 40000))) {
      return { ok: false, error: 'Los datos del caso tienen un formato inválido.' };
    }
    caso = { tipo: c.tipo.trim(), lesionados: c.lesionados ?? null, dias: c.dias == null ? null : Math.round(c.dias) };
  }
  return { ok: true, datos: { pregunta: cuerpo.pregunta.trim(), historial: limpio, caso } };
}

/** Arma los mensajes para la IA. El historial tiene que empezar por la persona y alternar. */
export function armarMensajes({ pregunta, historial, caso }) {
  const mensajes = [];
  for (const m of historial) {
    const role = m.de === 'yo' ? 'user' : 'assistant';
    if (!mensajes.length && role === 'assistant') continue;
    mensajes.push({ role, content: m.texto });
  }
  // La última pregunta ya puede venir como último mensaje del historial: no se manda dos veces.
  if (mensajes.at(-1)?.role === 'user' && mensajes.at(-1).content === pregunta) mensajes.pop();
  const contexto = caso
    ? `[Caso abierto en la app: ${caso.tipo}. Lesionados: ${caso.lesionados === true ? 'sí' : caso.lesionados === false ? 'no' : 'todavía no se sabe'}.${caso.dias != null ? ` Pasaron ${caso.dias} día(s) desde el hecho.` : ''}]\n\n`
    : '';
  mensajes.push({ role: 'user', content: `${contexto}${pregunta}` });
  return mensajes;
}

/** Separa la marca de derivación del texto que ve la persona. */
export function separarDerivacion(texto) {
  const m = /\n?\s*DERIVAR:\s*(abogado|escribano|ninguno)\s*$/i.exec(texto);
  if (!m) return { texto: texto.trim(), derivar: null };
  const a = m[1].toLowerCase();
  return { texto: texto.slice(0, m.index).trim(), derivar: a === 'ninguno' ? null : a };
}

/** Tope de pedidos por minuto y por origen. Vive en memoria: frena el abuso simple, no un ataque distribuido. */
export function crearTope(porMinuto = LIMITES.porMinuto, ahora = () => Date.now()) {
  const vistos = new Map();
  return (clave) => {
    const t = ahora();
    const recientes = (vistos.get(clave) ?? []).filter((x) => t - x < 60000);
    if (recientes.length >= porMinuto) { vistos.set(clave, recientes); return false; }
    recientes.push(t);
    vistos.set(clave, recientes);
    if (vistos.size > 5000) for (const [k, v] of vistos) if (!v.some((x) => t - x < 60000)) vistos.delete(k);
    return true;
  };
}

/** Tope total por día de esta instancia: acota el gasto aunque los pedidos vengan de muchos orígenes. */
export function crearTopeDiario(porDia = LIMITES.porDia, ahora = () => Date.now()) {
  let dia = '';
  let cuenta = 0;
  return () => {
    const hoy = new Date(ahora()).toISOString().slice(0, 10);
    if (hoy !== dia) { dia = hoy; cuenta = 0; }
    if (cuenta >= porDia) return false;
    cuenta += 1;
    return true;
  };
}

// Un navegador manda siempre la cabecera Origin en un POST, también desde el mismo sitio. Un pedido
// sin ella viene de un programa suelto (curl, un script): no es la app, y no se le presta la clave.
function origenPermitido(origen, propio, extra) {
  if (!origen) return false;
  return origen === propio || ORIGENES_APP.includes(origen) || extra.includes(origen);
}

/** La dirección de quien pide, según la plataforma. Lo que manda el cliente en x-forwarded-for va último. */
function quienPide(req) {
  const h = req.headers;
  const dato = h['x-vercel-forwarded-for'] ?? h['x-real-ip'] ?? h['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'desconocido';
  return String(dato).split(',')[0].trim();
}

async function leerCuerpo(req) {
  // La plataforma puede entregar el cuerpo ya leído: el tope de tamaño vale igual.
  if (req.body && typeof req.body === 'object') {
    if (JSON.stringify(req.body).length > LIMITES.cuerpoBytes) throw new Error('cuerpo demasiado grande');
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (req.body.length > LIMITES.cuerpoBytes) throw new Error('cuerpo demasiado grande');
    return JSON.parse(req.body);
  }
  let crudo = '';
  for await (const trozo of req) {
    crudo += trozo;
    if (crudo.length > LIMITES.cuerpoBytes) throw new Error('cuerpo demasiado grande');
  }
  return JSON.parse(crudo || '{}');
}

/**
 * Crea el manejador. Las dependencias se pasan por parámetro para poder probarlo sin red:
 * `cliente` es un cliente de Anthropic (o un doble de prueba) y `tope` el limitador.
 */
export function crearManejador({ cliente = null, tope = crearTope(), topeDiario = null, entorno = process.env } = {}) {
  const porDia = Number(entorno.MVT_IA_TOPE_DIARIO);
  const quedaHoy = topeDiario ?? crearTopeDiario(Number.isFinite(porDia) && porDia > 0 ? porDia : LIMITES.porDia);
  const sistema = [{ type: 'text', text: `${INSTRUCCIONES}\n\n${contextoBase()}`, cache_control: { type: 'ephemeral' } }];
  const extra = (entorno.MVT_ORIGENES ?? '').split(',').map((s) => s.trim()).filter(Boolean);

  return async function manejador(req, res) {
    const responder = (estado, cuerpo) => { res.statusCode = estado; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(cuerpo)); };
    const origen = req.headers.origin;
    const propio = req.headers.host ? `https://${req.headers.host}` : '';
    if (!origenPermitido(origen, propio, extra)) return responder(403, { error: 'origen_no_permitido' });
    if (origen) { res.setHeader('access-control-allow-origin', origen); res.setHeader('vary', 'origin'); }
    if (req.method === 'OPTIONS') {
      res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
      res.setHeader('access-control-allow-headers', 'content-type');
      res.statusCode = 204;
      return res.end();
    }
    if (req.method !== 'POST') return responder(405, { error: 'solo_post' });

    if (!tope(quienPide(req))) { res.setHeader('retry-after', '60'); return responder(429, { error: 'demasiados_pedidos' }); }

    let cuerpo;
    try { cuerpo = await leerCuerpo(req); } catch { return responder(400, { error: 'json_invalido' }); }
    const v = validar(cuerpo);
    if (!v.ok) return responder(400, { error: 'pedido_invalido', detalle: v.error });

    // Sin reintentos: la app espera 20 segundos y después contesta con su base; un reintento llegaría tarde.
    const ia = cliente ?? (entorno.ANTHROPIC_API_KEY ? new Anthropic({ apiKey: entorno.ANTHROPIC_API_KEY, timeout: 18000, maxRetries: 0 }) : null);
    if (!ia) return responder(503, { error: 'ia_no_configurada' });
    if (!quedaHoy()) { res.setHeader('retry-after', '3600'); return responder(429, { error: 'tope_diario' }); }

    try {
      const respuesta = await ia.beta.messages.create({
        model: MODELO,
        max_tokens: LIMITES.tokensRespuesta,
        // Si un filtro de seguridad rechaza el pedido, el servidor lo reintenta solo en el modelo de respaldo.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // Respuestas cortas de chat: el esfuerzo bajo alcanza y responde más rápido.
        output_config: { effort: 'low' },
        system: sistema,
        messages: armarMensajes(v.datos),
      });
      if (respuesta.stop_reason === 'refusal') return responder(502, { error: 'sin_respuesta' });
      const texto = respuesta.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      if (!texto) return responder(502, { error: 'sin_respuesta' });
      return responder(200, separarDerivacion(texto));
    } catch (error) {
      // Del más específico al más general. A la app no le llega el detalle del proveedor.
      if (error instanceof Anthropic.RateLimitError) { res.setHeader('retry-after', '30'); return responder(429, { error: 'ia_ocupada' }); }
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) { console.error('[vera] la clave de IA no es válida o no tiene permiso'); return responder(503, { error: 'ia_no_configurada' }); }
      if (error instanceof Anthropic.APIConnectionError) return responder(504, { error: 'ia_sin_conexion' });
      if (error instanceof Anthropic.APIError) { console.error(`[vera] error ${error.status} del servicio de IA`); return responder(502, { error: 'ia_con_error' }); }
      console.error('[vera] error inesperado', error?.name);
      return responder(500, { error: 'error_interno' });
    }
  };
}

export default crearManejador();

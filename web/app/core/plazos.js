// Plazos de referencia de un legajo, calculados desde la fecha del hecho.
// Son los generales de la ley. No contemplan interrupciones, suspensiones ni lo que diga cada póliza:
// por eso cada uno lleva su fuente y la app los presenta como referencia a confirmar con el abogado.

const DIA = 24 * 60 * 60 * 1000;
const IMPO = 'https://www.impo.com.uy/bases';

export const PLAZOS = Object.freeze({
  aviso_aseguradora: { nombre: 'Denuncia a tu aseguradora', dias: 5, norma: 'Ley 19.678, art. 34', url: `${IMPO}/leyes/19678-2018/34`,
    detalle: 'Aviso inmediato y denuncia formal dentro de 5 días corridos, salvo que tu póliza dé un plazo mayor.', alertaDias: 2 },
  documentacion_aseguradora: { nombre: 'Documentación a tu aseguradora', dias: 15, norma: 'Ley 19.678, art. 36', url: `${IMPO}/leyes/19678-2018/36`,
    detalle: 'Información y documentación por escrito dentro de 15 días corridos.', alertaDias: 4 },
  soa: { nombre: 'Reclamo por SOA (lesiones o muerte)', anios: 2, norma: 'Ley 18.412, art. 14', url: `${IMPO}/leyes/18412-2008/14`,
    detalle: 'La acción contra la aseguradora prescribe a los 2 años del siniestro.', alertaDias: 120 },
  civil: { nombre: 'Reclamo civil contra el responsable', anios: 4, norma: 'Código Civil, art. 1332', url: `${IMPO}/codigo-civil/16603-1994/1332`,
    detalle: 'La acción por daños prescribe a los 4 años del hecho.', alertaDias: 180 },
});

export const DIAS_HABILES_RESPUESTA_SOA = 30;

function sumar(fecha, { dias = 0, anios = 0 }) {
  const f = new Date(fecha);
  if (anios) f.setFullYear(f.getFullYear() + anios);
  if (dias) f.setDate(f.getDate() + dias);
  return f;
}

/** Días de calendario entre dos fechas, ignorando la hora (negativo si ya pasó). */
export function diasEntre(desde, hasta) {
  const a = new Date(desde); a.setHours(0, 0, 0, 0);
  const b = new Date(hasta); b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / DIA);
}

/** Suma días hábiles (lunes a viernes). NO descuenta feriados: el resultado es aproximado. */
export function sumarDiasHabiles(fecha, n) {
  const f = new Date(fecha);
  let faltan = n;
  while (faltan > 0) {
    f.setDate(f.getDate() + 1);
    const d = f.getDay();
    if (d !== 0 && d !== 6) faltan -= 1;
  }
  return f;
}

function estadoDe(restan, alertaDias, cumplido) {
  if (cumplido) return 'cumplido';
  if (restan < 0) return 'vencido';
  if (restan <= alertaDias) return 'pronto';
  return 'vigente';
}

/**
 * Lista de plazos que aplican a un legajo.
 * @returns {{id, nombre, vence: string, restan: number, estado: 'vigente'|'pronto'|'vencido'|'cumplido', norma, url, detalle}[]}
 */
export function plazosDe(legajo, hoy = new Date()) {
  const hecho = legajo?.hecho?.fecha;
  if (!hecho) return [];
  const out = [];
  const agregar = (id, cumplido = false) => {
    const p = PLAZOS[id];
    const vence = sumar(hecho, p);
    const restan = diasEntre(hoy, vence);
    out.push({ id, nombre: p.nombre, vence: vence.toISOString(), restan, estado: estadoDe(restan, p.alertaDias, cumplido), norma: p.norma, url: p.url, detalle: p.detalle });
  };

  const cobertura = legajo.vehiculo?.cobertura;
  const tieneSeguro = Boolean(legajo.vehiculo?.aseguradora) && cobertura !== 'ninguno';
  if (tieneSeguro) {
    const avisado = Boolean(legajo.hecho.avisoAseguradora?.hecho);
    agregar('aviso_aseguradora', avisado);
    agregar('documentacion_aseguradora', false);
  }
  // Sin lesionados no hay reclamo por SOA. Si todavía no se sabe (null), se muestra igual.
  if (legajo.hecho.lesionados !== false) agregar('soa');
  agregar('civil');

  if (legajo.reclamo?.fecha) {
    const vence = sumarDiasHabiles(legajo.reclamo.fecha, DIAS_HABILES_RESPUESTA_SOA);
    const restan = diasEntre(hoy, vence);
    out.push({ id: 'respuesta_soa', nombre: 'Respuesta de la aseguradora al reclamo por SOA', vence: vence.toISOString(), restan,
      estado: estadoDe(restan, 5, Boolean(legajo.reclamo.respondido)), norma: 'Ley 18.412, art. 12', url: `${IMPO}/leyes/18412-2008/12`,
      detalle: '30 días hábiles desde que recibe la documentación mínima. Cálculo aproximado: no descuenta feriados.' });
  }
  return out;
}

/** El plazo que más apura entre los que no están cumplidos. */
export function plazoMasProximo(legajo, hoy = new Date()) {
  const abiertos = plazosDe(legajo, hoy).filter((p) => p.estado !== 'cumplido' && p.estado !== 'vencido');
  return abiertos.sort((a, b) => a.restan - b.restan)[0] ?? null;
}

export function textoRestan(restan) {
  if (restan < 0) return `venció hace ${-restan} día${restan === -1 ? '' : 's'}`;
  if (restan === 0) return 'vence hoy';
  if (restan === 1) return 'vence mañana';
  if (restan < 60) return `quedan ${restan} días`;
  if (restan < 730) return `quedan ${Math.round(restan / 30)} meses`;
  const anios = restan / 365;
  return `quedan ${anios.toFixed(1).replace('.', ',')} años`;
}

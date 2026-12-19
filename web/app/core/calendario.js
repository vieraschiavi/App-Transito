// Archivos .ics (iCalendar, RFC 5545) para llevar un plazo o un vencimiento al calendario del teléfono.
// Eventos de día completo con recordatorios: el aviso suena aunque la app esté cerrada o desinstalada.

const DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const dos = (n) => String(n).padStart(2, '0');
const CODIFICADOR = new TextEncoder();

/** Día AAAA-MM-DD de un instante, en la hora de Uruguay (un plazo vence allá, no donde esté el servidor). */
export function diaDe(instante, zona = 'America/Montevideo') {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(instante));
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

const escapar = (texto) => String(texto ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Parte una línea para que ninguna pase de 75 bytes, sin cortar una letra con tilde por la mitad. */
function plegar(linea) {
  const trozos = [];
  let actual = '';
  let bytes = 0;
  for (const letra of linea) {
    const peso = CODIFICADOR.encode(letra).length;
    const tope = trozos.length ? 74 : 75;   // las líneas de continuación empiezan con un espacio
    if (bytes + peso > tope) { trozos.push(actual); actual = ''; bytes = 0; }
    actual += letra;
    bytes += peso;
  }
  trozos.push(actual);
  return trozos.map((t, i) => (i ? ` ${t}` : t));
}

/** Un evento de día completo. `avisarDiasAntes`: recordatorios, en días antes del vencimiento. */
export function eventoDeDia({ uid, titulo, dia, descripcion = '', avisarDiasAntes = [] }) {
  const m = DIA.exec(String(dia ?? ''));
  if (!m) throw new Error(`Fecha inválida para el calendario: ${dia}`);
  const inicio = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const fin = new Date(inicio.getTime() + 86400000);
  const compacto = (f) => `${f.getUTCFullYear()}${dos(f.getUTCMonth() + 1)}${dos(f.getUTCDate())}`;
  return { uid, titulo, descripcion, inicio: compacto(inicio), fin: compacto(fin), avisos: [...new Set(avisarDiasAntes)].filter((d) => Number.isInteger(d) && d >= 0) };
}

export function armarICS(eventos, { ahora = new Date() } = {}) {
  const sello = `${ahora.getUTCFullYear()}${dos(ahora.getUTCMonth() + 1)}${dos(ahora.getUTCDate())}T${dos(ahora.getUTCHours())}${dos(ahora.getUTCMinutes())}${dos(ahora.getUTCSeconds())}Z`;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MV Transito//Plazos//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of eventos) {
    L.push('BEGIN:VEVENT', `UID:${escapar(e.uid)}@mv-transito`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${e.inicio}`, `DTEND;VALUE=DATE:${e.fin}`,
      `SUMMARY:${escapar(e.titulo)}`);
    if (e.descripcion) L.push(`DESCRIPTION:${escapar(e.descripcion)}`);
    L.push('TRANSP:TRANSPARENT');
    for (const dias of e.avisos) {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(e.titulo)}`, dias === 0 ? 'TRIGGER:PT9H' : `TRIGGER:-P${dias}D`, 'END:VALARM');
    }
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return `${L.flatMap(plegar).join('\r\n')}\r\n`;
}

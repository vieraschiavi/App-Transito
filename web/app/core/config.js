// Configuración por defecto. Los contactos de los profesionales NO van en el código: se cargan en
// Configuración (o en web/app/config.json al publicar) y hasta entonces los botones quedan apagados.

import { enlaceWhatsApp, enlaceMail } from './enlaces.js';

/** Versión de la app. La misma que package.json y el APK: un test lo controla. */
export const VERSION = '0.2.0';

export const CONFIG_BASE = Object.freeze({
  marca: 'MV Tránsito',
  asistente: 'Vera',
  abogado: { nombre: 'Mateo Pacheco', titulo: 'Abogado', whatsapp: '', mail: '', matricula: '', horario: '' },
  escribano: { nombre: 'Maximiliano Piñero', titulo: 'Escribano', whatsapp: '', mail: '', matricula: '', horario: '' },
  googleClientId: '',
  iaEndpoint: '/api/chat',
  iaActiva: false,
  pinExperto: '',
});

const conDato = (objeto) => Object.fromEntries(Object.entries(objeto ?? {}).filter(([, v]) => typeof v !== 'string' || v.trim() !== ''));

/**
 * Mezcla la base con lo publicado (config.json) y con lo que se cambió en este dispositivo.
 * Un campo de contacto vacío no tapa al de la capa anterior: quien abrió Configuración y guardó sin
 * cargar nada tiene que recibir igual los contactos que se publiquen después.
 */
export function combinarConfig(...capas) {
  const out = { ...CONFIG_BASE, abogado: { ...CONFIG_BASE.abogado }, escribano: { ...CONFIG_BASE.escribano } };
  for (const c of capas) {
    if (!c || typeof c !== 'object') continue;
    for (const [k, v] of Object.entries(c)) {
      if (k === 'abogado' || k === 'escribano') out[k] = { ...out[k], ...conDato(v) };
      else if (k in CONFIG_BASE) out[k] = v;
    }
  }
  return out;
}

/** Hay un WhatsApp o un mail que de verdad se puede abrir: la misma regla que arma los enlaces. */
export function contactoListo(profesional) {
  return Boolean(enlaceWhatsApp(profesional?.whatsapp) || enlaceMail(profesional?.mail));
}

/** Qué está mal en un contacto antes de guardarlo. Devuelve los mensajes (vacío si está bien). */
export function erroresDeContacto(profesional) {
  const errores = [];
  const w = String(profesional?.whatsapp ?? '').trim();
  const m = String(profesional?.mail ?? '').trim();
  if (w && !enlaceWhatsApp(w)) errores.push('El WhatsApp tiene que ser un celular con el formato 099 123 456 (o con +598). A un teléfono fijo no se le puede escribir.');
  if (m && !enlaceMail(m)) errores.push('El mail no tiene un formato válido.');
  return errores;
}

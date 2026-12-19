// Configuración por defecto. Los contactos de los profesionales NO van en el código: se cargan en
// Configuración (o en web/app/config.json al publicar) y hasta entonces los botones quedan apagados.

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

/** Mezcla la base con lo publicado (config.json) y con lo que se cambió en este dispositivo. */
export function combinarConfig(...capas) {
  const out = { ...CONFIG_BASE, abogado: { ...CONFIG_BASE.abogado }, escribano: { ...CONFIG_BASE.escribano } };
  for (const c of capas) {
    if (!c || typeof c !== 'object') continue;
    for (const [k, v] of Object.entries(c)) {
      if (k === 'abogado' || k === 'escribano') out[k] = { ...out[k], ...(v ?? {}) };
      else if (k in CONFIG_BASE) out[k] = v;
    }
  }
  return out;
}

export function contactoListo(profesional) {
  return Boolean((profesional?.whatsapp ?? '').replace(/\D/g, '').length >= 8 || /@/.test(profesional?.mail ?? ''));
}

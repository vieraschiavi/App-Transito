// Utilidades de interfaz. Todo lo que se interpola en `html` se escapa: un nombre o un relato cargado
// por una persona nunca se ejecuta como HTML. Solo pasa sin escapar lo marcado con `crudo()`.

const MAPA = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => MAPA[c]);

class Crudo { constructor(s) { this.s = s; } toString() { return this.s; } }
export const crudo = (s) => new Crudo(String(s ?? ''));

const valor = (v) => {
  if (v instanceof Crudo) return v.s;
  if (Array.isArray(v)) return v.map(valor).join('');
  if (v === null || v === undefined || v === false) return '';
  return esc(v);
};

export function html(partes, ...valores) {
  let out = '';
  partes.forEach((p, i) => { out += p + (i < valores.length ? valor(valores[i]) : ''); });
  return new Crudo(out);
}

/** Texto con formato mínimo: párrafos, listas con "- " y **negrita**. Escapa todo lo demás. */
export function formato(texto) {
  const bloques = String(texto ?? '').trim().split(/\n{2,}/);
  const neg = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  return crudo(bloques.map((b) => {
    const lineas = b.split('\n');
    const items = lineas.filter((l) => /^\s*[-•]\s+/.test(l));
    if (items.length && items.length === lineas.length) return `<ul>${items.map((l) => `<li>${neg(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    if (items.length) {
      const intro = lineas.filter((l) => !/^\s*[-•]\s+/.test(l)).map(neg).join('<br>');
      return `<p>${intro}</p><ul>${items.map((l) => `<li>${neg(l.replace(/^\s*[-•]\s+/, ''))}</li>`).join('')}</ul>`;
    }
    return `<p>${lineas.map(neg).join('<br>')}</p>`;
  }).join(''));
}

const P = {
  inicio: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  carpeta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  telefono: '<path d="M5 4h3.5l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5l1.5-2 4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  atras: '<path d="M15 5 8 12l7 7"/>',
  flecha: '<path d="m9 5 7 7-7 7"/>',
  alerta: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  auto: '<path d="M4 16v-3l2-5.5A2 2 0 0 1 7.9 6h8.2a2 2 0 0 1 1.9 1.5L20 13v3"/><path d="M3 16h18v2.5H3z"/><circle cx="7.5" cy="14" r="1"/><circle cx="16.5" cy="14" r="1"/>',
  autos: '<path d="M2.5 14v-2l1.3-3.6A1.5 1.5 0 0 1 5.2 7.4h5.1a1.5 1.5 0 0 1 1.4 1L13 12v2z"/><path d="M11.5 18v-2l1.3-3.6a1.5 1.5 0 0 1 1.4-1h4.6a1.5 1.5 0 0 1 1.4 1L21.5 16v2z"/><path d="m14 4 1.2 2M17.5 3.5v2.2M20.5 4.5l-1.2 1.8"/>',
  moto: '<circle cx="5.5" cy="16" r="3"/><circle cx="18.5" cy="16" r="3"/><path d="M5.5 16 9 10h5l4.5 6M13 7h3l1 3"/>',
  peaton: '<circle cx="12" cy="4.5" r="1.8"/><path d="M9 21l2-6-2-3 1-4 4 1 2 3M13 15l2 6M8 11l2-3"/>',
  bici: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 9 6.5H7M15 9l1-2.5"/>',
  cadena: '<rect x="2" y="10" width="6" height="5" rx="1.2"/><rect x="9" y="10" width="6" height="5" rx="1.2"/><rect x="16" y="10" width="6" height="5" rx="1.2"/><path d="M4 17.5h.1M11 17.5h.1M18 17.5h.1"/>',
  estacionado: '<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M9.5 16.5v-9h3.2a2.8 2.8 0 0 1 0 5.6H9.5"/>',
  fuga: '<path d="M3 15v-2l1.4-3.6A1.5 1.5 0 0 1 5.8 8.4h5a1.5 1.5 0 0 1 1.4 1L13.5 13v2z"/><path d="M16 8h5M15 12h6M17 16h4"/>',
  sinseguro: '<path d="M12 3 5 6v5.5c0 4.2 2.8 7.6 7 9 4.2-1.4 7-4.8 7-9V6z"/><path d="m9 9.5 6 6M15 9.5l-6 6"/>',
  bus: '<rect x="4" y="3.5" width="16" height="14" rx="2.5"/><path d="M4 11.5h16M7.5 20.5v-3M16.5 20.5v-3"/><circle cx="8" cy="14.5" r=".9"/><circle cx="16" cy="14.5" r=".9"/>',
  animal: '<path d="M4 9c1-3 3-4 5-4l1.5 2.5h3L15 5c2 0 4 1 5 4l-2 2v4a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-4z"/><path d="M9.5 12.5h.1M14.5 12.5h.1"/>',
  cono: '<path d="M9.5 4h5l4 14h-13z"/><path d="M3.5 20.5h17M8 10h8M7 14h10"/>',
  camara: '<path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5l1.5 2h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  escudo: '<path d="M12 3 5 6v5.5c0 4.2 2.8 7.6 7 9 4.2-1.4 7-4.8 7-9V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  balanza: '<path d="M12 4v16M6 20h12M5 7h14M5 7l-2.5 6a2.8 2.8 0 0 0 5 0zM19 7l-2.5 6a2.8 2.8 0 0 0 5 0z"/>',
  pluma: '<path d="M4 20c1-6 4-11 9-13l4 4c-2 5-7 8-13 9z"/><path d="m12 12-8 8M15 5l4 4"/>',
  libro: '<path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  reloj: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ubicacion: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  persona: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  personas: '<circle cx="9" cy="8.5" r="3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><circle cx="17.5" cy="9.5" r="2.3"/><path d="M16.5 14.6a4.6 4.6 0 0 1 5 4.9"/>',
  enviar: '<path d="M4 12 20 4.5 15.5 20l-3-6.5z"/><path d="m12.5 13.5 3-3"/>',
  sonido: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mudo: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  ok: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-4.9"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.3"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  salir: '<path d="M10 4.5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9.5"/>',
  compartir: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.2 10.9 7-3.7M8.2 13.1l7 3.7"/>',
  documento: '<path d="M6.5 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M13.5 3.5v4h4M8.5 12.5h7M8.5 16h5"/>',
  whatsapp: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.4 19z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .8a4 4 0 0 1-2.2-2.2l.8-1-1-2z"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  basura: '<path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 12.5h8L17 7"/>',
  sello: '<circle cx="12" cy="10" r="6"/><path d="m9.5 10 1.8 1.8L14.7 8.3M8.5 15 7 21l5-2.5 5 2.5-1.5-6"/>',
  video: '<rect x="3.5" y="5.5" width="13" height="13" rx="2.5"/><path d="m16.5 10.5 4-2.5v8l-4-2.5z"/>',
  candado: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  lapiz: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="m14 7 3 3"/>',
  subir: '<path d="M12 16V4.5M7.5 9 12 4.5 16.5 9M5 16.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  chat: '<path d="M4 6.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5v-3.5H6a2 2 0 0 1-2-2z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  brujula: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
};

export function icono(nombre, extra = '') {
  const d = P[nombre] ?? P.info;
  return crudo(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`);
}

export const LOGO = crudo(`<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5b83d"/><stop offset="1" stop-color="#e39a2e"/></linearGradient></defs><rect x="4" y="4" width="56" height="56" rx="16" fill="url(#lg)"/><path d="M32 13 15 20v13c0 10 7 17.500 17 20 10-2.500 17-10 17-20V20z" fill="#0a1a2f"/><path d="M32 23v8M32 35v8" stroke="#f5b83d" stroke-width="3.4" stroke-linecap="round"/><path d="m24 33 5 5 11-12" stroke="#fff" stroke-width="0" fill="none"/></svg>`);

// ---------- capas ----------
let temporizador = null;
export function toast(mensaje, ms = 2600) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = mensaje;
  t.classList.add('visto');
  clearTimeout(temporizador);
  temporizador = setTimeout(() => t.classList.remove('visto'), ms);
}

/** Abre una hoja inferior. Devuelve { cerrar, raiz }. El contenido es un `html`. */
export function hoja(contenido, { alCerrar } = {}) {
  const capas = document.getElementById('capas');
  const velo = document.createElement('div');
  velo.className = 'velo';
  velo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true"><div class="asa"></div>${valor(contenido)}</div>`;
  const cerrar = () => { velo.remove(); alCerrar?.(); };
  velo.addEventListener('click', (e) => { if (e.target === velo || e.target.closest('[data-cerrar]')) cerrar(); });
  capas.appendChild(velo);
  velo.querySelector('input, textarea, select, button')?.focus({ preventScroll: true });
  return { cerrar, raiz: velo.querySelector('.hoja') };
}

/** Pregunta sí/no en una hoja. Resuelve true o false. */
export function confirmar(titulo, detalle, { si = 'Sí', no = 'Cancelar', peligro = false } = {}) {
  return new Promise((resolver) => {
    let respondido = false;
    const h = hoja(html`<h2>${titulo}</h2><p class="chico">${detalle}</p>
      <div class="btn-fila" style="margin-top:16px">
        <button class="btn claro" data-no>${no}</button>
        <button class="btn ${peligro ? 'rojo' : ''}" data-si>${si}</button>
      </div>`, { alCerrar: () => { if (!respondido) resolver(false); } });
    h.raiz.querySelector('[data-si]').addEventListener('click', () => { respondido = true; h.cerrar(); resolver(true); });
    h.raiz.querySelector('[data-no]').addEventListener('click', () => { respondido = true; h.cerrar(); resolver(false); });
  });
}

/** Lee un formulario a objeto plano (recorta espacios). */
export function leerFormulario(form) {
  const out = {};
  for (const [k, v] of new FormData(form).entries()) out[k] = typeof v === 'string' ? v.trim() : v;
  return out;
}

export const iniciales = (nombre) => String(nombre ?? '').trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '·';

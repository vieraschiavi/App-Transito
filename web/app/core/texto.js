// Utilidades de texto sin DOM.

const DIACRITICOS = /[\u0300-\u036f]/g;

/** minúsculas, sin tildes ni signos; deja letras, números y espacios. */
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD').replace(DIACRITICOS, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VACIAS = new Set(('a al algo ante bajo con como cual cuando de del desde donde el ella ellos en entre era es esa ese eso esta este esto '
  + 'fue ha hay la las le les lo los mas me mi mis muy no nos o para pero por que se si sin sobre su sus te tengo tiene tu un una uno unos unas y ya yo '
  + 'hola buenas quiero saber puedo debo hacer hago tener hace pasa paso').split(' '));

/** Raíz muy simple para castellano: alcanza para emparejar plurales y conjugaciones comunes. */
export function raiz(palabra) {
  let p = palabra;
  if (p.length > 5) p = p.replace(/(aciones|amiento|imiento|adores|adoras)$/, '');
  if (p.length > 4) p = p.replace(/(ando|iendo|aron|ieron|aban|adas|ados|idas|idos|cion|ar|er|ir|es|as|os|an|en)$/, '');
  if (p.length > 3) p = p.replace(/[aeos]$/, '');
  return p;
}

export function palabras(texto) {
  return normalizar(texto).split(' ').filter((p) => p && !VACIAS.has(p));
}

export function raices(texto) {
  return palabras(texto).map(raiz);
}

/** Fecha ISO local AAAA-MM-DD. */
export function fechaISO(d) {
  const f = d instanceof Date ? d : new Date(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}`;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

/** "19 de diciembre de 2026" (con `hora`: "… · 16:40"). */
export function fechaLarga(valor, { hora = false } = {}) {
  if (!valor) return '';
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return '';
  const base = `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`;
  if (!hora) return base;
  const p = (n) => String(n).padStart(2, '0');
  return `${base} · ${p(f.getHours())}:${p(f.getMinutes())}`;
}

export function fechaCorta(valor) {
  if (!valor) return '';
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${p(f.getDate())}/${p(f.getMonth() + 1)}/${f.getFullYear()}`;
}

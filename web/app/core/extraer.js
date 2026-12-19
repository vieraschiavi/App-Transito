// Detecta datos sueltos en lo que la persona escribe o dicta ("la matrícula del otro es SBX 4821,
// está asegurado en…") para ofrecer anotarlos en el legajo. No adivina: solo patrones con forma clara.

import { normalizar } from './texto.js';

// Matrículas uruguayas de uso particular: tres letras y cuatro números (SBX 4821, SBX4821, sbx-4821).
const RE_MATRICULA = /\b([A-Za-z]{3})[\s-]?(\d{4})\b/g;
// Celulares uruguayos: 09X XXX XXX, con o sin +598.
const RE_CELULAR = /(?:\+?598[\s-]?)?\b0?(9\d)[\s.-]?(\d{3})[\s.-]?(\d{3})\b/g;
// Cédula: 1.234.567-8 o 12345678.
const RE_CI = /\b(\d{1})\.?(\d{3})\.?(\d{3})[-\s]?(\d)\b/g;
const RE_EMAIL = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g;
const RE_POLIZA = /p[oó]liza\s*(?:n(?:[uú]mero|ro|°|º)?\.?\s*)?(?:es\s*)?(?:la\s*)?[:#]?\s*([A-Za-z0-9][A-Za-z0-9/-]{3,19})/i;

// Palabras de tres letras que aparecen pegadas a un número de cuatro cifras sin ser matrícula.
const NO_MATRICULA = new Set(['ano', 'año', 'ley', 'art', 'del', 'los', 'las', 'por', 'con', 'ruta', 'tel', 'cel', 'nro', 'num', 'son', 'uyu', 'usd', 'km']);

export function extraerDatos(texto, aseguradoras = []) {
  const t = String(texto ?? '');
  const datos = [];

  for (const m of t.matchAll(RE_MATRICULA)) {
    if (NO_MATRICULA.has(m[1].toLowerCase())) continue;
    datos.push({ tipo: 'matricula', valor: `${m[1].toUpperCase()} ${m[2]}`, etiqueta: 'Matrícula' });
  }
  for (const m of t.matchAll(RE_CELULAR)) {
    datos.push({ tipo: 'telefono', valor: `0${m[1]} ${m[2]} ${m[3]}`, etiqueta: 'Teléfono' });
  }
  for (const m of t.matchAll(RE_EMAIL)) {
    datos.push({ tipo: 'email', valor: m[0].toLowerCase(), etiqueta: 'Mail' });
  }
  const pol = t.match(RE_POLIZA);
  if (pol && /\d/.test(pol[1])) datos.push({ tipo: 'poliza', valor: pol[1].toUpperCase(), etiqueta: 'Póliza' });

  const yaTomados = new Set(datos.filter((d) => d.tipo === 'telefono').map((d) => d.valor.replace(/\D/g, '')));
  for (const m of t.matchAll(RE_CI)) {
    const crudo = `${m[1]}${m[2]}${m[3]}${m[4]}`;
    if ([...yaTomados].some((tel) => tel.includes(crudo) || crudo.includes(tel.slice(1)))) continue;
    if (!/c[ée]dula|\bci\b|documento|\d\.\d{3}\.\d{3}/i.test(t)) continue;
    datos.push({ tipo: 'ci', valor: `${m[1]}.${m[2]}.${m[3]}-${m[4]}`, etiqueta: 'Cédula' });
  }

  const tn = ` ${normalizar(t)} `;
  for (const a of aseguradoras) {
    const nombres = [a.nombre_corto, a.nombre, ...(a.alias ?? [])].filter(Boolean);
    if (nombres.some((n) => tn.includes(` ${normalizar(n)} `))) {
      datos.push({ tipo: 'aseguradora', valor: a.nombre_corto || a.nombre, etiqueta: 'Aseguradora' });
    }
  }

  const vistos = new Set();
  return datos.filter((d) => {
    const k = `${d.tipo}:${d.valor}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/** Aplica los datos detectados al primer tercero del legajo (o crea uno). Devuelve un legajo nuevo. */
export function aplicarDatosATercero(legajo, datos) {
  const terceros = legajo.terceros.length ? legajo.terceros.map((t) => ({ ...t })) : [{ id: 't1', rol: 'Conductor del otro vehículo' }];
  const t = terceros[0];
  for (const d of datos) {
    if (d.tipo === 'matricula') t.matricula = d.valor;
    if (d.tipo === 'telefono') t.telefono = d.valor;
    if (d.tipo === 'poliza') t.poliza = d.valor;
    if (d.tipo === 'aseguradora') t.aseguradora = d.valor;
    if (d.tipo === 'ci') t.ci = d.valor;
    if (d.tipo === 'email') t.email = d.valor;
  }
  return { ...legajo, terceros };
}

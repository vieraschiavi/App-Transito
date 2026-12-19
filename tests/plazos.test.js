import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAZOS, DIAS_HABILES_RESPUESTA_SOA, plazosDe, plazoMasProximo, sumarDiasHabiles, diasEntre, textoRestan } from '../web/app/core/plazos.js';
import { crearLegajo, actualizarHecho } from '../web/app/core/legajo.js';
import { readFile } from 'node:fs/promises';

const HECHO = new Date('2026-03-10T14:00:00-03:00');
const base = (cambios = {}, vehiculo = { aseguradora: 'BSE', cobertura: 'total' }) => actualizarHecho(
  crearLegajo({ tipo: 'choque', vehiculo, ahora: HECHO }), { fecha: HECHO.toISOString(), lesionados: true, ...cambios }, HECHO,
);
const porId = (lista) => Object.fromEntries(lista.map((p) => [p.id, p]));

test('los plazos son los de la ley: 5 y 15 días, 2 años de SOA, 4 años civil, 30 días hábiles de respuesta', () => {
  assert.equal(PLAZOS.aviso_aseguradora.dias, 5);
  assert.equal(PLAZOS.documentacion_aseguradora.dias, 15);
  assert.equal(PLAZOS.soa.anios, 2);
  assert.equal(PLAZOS.civil.anios, 4);
  assert.equal(DIAS_HABILES_RESPUESTA_SOA, 30);
  for (const p of Object.values(PLAZOS)) assert.match(p.url, /^https:\/\/www\.impo\.com\.uy\//, `${p.nombre}: sin enlace a la norma`);
});

test('cada plazo vence en la fecha que corresponde contando desde el hecho', () => {
  const p = porId(plazosDe(base(), new Date('2026-03-11T12:00:00-03:00')));
  assert.equal(p.aviso_aseguradora.vence.slice(0, 10), '2026-03-15');
  assert.equal(p.documentacion_aseguradora.vence.slice(0, 10), '2026-03-25');
  assert.equal(p.soa.vence.slice(0, 10), '2028-03-10');
  assert.equal(p.civil.vence.slice(0, 10), '2030-03-10');
});

test('el estado de un plazo pasa de vigente a pronto, y de ahí a vencido', () => {
  const l = base();
  assert.equal(porId(plazosDe(l, new Date('2026-03-11T12:00:00-03:00'))).soa.estado, 'vigente');
  assert.equal(porId(plazosDe(l, new Date('2028-01-10T12:00:00-03:00'))).soa.estado, 'pronto');
  const vencido = porId(plazosDe(l, new Date('2028-04-01T12:00:00-03:00'))).soa;
  assert.equal(vencido.estado, 'vencido');
  assert.ok(vencido.restan < 0);
});

test('sin lesionados no hay plazo de SOA; si todavía no se sabe, se muestra', () => {
  assert.ok(!plazosDe(base({ lesionados: false })).some((p) => p.id === 'soa'));
  assert.ok(plazosDe(base({ lesionados: null })).some((p) => p.id === 'soa'));
});

test('sin seguro propio no se piden avisos a una aseguradora que no existe', () => {
  for (const v of [null, { aseguradora: '', cobertura: 'nose' }, { aseguradora: 'BSE', cobertura: 'ninguno' }]) {
    const ids = plazosDe(base({}, v)).map((p) => p.id);
    assert.ok(!ids.includes('aviso_aseguradora') && ids.includes('civil'), JSON.stringify(v));
  }
});

test('avisar a la aseguradora cumple ese plazo y deja de ser el más urgente', () => {
  const hoy = new Date('2026-03-12T12:00:00-03:00');
  assert.equal(plazoMasProximo(base(), hoy).id, 'aviso_aseguradora');
  const avisado = base({ avisoAseguradora: { hecho: true, fecha: hoy.toISOString(), numero: '' } });
  assert.equal(porId(plazosDe(avisado, hoy)).aviso_aseguradora.estado, 'cumplido');
  assert.equal(plazoMasProximo(avisado, hoy).id, 'documentacion_aseguradora');
});

test('la respuesta al reclamo por SOA se cuenta en días hábiles desde que se presentó', () => {
  // 30 días hábiles desde el lunes 4/1/2027 son seis semanas: lunes 15/2/2027.
  assert.equal(sumarDiasHabiles('2027-01-04T12:00:00-03:00', 30).toISOString().slice(0, 10), '2027-02-15');
  // Desde un viernes, un día hábil es el lunes.
  assert.equal(sumarDiasHabiles('2027-01-08T12:00:00-03:00', 1).toISOString().slice(0, 10), '2027-01-11');
  const l = { ...base(), reclamo: { fecha: '2027-01-04T12:00:00-03:00', respondido: false } };
  const r = porId(plazosDe(l, new Date('2027-01-05T12:00:00-03:00'))).respuesta_soa;
  assert.equal(r.vence.slice(0, 10), '2027-02-15');
  assert.match(r.norma, /18\.412/);
  assert.equal(porId(plazosDe({ ...l, reclamo: { ...l.reclamo, respondido: true } })).respuesta_soa.estado, 'cumplido');
});

test('el texto de lo que resta se lee natural', () => {
  assert.equal(diasEntre('2026-03-10T10:00:00-03:00', '2026-03-12T09:00:00-03:00'), 2);
  assert.match(textoRestan(0), /hoy/i);
  assert.match(textoRestan(1), /1 día|mañana/i);
  assert.match(textoRestan(3), /3 días/);
  assert.match(textoRestan(-4), /hace 4 días|venci/i);
  assert.match(textoRestan(800), /años/);
});

test('la landing muestra los mismos plazos que calcula el motor', async () => {
  const pagina = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
  for (const texto of ['5 días', '30 días hábiles', '2 años', '4 años']) assert.ok(pagina.includes(`<p class="cifra">${texto}</p>`), `la landing no muestra «${texto}»`);
  for (const p of [PLAZOS.aviso_aseguradora, PLAZOS.soa, PLAZOS.civil]) assert.ok(pagina.includes(p.url) && pagina.includes(p.norma), `la landing no cita ${p.norma}`);
  assert.ok(pagina.includes('Confirmá el encuadre exacto de tu caso con un profesional'));
});

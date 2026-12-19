import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responder, porId, ATAJOS, TIPO_A_KB } from '../web/app/core/motor.js';
import { KB, KB_POR_ID, FRASES } from '../web/app/core/kb.js';
import { TIPOS } from '../web/app/core/tipos.js';

// Cada pregunta, escrita como la diría alguien en la calle, tiene que caer en su respuesta.
const ESPERADO = [
  ['¿Cuánto tiempo tengo para reclamar?', 'plazos'],
  ['el otro se fugó', 'sin_seguro_fuga'],
  ['el otro no tiene seguro', 'sin_seguro_fuga'],
  ['me chocaron el auto estacionado', 'estacionado'],
  ['¿qué fotos tengo que sacar?', 'fotos'],
  ['¿qué es el SOA?', 'soa_que_es'],
  ['¿qué cubre el seguro obligatorio?', 'soa_que_es'],
  ['me ofrecen plata para arreglar', 'oferta'],
  ['¿cuándo tengo que avisar al seguro?', 'aviso_seguro'],
  ['¿cuánto demora la aseguradora en contestar?', 'respuesta_aseguradora'],
  ['choqué con una vaca en la ruta', 'animal'],
  ['iba de pasajero en un ómnibus', 'pasajero'],
  ['¿para qué sirve el escribano?', 'escribano_acta'],
  ['¿me conviene firmar algo en la calle?', 'no_firmar'],
  ['atropellé a un peatón', 'peaton_ciclista'],
  ['¿cuánto cobra el abogado?', 'honorarios'],
  ['teléfono del BSE', 'directorio'],
  ['di positivo en la espirometría', 'alcohol'],
  ['¿qué hago si choqué?', 'primeros_pasos'],
  ['me chocaron de atrás', 'primeros_pasos'],
  ['choque en cadena de tres autos', 'cadena'],
  ['necesito una grúa', 'auxilio_ruta'],
  ['necesito una grúa, estoy en la ruta', 'auxilio_ruta'],
  ['se me cruzó un caballo en la ruta', 'animal'],
  ['me quedé tirado en la ruta', 'auxilio_ruta'],
  ['cómo pongo las balizas en ruta', 'balizas'],
];

for (const [pregunta, id] of ESPERADO) {
  test(`«${pregunta}» se responde con ${id}`, () => {
    const r = responder(pregunta);
    assert.equal(r.id, id);
    assert.ok(r.confianza >= 3);
    assert.equal(r.audio, `kb_${id}`);
  });
}

test('una urgencia con heridos gana sobre cualquier otra cosa y ofrece el 911', () => {
  for (const frase of ['hay un herido que no respira', 'chocamos y está sangrando mucho', 'mi hijo quedó inconsciente']) {
    const r = responder(frase);
    assert.equal(r.id, 'emergencia_heridos', frase);
    assert.equal(r.urgente, true);
    assert.ok(r.entrada.acciones.includes('llamar_911'));
  }
});

test('lo que no sabe lo dice y deriva al abogado, sin inventar', () => {
  const r = responder('asdf qwer zxcv');
  assert.equal(r.id, 'no_se');
  assert.equal(r.confianza, 0);
  assert.equal(r.derivar, 'abogado');
  assert.equal(r.texto, FRASES.no_se.texto);
});

test('saludo, gracias y mensaje vacío tienen su frase grabada', () => {
  assert.equal(responder('hola').audio, 'frase_saludo');
  assert.equal(responder('muchas gracias').audio, 'frase_gracias');
  assert.equal(responder('   ').audio, 'frase_saludo');
});

test('no distingue tildes ni mayúsculas', () => {
  assert.equal(responder('CUANTO TIEMPO TENGO PARA RECLAMAR').id, responder('¿cuánto tiempo tengo para reclamar?').id);
});

test('el tipo de caso abierto solo desempata, no cambia una respuesta clara', () => {
  assert.equal(responder('¿qué fotos tengo que sacar?', { tipo: 'moto' }).id, 'fotos');
});

test('las sugerencias nunca repiten la respuesta ni apuntan a entradas que no existen', () => {
  for (const e of KB) {
    const r = porId(e.id);
    assert.ok(r.sugerencias.length <= 3);
    for (const s of r.sugerencias) {
      assert.notEqual(s.id, e.id);
      assert.ok(KB_POR_ID[s.id], `${e.id} sugiere ${s.id}, que no existe`);
    }
  }
});

test('los atajos del chat y las entradas por tipo de caso existen en la base', () => {
  for (const a of ATAJOS) assert.ok(KB_POR_ID[a.id], a.id);
  for (const t of TIPOS) {
    assert.ok(TIPO_A_KB[t.id]?.length, `el tipo ${t.id} no tiene entradas asociadas`);
    for (const id of TIPO_A_KB[t.id]) assert.ok(KB_POR_ID[id], `${t.id} → ${id}`);
  }
});

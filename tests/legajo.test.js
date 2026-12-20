import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  crearLegajo, numeroLegajo, anotar, actualizarHecho, cambiarEstado, agregarTercero, quitarTercero, agregarTestigo,
  agregarEvidencia, quitarEvidencia, marcarPaso, agregarMensaje, agregarNotaExperto, registrarDerivacion,
  completitud, resumenTexto, exportable, importar,
} from '../web/app/core/legajo.js';
import { sha256, sellar, selloVigente, manifiestoCanonico } from '../web/app/core/hash.js';

const AHORA = new Date('2026-12-19T15:00:00Z');
const nuevo = (extra = {}) => crearLegajo({ tipo: 'choque', titular: { nombre: 'Ana Prueba', email: 'ana@gmail.com' }, correlativo: 7, ahora: AHORA, ...extra });
const congelar = (o) => { Object.values(o).forEach((v) => v && typeof v === 'object' && congelar(v)); return Object.freeze(o); };

test('un legajo nace en la calle, numerado por año, con su primera línea de bitácora', () => {
  const l = nuevo();
  assert.equal(l.numero, 'MVT-2026-0007');
  assert.equal(numeroLegajo(2027, 123), 'MVT-2027-0123');
  assert.equal(l.estado, 'en_calle');
  assert.equal(l.bitacora.length, 1);
  assert.equal(l.hecho.lesionados, null, 'todavía no se sabe si hay lesionados: no se asume que no');
});

test('ninguna operación modifica el legajo que recibe', () => {
  const l = congelar(nuevo());
  // Con el objeto congelado, cualquier mutación tiraría un error en modo estricto.
  let r = actualizarHecho(l, { relato: 'Venía por la rambla.' }, AHORA);
  r = agregarTercero(congelar(r), { nombre: 'Carlos', matricula: 'SBT 4321' }, AHORA);
  r = agregarTestigo(congelar(r), { nombre: 'Marta' }, AHORA);
  r = agregarEvidencia(congelar(r), { id: 'ev1', categoria: 'panoramica', sha256: 'a'.repeat(64), capturada: AHORA.toISOString() }, AHORA);
  r = marcarPaso(congelar(r), 'heridos', true, AHORA);
  r = agregarMensaje(congelar(r), 'yo', 'hola', {}, AHORA);
  r = agregarNotaExperto(congelar(r), 'Dr. Pacheco', 'Traé el parte.', AHORA);
  r = registrarDerivacion(congelar(r), 'abogado', 'WhatsApp', AHORA);
  r = cambiarEstado(congelar(r), 'abierto', 'sistema', AHORA);
  r = anotar(congelar(r), 'cliente', 'Algo', '', AHORA);
  assert.equal(l.terceros.length, 0);
  assert.equal(l.bitacora.length, 1);
  assert.equal(r.terceros.length, 1);
  assert.ok(r.bitacora.length > 5);
});

test('la bitácora solo crece: quitar algo también queda anotado', () => {
  let l = agregarTercero(nuevo(), { nombre: 'Carlos' }, AHORA);
  const antes = l.bitacora.length;
  l = quitarTercero(l, l.terceros[0].id, AHORA);
  assert.equal(l.terceros.length, 0);
  assert.equal(l.bitacora.length, antes + 1);
  l = agregarEvidencia(l, { id: 'ev1', categoria: 'panoramica', sha256: 'b'.repeat(64) }, AHORA);
  const conFoto = l.bitacora.length;
  l = quitarEvidencia(l, 'ev1', AHORA);
  assert.equal(l.evidencias.length, 0);
  assert.equal(l.bitacora.length, conFoto + 1);
});

test('no acepta un estado que no existe, y repetir el estado no ensucia la bitácora', () => {
  const l = nuevo();
  assert.throws(() => cambiarEstado(l, 'inventado'));
  assert.equal(cambiarEstado(l, 'en_calle'), l);
});

test('la completitud sube a medida que se cargan los datos clave', () => {
  let l = nuevo({ vehiculo: { marca: 'VW', modelo: 'Gol', matricula: 'SBX 1234', aseguradora: 'BSE', cobertura: 'total' } });
  const inicial = completitud(l);
  assert.ok(inicial.porcentaje < 40);
  assert.equal(inicial.hechos + inicial.faltan.length, inicial.total);
  l = actualizarHecho(l, { lugar: { texto: 'Av. Italia y Comercio' }, relato: 'Circulaba con luz verde y me embistieron de costado en el cruce.', lesionados: false }, AHORA);
  l = agregarTercero(l, { nombre: 'Carlos', matricula: 'SBT 4321', aseguradora: 'SURA' }, AHORA);
  for (let i = 0; i < 4; i += 1) l = agregarEvidencia(l, { id: `ev${i}`, categoria: 'panoramica', sha256: String(i).repeat(64) }, AHORA);
  const final = completitud(l);
  assert.ok(final.porcentaje > inicial.porcentaje + 40, `pasó de ${inicial.porcentaje}% a ${final.porcentaje}%`);
});

test('el resumen para el profesional lleva lo esencial y nada inventado', () => {
  let l = nuevo();
  l = actualizarHecho(l, { lugar: { texto: 'Bv. Artigas y Av. Italia' }, relato: 'Me cerraron el paso.', lesionados: true, lesionadosDetalle: 'golpe en la rodilla' }, AHORA);
  l = agregarTercero(l, { nombre: 'Carlos Ejemplo', matricula: 'SBT 4321', aseguradora: 'SURA', poliza: 'S-1' }, AHORA);
  const abogado = resumenTexto(l, { para: 'abogado' });
  for (const dato of ['MVT-2026-0007', 'Ana Prueba', 'Bv. Artigas y Av. Italia', 'SBT 4321', 'SURA', 'rodilla']) assert.ok(abogado.includes(dato), `falta ${dato}`);
  assert.notEqual(resumenTexto(l, { para: 'escribano' }), abogado, 'al escribano se le pide otra cosa');
  assert.ok(!/undefined|null|NaN/.test(abogado), 'el resumen muestra un valor vacío como texto');
});

test('exportar e importar conserva el legajo y rechaza lo que no es un legajo', () => {
  const l = agregarTercero(nuevo(), { nombre: 'Carlos' }, AHORA);
  const vuelta = importar(JSON.parse(JSON.stringify(exportable(l))));
  assert.equal(vuelta.importado, true);
  assert.deepEqual({ ...vuelta, importado: undefined }, { ...l, importado: undefined });
  assert.throws(() => importar({ cualquier: 'cosa' }), /no es un legajo/);
  assert.throws(() => importar({ formato: 'mv-transito/legajo', legajo: { id: 'x', numero: 'y', tipo: 'ovni', estado: 'abierto' } }), /tipo o un estado/);
});

test('importar no confía en un archivo ajeno: estructura completa, categorías conocidas y enlaces solo https', () => {
  const base = JSON.parse(JSON.stringify(exportable(nuevo())));
  const con = (cambio) => { const o = JSON.parse(JSON.stringify(base)); cambio(o.legajo); return o; };
  assert.throws(() => importar(con((l) => { l.evidencias = 'no soy una lista'; })), /incompleto o dañado/);
  assert.throws(() => importar(con((l) => { delete l.bitacora; })), /incompleto o dañado/);
  assert.throws(() => importar(con((l) => { l.hecho = null; })), /incompleto o dañado/);
  assert.throws(() => importar(con((l) => { l.evidencias = [{ id: 'ev1', categoria: 'inventada' }]; })), /evidencia/);
  const ev = (fuente) => ({ id: 'ev1', categoria: 'panoramica', nombre: 'a.jpg', credito: 'Alguien · CC0', fuente });
  assert.equal(importar(con((l) => { l.evidencias = [ev('javascript:alert(1)')]; })).evidencias[0].fuente, undefined);
  assert.equal(importar(con((l) => { l.evidencias = [ev('http://sitio.example/x')]; })).evidencias[0].fuente, undefined);
  assert.equal(importar(con((l) => { l.evidencias = [ev('https://commons.wikimedia.org/wiki/File:X.jpg')]; })).evidencias[0].fuente, 'https://commons.wikimedia.org/wiki/File:X.jpg');
  assert.equal(importar(con((l) => { l.demo = true; })).demo, false, 'un legajo importado nunca es «de la demo»: no se borra al salir de ella');
});

test('el sello cambia si cambia cualquier evidencia y no depende del orden de carga', async () => {
  const a = { id: 'e1', categoria: 'panoramica', sha256: await sha256('foto uno'), capturada: '2026-12-19T15:01:00Z', nombre: 'a.jpg' };
  const b = { id: 'e2', categoria: 'danos_propios', sha256: await sha256('foto dos'), capturada: '2026-12-19T15:02:00Z', nombre: 'b.jpg' };
  const l1 = await sellar({ ...nuevo(), evidencias: [a, b] }, AHORA);
  const l2 = await sellar({ ...nuevo(), evidencias: [b, a] }, AHORA);
  assert.equal(l1.sello.hash, l2.sello.hash);
  assert.equal(l1.sello.archivos, 2);
  assert.match(l1.sello.hash, /^[0-9a-f]{64}$/);
  assert.equal(await selloVigente(l1), true);
  const tocado = { ...l1, evidencias: [a, { ...b, sha256: await sha256('foto dos, retocada') }] };
  assert.equal(await selloVigente(tocado), false, 'una foto cambiada tiene que romper el sello');
  assert.equal(await selloVigente({ ...l1, evidencias: [a] }), false, 'una foto quitada también');
  assert.equal(await selloVigente(nuevo()), false, 'sin sello no hay nada vigente');
  assert.ok(manifiestoCanonico(l1).startsWith('legajo MVT-2026-0007'));
});

test('sha256 da la huella conocida, para texto y para bytes', async () => {
  const esperado = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
  assert.equal(await sha256('abc'), esperado);
  assert.equal(await sha256(new Blob(['abc'])), esperado);
  assert.equal(await sha256(new TextEncoder().encode('abc')), esperado);
});

test('el resumen de un legajo de la demo avisa que no es un caso real', () => {
  const real = crearLegajo({ tipo: 'choque', ahora: new Date('2026-12-19T15:00:00Z') });
  assert.doesNotMatch(resumenTexto(real), /DEMOSTRACIÓN/, 'un caso real no lleva el aviso');
  const demo = crearLegajo({ tipo: 'choque', ahora: new Date('2026-12-19T15:00:00Z'), demo: true });
  for (const para of ['abogado', 'escribano']) {
    const lineas = resumenTexto(demo, { para }).split('\n');
    assert.match(lineas[1], /DEMOSTRACIÓN.*No es un caso real/, 'el aviso va arriba de todo, antes de los datos');
  }
});

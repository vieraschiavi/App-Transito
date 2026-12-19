import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  seguroDe, vencimientos, mensajeUbicacion, tarjetaIntercambio, avisoAseguradora, CERCA, enlaceCerca, preparacion, DIAS_AVISO_VENCIMIENTO,
} from '../web/app/core/asistencia.js';
import { armarICS, eventoDeDia, diaDe } from '../web/app/core/calendario.js';
import { ASEGURADORAS } from '../web/app/core/directorio.js';
import { crearLegajo, agregarTercero, actualizarHecho } from '../web/app/core/legajo.js';
import { plazosDe } from '../web/app/core/plazos.js';

const AHORA = new Date(2026, 11, 19, 15, 0, 0);
const auto = (extra = {}) => ({ id: 'v1', marca: 'Chevrolet', modelo: 'Onix', anio: 2021, matricula: 'SBX 4455', aseguradora: 'BSE', poliza: 'BSE-778899', cobertura: 'total', vencimiento: '', ...extra });

test('mi seguro: con una aseguradora del directorio quedan sus teléfonos a un toque', () => {
  const s = seguroDe(auto());
  assert.equal(s.estado, 'directorio');
  assert.equal(s.nombre, 'BSE');
  assert.equal(s.acciones[0].id, 'siniestros', 'lo primero es el teléfono de siniestros');
  assert.equal(s.acciones[0].url, 'tel:1994');
  assert.ok(s.acciones.every((a) => a.url && a.rotulo), 'ninguna acción sin destino');
  assert.ok(!s.acciones.some((a) => a.id === 'auxilio'), 'en BSE auxilio y siniestros son el mismo número: no se repite');
  assert.ok(s.acciones[0].rotulo.toLowerCase().includes('auxilio'));
  assert.ok(s.acciones.find((a) => a.id === 'whatsapp').url.startsWith('https://wa.me/598'));
});

test('mi seguro: cada aseguradora del directorio da acciones válidas o dice que mires la póliza', () => {
  for (const a of ASEGURADORAS) {
    const s = seguroDe(auto({ aseguradora: a.nombre_corto }));
    assert.equal(s.estado, 'directorio', a.nombre_corto);
    for (const x of s.acciones) assert.match(x.url, /^(tel:[\d*+#]+|https:\/\/)/, `${a.nombre_corto}: ${x.id} → ${x.url}`);
    if (!a.siniestros) assert.ok(s.nota, `${a.nombre_corto}: sin teléfono de siniestros tiene que explicar qué hacer`);
    assert.equal(new Set(s.acciones.map((x) => x.id)).size, s.acciones.length, `${a.nombre_corto}: acción repetida`);
  }
});

test('mi seguro: los teléfonos que la persona cargó de su póliza mandan sobre el directorio', () => {
  const s = seguroDe(auto({ telSiniestros: '0800 1234', telAuxilio: '2900 5555' }));
  assert.equal(s.acciones.find((a) => a.id === 'siniestros').url, 'tel:08001234');
  assert.equal(s.acciones.find((a) => a.id === 'auxilio').url, 'tel:29005555');
  const otra = seguroDe(auto({ aseguradora: 'Mutual del Litoral', telSiniestros: '4722 1000' }));
  assert.equal(otra.estado, 'propio');
  assert.deepEqual(otra.acciones.map((a) => a.id), ['siniestros']);
});

test('mi seguro: sin vehículo, sin seguro, sin cargar y en la demo no inventa un teléfono', () => {
  assert.equal(seguroDe(null).estado, 'sin_vehiculo');
  assert.equal(seguroDe(auto({ cobertura: 'ninguno', aseguradora: '' })).estado, 'sin_seguro');
  assert.equal(seguroDe(auto({ aseguradora: '' })).estado, 'sin_cargar');
  const desconocida = seguroDe(auto({ aseguradora: 'Mutual del Litoral' }));
  assert.equal(desconocida.estado, 'sin_telefonos');
  assert.deepEqual(desconocida.acciones, []);
  assert.ok(desconocida.nota);
  for (const s of [seguroDe(null), seguroDe(auto({ aseguradora: '' })), desconocida]) assert.deepEqual(s.acciones, []);
  const demo = seguroDe(auto({ aseguradora: 'Seguros del Plata (demo)' }), { demo: true });
  assert.equal(demo.estado, 'demo');
  assert.ok(demo.acciones.length >= 2 && demo.acciones.every((a) => a.simulada && !a.url), 'en la demo los botones se muestran pero no llaman a nadie');
});

test('vencimientos: seguro y libreta, con aviso 30 días antes y ordenados por urgencia', () => {
  const v = vencimientos({
    vehiculos: [auto({ vencimiento: '2026-12-29' }), auto({ id: 'v2', matricula: 'SCD 1', vencimiento: '2027-08-01' }), auto({ id: 'v3', matricula: 'SCD 2', vencimiento: '2026-12-01' }), auto({ id: 'v4', vencimiento: '' })],
    usuario: { libretaVence: '2026-12-19' },
  }, AHORA);
  assert.deepEqual(v.map((x) => [x.id, x.restan, x.estado]), [
    ['seguro:v3', -18, 'vencido'], ['libreta', 0, 'pronto'], ['seguro:v1', 10, 'pronto'], ['seguro:v2', 225, 'ok'],
  ]);
  assert.equal(DIAS_AVISO_VENCIMIENTO, 30);
  assert.ok(v[0].detalle.includes('SCD 2') && v[0].titulo.includes('Onix'));
  assert.deepEqual(vencimientos({ vehiculos: [], usuario: null }, AHORA), []);
  assert.deepEqual(vencimientos({ vehiculos: [auto({ vencimiento: 'mañana' })], usuario: { libretaVence: '2026-13-45' } }, AHORA), [], 'una fecha mal escrita no rompe ni aparece');
  assert.equal(vencimientos({ vehiculos: [auto({ cobertura: 'ninguno', vencimiento: '2026-12-29' })] }, AHORA).length, 0, 'sin seguro no hay vencimiento de seguro');
});

test('aviso al contacto de confianza: dice quién es y dónde está, sin diagnósticos', () => {
  const m = mensajeUbicacion({ nombre: 'Ana Prueba', lat: -34.9011, lng: -56.1645, lugar: 'Bv. Artigas y Av. Italia' });
  assert.ok(m.includes('Ana Prueba') && m.includes('https://maps.google.com/?q=-34.9011,-56.1645') && m.includes('Bv. Artigas y Av. Italia'));
  const sinGps = mensajeUbicacion({ nombre: 'Ana Prueba' });
  assert.ok(!/maps|undefined|null/.test(sinGps), 'sin ubicación no arma un enlace roto');
  assert.ok(!/herid|grave|bien/i.test(m), 'el mensaje no afirma nada sobre el estado de nadie');
});

test('tarjeta para el otro conductor: solo los datos que corresponde dar', () => {
  const t = tarjetaIntercambio({ usuario: { nombre: 'Ana Prueba', telefono: '099 111 222', email: 'ana@gmail.com', ci: '1.234.567-8' }, vehiculo: auto() });
  const rotulos = t.filas.map(([r]) => r);
  assert.deepEqual(rotulos, ['Conductor', 'Celular', 'Vehículo', 'Matrícula', 'Aseguradora', 'Póliza']);
  assert.ok(!t.texto.includes('ana@gmail.com') && !t.texto.includes('1.234.567-8'), 'ni el mail ni la cédula van en la tarjeta');
  assert.ok(t.texto.includes('SBX 4455') && t.texto.includes('BSE-778899'));
  const minima = tarjetaIntercambio({ usuario: { nombre: 'Ana Prueba' }, vehiculo: null });
  assert.deepEqual(minima.filas, [['Conductor', 'Ana Prueba']]);
  assert.ok(!/undefined|null/.test(minima.texto));
  assert.equal(tarjetaIntercambio({ usuario: { nombre: 'Ana' }, vehiculo: auto({ cobertura: 'ninguno', aseguradora: '', poliza: '' }) }).filas.find(([r]) => r === 'Aseguradora'), undefined);
});

test('aviso a la aseguradora: los hechos del legajo, sin admitir culpa ni opinar', () => {
  let l = crearLegajo({ tipo: 'choque', titular: { nombre: 'Ana Prueba', telefono: '099 111 222' }, vehiculo: auto(), ahora: AHORA });
  l = actualizarHecho(l, { lugar: { texto: 'Bv. Artigas y Av. Italia, Montevideo', lat: null, lng: null, precision: null }, relato: 'Un auto giró sin señalizar y me cerró el paso.', lesionados: false }, AHORA);
  l = agregarTercero(l, { nombre: 'Carlos Ejemplo', matricula: 'SBT 4321', aseguradora: 'SURA', poliza: 'S-1' }, AHORA);
  const t = avisoAseguradora(l);
  for (const dato of ['BSE-778899', 'SBX 4455', 'Ana Prueba', 'Bv. Artigas y Av. Italia', 'SBT 4321', 'SURA', l.numero, 'Sin lesionados']) assert.ok(t.includes(dato), `falta ${dato}`);
  assert.ok(!/culpa|responsab|perd[oó]n|lo siento/i.test(t), 'el aviso cuenta hechos: no reconoce responsabilidad');
  assert.ok(!/undefined|null|NaN/.test(t));
  const vacio = avisoAseguradora(crearLegajo({ tipo: 'estacionado', ahora: AHORA }));
  assert.ok(!/undefined|null|NaN/.test(vacio) && vacio.includes('estacionado'));
});

test('cerca tuyo: búsquedas de mapa que no dependen de un dato propio', () => {
  assert.ok(CERCA.length >= 4);
  for (const c of CERCA) {
    const u = new URL(enlaceCerca(c.id));
    assert.equal(u.origin + u.pathname, 'https://www.google.com/maps/search/');
    assert.equal(u.searchParams.get('api'), '1');
    assert.ok(u.searchParams.get('query').length > 3);
  }
  assert.equal(enlaceCerca('no-existe'), '');
});

test('preparación: qué falta cargar antes de necesitarla', () => {
  const nada = preparacion({ usuario: { nombre: 'Ana' }, vehiculos: [] });
  assert.equal(nada.hechos, 0);
  assert.equal(nada.pasos.length, 4);
  assert.ok(nada.pasos.every((p) => p.ruta.startsWith('#/')));
  const todo = preparacion({ usuario: { nombre: 'Ana', telefono: '099 111 222', contacto: { nombre: 'Luis', whatsapp: '098 222 333' } }, vehiculos: [auto()] });
  assert.equal(todo.hechos, 4);
  assert.equal(todo.completa, true);
  const sinPoliza = preparacion({ usuario: { nombre: 'Ana' }, vehiculos: [auto({ poliza: '' })] });
  assert.deepEqual(sinPoliza.pasos.map((p) => p.hecho), [true, false, false, false]);
  assert.equal(preparacion({ usuario: {}, vehiculos: [auto({ cobertura: 'ninguno', aseguradora: '', poliza: '' })] }).pasos[1].hecho, true, 'quien declaró que no tiene seguro no queda con un pendiente eterno');
});

test('calendario: un .ics válido, de día completo, con recordatorios y texto escapado', () => {
  const ics = armarICS([eventoDeDia({ uid: 'plazo-1', titulo: 'Vence: denuncia a tu aseguradora; legajo MVT-2026-0001', dia: '2026-12-24', descripcion: 'Línea 1\nLínea 2, con coma', avisarDiasAntes: [3, 1] })], { ahora: new Date(Date.UTC(2026, 11, 19, 18, 0, 0)) });
  const lineas = ics.split('\r\n');
  assert.equal(lineas[0], 'BEGIN:VCALENDAR');
  assert.equal(lineas.at(-2), 'END:VCALENDAR');
  assert.equal(lineas.at(-1), '', 'termina con salto de línea');
  assert.ok(lineas.includes('DTSTART;VALUE=DATE:20261224') && lineas.includes('DTEND;VALUE=DATE:20261225'), 'día completo: termina al día siguiente');
  assert.ok(lineas.includes('DTSTAMP:20261219T180000Z'));
  assert.ok(ics.includes('SUMMARY:Vence: denuncia a tu aseguradora\\; legajo MVT-2026-0001'));
  assert.ok(ics.includes('DESCRIPTION:Línea 1\\nLínea 2\\, con coma'));
  assert.equal(lineas.filter((l) => l === 'BEGIN:VALARM').length, 2);
  assert.ok(lineas.includes('TRIGGER:-P3D') && lineas.includes('TRIGGER:-P1D'));
  assert.ok(lineas.every((l) => Buffer.byteLength(l, 'utf8') <= 75), 'ninguna línea pasa de 75 bytes');
  assert.ok(!ics.replace(/\r\n/g, '').includes('\n'), 'solo saltos CRLF');
  const largo = armarICS([eventoDeDia({ uid: 'x', titulo: 'ñ'.repeat(120), dia: '2027-01-31' })]);
  assert.ok(largo.split('\r\n').every((l) => Buffer.byteLength(l, 'utf8') <= 75));
  assert.ok(largo.includes('DTEND;VALUE=DATE:20270201'), 'fin de mes');
  assert.equal(largo.replace(/\r\n /g, '').match(/SUMMARY:(ñ+)/)[1].length, 120, 'al plegar no se parte una letra con tilde');
  assert.throws(() => eventoDeDia({ uid: 'x', titulo: 'Sin fecha', dia: '31/01/2027' }), /fecha/i);
});

test('calendario: el día de un plazo es el de Uruguay, no el del reloj del servidor', () => {
  assert.equal(diaDe('2026-12-25T01:30:00.000Z'), '2026-12-24', 'la 1:30 UTC todavía es el 24 en Montevideo');
  assert.equal(diaDe('2026-12-24T15:00:00.000Z'), '2026-12-24');
  const l = crearLegajo({ tipo: 'choque', vehiculo: auto(), ahora: AHORA });
  for (const p of plazosDe(l, AHORA)) assert.match(diaDe(p.vence), /^\d{4}-\d{2}-\d{2}$/);
});

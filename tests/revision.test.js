// Regresiones de la revisión independiente del código (versión 0.2.0). Cada caso es un defecto
// que existió: si vuelve, este archivo lo dice con el escenario que lo mostró.

import test from 'node:test';
import assert from 'node:assert/strict';
import { baseParaCuenta, huellaCorta, SUFIJO_DEMO } from '../web/app/core/cuentas.js';
import { buscarAseguradora, ASEGURADORAS } from '../web/app/core/directorio.js';
import { seguroDe } from '../web/app/core/asistencia.js';
import { responder, urgenciaDe } from '../web/app/core/motor.js';
import { normalizar } from '../web/app/core/texto.js';
import { extraerDatos, aplicarDatosATercero } from '../web/app/core/extraer.js';
import { plazosDe, plazoMasProximo, diasEntre } from '../web/app/core/plazos.js';
import { combinarConfig, contactoListo, erroresDeContacto } from '../web/app/core/config.js';
import {
  crearLegajo, completitud, cambiarVehiculo, marcarDocumentacion, marcarRespuestaReclamo, agregarTercero, quitarTercero,
  registrarDerivacion, exportable, importar, conIdNuevo, nombreSeguro, agregarEvidencia,
} from '../web/app/core/legajo.js';

const AUTO = { id: 'v1', marca: 'Fiat', modelo: 'Cronos', anio: 2021, matricula: 'SBX 4821', aseguradora: 'BSE', poliza: '123', cobertura: 'total' };

test('cada cuenta tiene su base: la demo nunca comparte la de una persona, ni una persona la de otra', () => {
  const demo = baseParaCuenta({}, { demo: true, email: 'demo@demo' });
  assert.equal(demo.sufijo, SUFIJO_DEMO);
  assert.deepEqual(demo.cuentas, {}, 'la demo no se anota como cuenta');

  const ana = baseParaCuenta({}, { email: 'Ana@Gmail.com' });
  assert.equal(ana.sufijo, '', 'la primera cuenta del equipo conserva la base original');
  const anaOtraVez = baseParaCuenta(ana.cuentas, { email: ' ana@gmail.com ' });
  assert.equal(anaOtraVez.sufijo, '', 'la misma persona vuelve a su base, sin importar mayúsculas');
  assert.equal(anaOtraVez.cuentas, ana.cuentas, 'y el registro no cambia');

  const beto = baseParaCuenta(ana.cuentas, { email: 'beto@gmail.com' });
  assert.match(beto.sufijo, /^c[0-9a-f]{16}$/);
  assert.notEqual(beto.sufijo, ana.sufijo);
  assert.equal(baseParaCuenta(beto.cuentas, { email: 'beto@gmail.com' }).sufijo, beto.sufijo);
  assert.ok(!JSON.stringify(beto.cuentas).includes('gmail'), 'el registro no guarda mails');
  assert.equal(huellaCorta('a'), huellaCorta('a'));
  assert.notEqual(huellaCorta('ana@gmail.com'), huellaCorta('ana@gmail.con'));
  assert.equal(baseParaCuenta(null, { email: 'x@y.uy' }).sufijo, '', 'un registro dañado no rompe la entrada');
});

test('un nombre genérico de aseguradora no trae los teléfonos de una que no es', () => {
  for (const generico of ['Seguros', 'Banco', 'Uruguay', 'Compañía de Seguros', 'X', 'a', 'seguro', 'otra']) {
    assert.equal(buscarAseguradora(generico), null, `"${generico}" no es ninguna aseguradora`);
    const s = seguroDe({ ...AUTO, aseguradora: generico });
    assert.ok(!s.acciones.some((a) => /^tel:|wa\.me/.test(a.url ?? '')), `"${generico}" no puede mostrar un teléfono`);
  }
  for (const a of ASEGURADORAS) {
    assert.equal(buscarAseguradora(a.nombre)?.id, a.id);
    assert.equal(buscarAseguradora(a.nombre_corto)?.id, a.id);
    for (const alias of a.alias) assert.equal(buscarAseguradora(alias)?.id, a.id, alias);
  }
  assert.equal(buscarAseguradora('seguro del BSE')?.id, 'bse', 'el nombre dentro de una frase sí vale');
  assert.equal(buscarAseguradora('Banco de Seguros del Estado')?.id, 'bse');
});

test('Vera no manda al 911 cuando no hay nadie en riesgo', () => {
  const noUrgentes = [
    'no hay heridos, ¿qué hago ahora?',
    'nadie salió herido pero el otro se fue',
    'mi papá falleció en un choque hace un año, ¿puedo reclamar?',
    'choqué sin lesionados, ¿tengo que llamar a la policía?',
    'tampoco hubo ningún herido',
  ];
  for (const p of noUrgentes) {
    const r = responder(p);
    assert.notEqual(r.id, 'emergencia_heridos', p);
    assert.equal(r.urgente, false, p);
  }
  const info = responder('¿El SOA cubre a los lesionados?');
  assert.notEqual(info.id, 'emergencia_heridos');
  assert.equal(info.aviso911, true, 'pregunta informativa que nombra heridos: se contesta y se recuerda el 911');

  for (const p of ['hay un herido', 'mi hijo está sangrando', 'no respira', 'no hay fuego pero mi mujer está inconsciente', 'el otro conductor no se mueve']) {
    const r = responder(p);
    assert.equal(r.id, 'emergencia_heridos', p);
    assert.equal(r.urgente, true, p);
  }
  assert.equal(urgenciaDe(normalizar('no hay heridos graves, pero mi hijo sangra')), 'si', 'la negación vale solo para lo que niega');
});

test('un modelo con su año no es una matrícula, y una matrícula nueva no pisa la de otro vehículo', () => {
  const hoy = new Date('2026-12-19T12:00:00-03:00');
  for (const frase of ['choqué con un Gol 2015 gris', 'era un Fiat Uno 2010', 'un Fit 2014 blanco', 'un BMW 2020']) {
    assert.deepEqual(extraerDatos(frase, [], hoy).filter((d) => d.tipo === 'matricula'), [], frase);
  }
  assert.equal(extraerDatos('la matrícula es GOL 2015', [], hoy).find((d) => d.tipo === 'matricula')?.valor, 'GOL 2015', 'si dice que es la matrícula, lo es');
  assert.equal(extraerDatos('el otro es SBX 2015', [], hoy).find((d) => d.tipo === 'matricula')?.valor, 'SBX 2015', 'una matrícula real puede terminar en un año');

  let l = crearLegajo({ tipo: 'cadena' });
  l = aplicarDatosATercero(l, [{ tipo: 'matricula', valor: 'AAA 1111' }]);
  l = aplicarDatosATercero(l, [{ tipo: 'matricula', valor: 'BBB 2222' }, { tipo: 'aseguradora', valor: 'SURA' }]);
  assert.deepEqual(l.terceros.map((t) => t.matricula), ['AAA 1111', 'BBB 2222'], 'el segundo vehículo es otro tercero');
  assert.notEqual(l.terceros[0].id, l.terceros[1].id);
  l = aplicarDatosATercero(l, [{ tipo: 'matricula', valor: 'aaa-1111' }, { tipo: 'telefono', valor: '099 111 222' }]);
  assert.equal(l.terceros.length, 2);
  assert.equal(l.terceros[0].telefono, '099 111 222', 'la misma matrícula completa a su tercero');
  l = aplicarDatosATercero(l, [{ tipo: 'poliza', valor: 'P-9' }]);
  assert.equal(l.terceros[1].poliza, 'P-9', 'sin matrícula, el dato va al último tercero cargado');

  let conNombre = agregarTercero(crearLegajo({ tipo: 'choque' }), { nombre: 'Luis' });
  conNombre = aplicarDatosATercero(conNombre, [{ tipo: 'matricula', valor: 'CCC 3333' }]);
  assert.equal(conNombre.terceros.length, 1, 'un tercero que todavía no tiene matrícula la recibe');
});

test('plazos: el aviso vencido se sigue mostrando, la documentación se puede cumplir y el 29 de febrero no se corre', () => {
  const hecho = '2026-03-02T15:00:00-03:00';
  const base = { ...crearLegajo({ tipo: 'choque', vehiculo: AUTO, ahora: new Date(hecho) }) };
  const dia = (n) => new Date(new Date(hecho).getTime() + n * 86400000);

  const alDia6 = plazoMasProximo(base, dia(6));
  assert.equal(alDia6.id, 'aviso_aseguradora', 'a los 6 días sin avisar, lo que apura es el aviso vencido');
  assert.equal(alDia6.estado, 'vencido');
  assert.notEqual(plazoMasProximo(base, dia(60))?.id, 'aviso_aseguradora', 'pasado un mes largo, deja de encabezar');

  const avisado = { ...base, hecho: { ...base.hecho, avisoAseguradora: { hecho: true, fecha: hecho, numero: '1' } } };
  assert.equal(plazosDe(avisado, dia(20)).find((p) => p.id === 'documentacion_aseguradora').estado, 'vencido');
  const entregada = marcarDocumentacion(avisado, true, 'cliente', dia(10));
  assert.equal(plazosDe(entregada, dia(20)).find((p) => p.id === 'documentacion_aseguradora').estado, 'cumplido');
  assert.equal(entregada.bitacora.at(-1).accion, 'Documentación entregada a la aseguradora');
  assert.equal(plazosDe(marcarDocumentacion(entregada, false), dia(20)).find((p) => p.id === 'documentacion_aseguradora').estado, 'vencido');

  const conReclamo = { ...base, estado: 'reclamo', reclamo: { fecha: dia(30).toISOString(), respondido: false } };
  const sinLesionados = { ...conReclamo, hecho: { ...conReclamo.hecho, lesionados: false } };
  assert.equal(plazosDe(sinLesionados, dia(31)).some((p) => p.id === 'respuesta_soa'), false, 'sin lesionados no hay respuesta de SOA que esperar');
  const conLesionados = { ...conReclamo, hecho: { ...conReclamo.hecho, lesionados: true } };
  assert.equal(plazosDe(conLesionados, dia(31)).find((p) => p.id === 'respuesta_soa').estado, 'vigente');
  const respondido = marcarRespuestaReclamo(conLesionados, true);
  assert.equal(plazosDe(respondido, dia(31)).find((p) => p.id === 'respuesta_soa').estado, 'cumplido');
  assert.equal(marcarRespuestaReclamo(base, true), base, 'sin reclamo presentado no hay nada que marcar');

  const bisiesto = crearLegajo({ tipo: 'moto', ahora: new Date('2024-02-29T12:00:00-03:00') });
  const soa = plazosDe(bisiesto, new Date('2024-03-01T12:00:00-03:00')).find((p) => p.id === 'soa');
  assert.equal(soa.vence.slice(0, 10), '2026-02-28', '29/02/2024 + 2 años vence el 28/02/2026');

  // Las 23:30 de Montevideo ya son el día siguiente en UTC: los días se cuentan con el calendario de Uruguay.
  assert.equal(diasEntre('2026-03-01T23:30:00-03:00', '2026-03-02T00:30:00-03:00'), 1);
  assert.equal(diasEntre('2026-03-01T00:30:00-03:00', '2026-03-01T23:30:00-03:00'), 0);
});

test('la configuración guardada vacía no tapa los contactos publicados, y un fijo no cuenta como WhatsApp', () => {
  const publicada = { abogado: { whatsapp: '099 123 456', mail: 'estudio@ejemplo.uy' } };
  const local = { abogado: { nombre: 'Mateo Pacheco', whatsapp: '', mail: '  ' }, escribano: { whatsapp: '' } };
  const c = combinarConfig(publicada, local);
  assert.equal(c.abogado.whatsapp, '099 123 456');
  assert.equal(c.abogado.mail, 'estudio@ejemplo.uy');
  assert.equal(combinarConfig(publicada, { abogado: { whatsapp: '098 765 432' } }).abogado.whatsapp, '098 765 432', 'lo cargado en el equipo sí gana');

  assert.equal(contactoListo({ whatsapp: '2901 2345', mail: '' }), false, 'a un fijo no se le puede escribir por WhatsApp');
  assert.equal(contactoListo({ whatsapp: '', mail: 'a@b' }), false);
  assert.equal(contactoListo({ whatsapp: '099 123 456' }), true);
  assert.equal(contactoListo({ mail: 'estudio@ejemplo.uy' }), true);
  assert.equal(erroresDeContacto({ whatsapp: '2901 2345', mail: 'a@b' }).length, 2);
  assert.deepEqual(erroresDeContacto({ whatsapp: '+598 99 123 456', mail: 'estudio@ejemplo.uy' }), []);
  assert.deepEqual(erroresDeContacto({ whatsapp: '', mail: '' }), [], 'vacío es válido: los botones quedan apagados');
});

test('a pie, en bici o de pasajero el legajo no exige un vehículo propio, y el vehículo se puede cambiar', () => {
  for (const tipo of ['peaton', 'ciclista', 'pasajero']) {
    assert.equal(completitud(crearLegajo({ tipo })).items.some((i) => i.id === 'vehiculo'), false, tipo);
  }
  assert.equal(completitud(crearLegajo({ tipo: 'peaton', vehiculo: AUTO })).items.some((i) => i.id === 'vehiculo'), true, 'si manejaba, el vehículo cuenta');
  assert.equal(completitud(crearLegajo({ tipo: 'choque' })).items.some((i) => i.id === 'vehiculo'), true);

  const l = crearLegajo({ tipo: 'peaton', vehiculo: AUTO });
  const sin = cambiarVehiculo(l, null);
  assert.equal(sin.vehiculo, null);
  assert.equal(sin.bitacora.at(-1).accion, 'Vehículo quitado del legajo');
  assert.equal(plazosDe(sin).some((p) => p.id === 'aviso_aseguradora'), false);
  const con = cambiarVehiculo(sin, { ...AUTO, matricula: 'SCD 1234' }, 'experto');
  assert.equal(con.vehiculo.matricula, 'SCD 1234');
  assert.equal(con.bitacora.at(-1).actor, 'experto');
  assert.equal(cambiarVehiculo(con, con.vehiculo), con, 'el mismo vehículo no agrega un renglón');
  assert.equal(l.vehiculo.matricula, 'SBX 4821', 'no modifica el legajo que recibe');
});

test('la bitácora dice quién hizo cada cosa y no da por enviado lo que solo se preparó', () => {
  let l = agregarTercero(crearLegajo({ tipo: 'choque' }), { nombre: 'Luis' }, new Date(), 'experto');
  assert.equal(l.bitacora.at(-1).actor, 'experto');
  l = quitarTercero(l, l.terceros[0].id);
  assert.equal(l.bitacora.at(-1).actor, 'cliente');
  l = registrarDerivacion(l, 'abogado', 'WhatsApp');
  assert.equal(l.bitacora.at(-1).accion, 'Envío al abogado preparado');
  l = agregarEvidencia(l, { categoria: 'danos_propios', nombre: 'a.jpg', origen: 'galeria' });
  assert.equal(l.evidencias[0].origen, 'galeria');
});

test('un legajo importado no trae HTML en las coordenadas ni rutas en el número', () => {
  const sano = exportable(agregarEvidencia(crearLegajo({ tipo: 'choque' }), { categoria: 'danos_propios', nombre: 'a.jpg', lat: -34.9, lng: -56.16 }));
  const leido = importar(JSON.parse(JSON.stringify(sano)));
  assert.equal(leido.evidencias[0].lat, -34.9);

  const copia = () => JSON.parse(JSON.stringify(sano));
  const xss = copia();
  xss.legajo.evidencias[0].lat = '<img src=x onerror=alert(1)>';
  xss.legajo.evidencias[0].lng = '1"onmouseover="x';
  xss.legajo.hecho.lugar.lat = '<script>';
  const limpio = importar(xss);
  assert.equal(limpio.evidencias[0].lat, null);
  assert.equal(limpio.evidencias[0].lng, null);
  assert.equal(limpio.hecho.lugar.lat, null);

  const ruta = copia(); ruta.legajo.numero = '../../../files/x';
  assert.throws(() => importar(ruta), /formato/);
  const idRaro = copia(); idRaro.legajo.id = 'a b/c';
  assert.throws(() => importar(idRaro), /formato/);
  const evRara = copia(); evRara.legajo.evidencias[0].id = '../x';
  assert.throws(() => importar(evRara), /inválido/);

  const otro = conIdNuevo(leido);
  assert.notEqual(otro.id, leido.id);
  assert.match(otro.id, /^[\w-]+$/);
  assert.equal(nombreSeguro('MVT-2026-0007'), 'MVT-2026-0007');
  assert.equal(nombreSeguro('../../etc/passwd'), 'etc-passwd');
  assert.equal(nombreSeguro('  '), 'legajo');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extraerDatos, aplicarDatosATercero } from '../web/app/core/extraer.js';
import { EMERGENCIAS, ORGANISMOS, ASEGURADORAS, buscarAseguradora, FECHA_DIRECTORIO } from '../web/app/core/directorio.js';
import { numeroWhatsApp, enlaceWhatsApp, enlaceMail, enlaceTel, enlaceMapa } from '../web/app/core/enlaces.js';
import { CONFIG_BASE, combinarConfig, contactoListo, erroresDeContacto } from '../web/app/core/config.js';
import { crearLegajo } from '../web/app/core/legajo.js';
import { sembrarDemo, USUARIO_DEMO } from '../web/app/core/demo.js';
import { FOTOS, fotosPara, creditosDeFotos } from '../web/app/core/fotos_demo.js';
import { TIPOS, ESTADO_POR_ID, CATEGORIA_POR_ID } from '../web/app/core/tipos.js';
import { completitud } from '../web/app/core/legajo.js';
import { plazosDe } from '../web/app/core/plazos.js';

const tipos = (datos) => Object.fromEntries(datos.map((d) => [d.tipo, d.valor]));

test('del chat se sacan matrícula, póliza, teléfono, mail y aseguradora', () => {
  const d = tipos(extraerDatos('La matrícula del otro es sbu 9988, está en Mapfre, póliza MP-5512. Su cel es 099 123 456 y el mail juan@correo.com', ASEGURADORAS));
  assert.equal(d.matricula, 'SBU 9988');
  assert.equal(d.poliza, 'MP-5512');
  assert.equal(d.telefono, '099 123 456');
  assert.equal(d.email, 'juan@correo.com');
  assert.equal(d.aseguradora, 'MAPFRE');
});

test('una pregunta común no se confunde con datos', () => {
  for (const frase of ['¿Cuánto tiempo tengo para reclamar?', 'me chocaron en la ruta 5 km 120', 'hace 2 años tuve un choque', 'son 1500 pesos de franquicia']) {
    assert.deepEqual(extraerDatos(frase, ASEGURADORAS), [], frase);
  }
});

test('la cédula solo se toma cuando se habla de una cédula', () => {
  assert.equal(tipos(extraerDatos('su cédula es 4.123.456-7', ASEGURADORAS)).ci, '4.123.456-7');
  assert.equal(tipos(extraerDatos('el cel es 099 123 456', ASEGURADORAS)).ci, undefined);
});

test('los datos detectados se anotan como un tercero del legajo, sin pisar lo que ya había', () => {
  const l = crearLegajo({ tipo: 'choque' });
  const con = aplicarDatosATercero(l, extraerDatos('matrícula SBU 9988, seguro Sura, póliza S-77', ASEGURADORAS));
  assert.equal(con.terceros.length, 1);
  assert.equal(con.terceros[0].matricula, 'SBU 9988');
  assert.equal(con.terceros[0].aseguradora, 'SURA');
  const otra = aplicarDatosATercero(con, extraerDatos('su celular es 098 111 222', ASEGURADORAS));
  assert.equal(otra.terceros.length, 1, 'un dato suelto completa al mismo tercero');
  assert.equal(otra.terceros[0].matricula, 'SBU 9988');
  assert.equal(otra.terceros[0].telefono, '098 111 222');
  assert.equal(l.terceros.length, 0);
});

test('el directorio: el 911 primero y cada aseguradora con su fuente', () => {
  assert.equal(EMERGENCIAS.filter((e) => e.principal).length, 1);
  assert.equal(EMERGENCIAS.find((e) => e.principal).telefono, '911');
  assert.ok(ASEGURADORAS.length >= 10);
  const ids = new Set();
  for (const a of ASEGURADORAS) {
    assert.ok(!ids.has(a.id), `aseguradora repetida: ${a.id}`); ids.add(a.id);
    assert.ok(a.nombre && a.nombre_corto, a.id);
    assert.match(a.fuente ?? '', /^https:\/\//, `${a.id}: sin fuente`);
    for (const canal of ['siniestros', 'auxilio', 'general']) {
      const c = a[canal];
      if (!c) continue;
      assert.match(c.tel, /^\d{4,11}$/, `${a.id}.${canal}: el teléfono para marcar tiene que ser solo dígitos`);
      assert.ok(c.muestra.replace(/\D/g, '').startsWith(c.tel), `${a.id}.${canal}: lo que se muestra (${c.muestra}) no es lo que se marca (${c.tel})`);
    }
  }
  for (const o of [...EMERGENCIAS, ...ORGANISMOS]) assert.match(o.fuente ?? '', /^https:\/\//, `${o.id ?? o.nombre}: sin fuente`);
  assert.match(FECHA_DIRECTORIO, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(ASEGURADORAS.find((a) => a.id === 'bse').siniestros.tel, '1994');
});

test('una aseguradora se encuentra por como la dice la gente', () => {
  assert.equal(buscarAseguradora('BSE')?.id, 'bse');
  assert.equal(buscarAseguradora('banco de seguros')?.id, 'bse');
  assert.equal(buscarAseguradora('mapfre')?.id, 'mapfre');
  assert.equal(buscarAseguradora('Seguros del Plata (demo)'), null);
  assert.equal(buscarAseguradora(''), null);
});

test('los enlaces de contacto se arman bien desde un número uruguayo escrito de cualquier forma', () => {
  for (const n of ['099 111 222', '099111222', '+598 99 111 222', '598 99 111 222', '(099) 111-222']) assert.equal(numeroWhatsApp(n), '59899111222', n);
  assert.equal(numeroWhatsApp(''), '');
  assert.equal(numeroWhatsApp('abc'), '');
  assert.equal(enlaceWhatsApp('', 'hola'), '', 'sin número no hay enlace: el botón tiene que quedar apagado');
  assert.equal(enlaceWhatsApp('099 111 222', 'Legajo MVT-1 · ¿podés verlo?'), 'https://wa.me/59899111222?text=Legajo%20MVT-1%20%C2%B7%20%C2%BFpod%C3%A9s%20verlo%3F');
  assert.equal(enlaceMail('', 'a', 'b'), '');
  assert.equal(enlaceMail('no es un mail', 'a', 'b'), '');
  assert.match(enlaceMail('esc@estudio.uy', 'Legajo 1', 'Hola\nqué tal'), /^mailto:esc@estudio\.uy\?subject=Legajo%201&body=Hola%0Aqu%C3%A9%20tal$/);
  assert.equal(enlaceTel('0800 8120'), 'tel:08008120');
  assert.match(enlaceMapa(-34.9, -56.16), /-34\.9,-56\.16/);
});

test('la configuración publicada trae a los dos profesionales con contactos válidos', async () => {
  assert.equal(CONFIG_BASE.abogado.nombre, 'Mateo Pacheco');
  assert.equal(CONFIG_BASE.escribano.nombre, 'Maximiliano Piñero');
  // El código no trae contactos: los carga el dueño de la app en config.json (estos los dio él).
  for (const p of [CONFIG_BASE.abogado, CONFIG_BASE.escribano]) assert.equal(p.whatsapp, '');
  const publicada = JSON.parse(await readFile(new URL('../web/app/config.json', import.meta.url), 'utf8'));
  const c = combinarConfig(publicada);
  for (const p of [c.abogado, c.escribano]) {
    assert.deepEqual(erroresDeContacto(p), [], `${p.nombre}: el contacto publicado tiene que poder abrirse`);
    assert.equal(contactoListo(p), true, `${p.nombre}: sin contacto, los botones de derivación quedan apagados`);
    assert.doesNotMatch(p.whatsapp, /111 ?222|123 ?456|example/, `${p.nombre}: un número de prueba no se publica`);
  }
  assert.equal(c.iaActiva, false);
  const local = combinarConfig(publicada, { abogado: { whatsapp: '099 111 222' } });
  assert.equal(local.abogado.whatsapp, '099 111 222', 'lo cargado en el equipo gana sobre lo publicado');
  assert.equal(local.abogado.nombre, 'Mateo Pacheco', 'cargar un dato no borra los demás');
  assert.equal(local.escribano.whatsapp, publicada.escribano.whatsapp, 'cambiar un profesional no toca al otro');
});

test('la demo 360° trae un legajo por cada tipo de siniestro, en distintas etapas y coherente', () => {
  const ahora = new Date('2026-12-19T15:00:00Z');
  const d = sembrarDemo(ahora);
  assert.deepEqual(d.legajos.map((l) => l.tipo).sort(), TIPOS.map((t) => t.id).sort());
  assert.ok(new Set(d.legajos.map((l) => l.estado)).size >= 5, 'la demo tiene que mostrar casos en distintas etapas');
  assert.equal(new Set(d.legajos.map((l) => l.numero)).size, 11);
  let conPlazoCerca = 0;
  for (const l of d.legajos) {
    assert.equal(l.demo, true);
    assert.ok(ESTADO_POR_ID[l.estado], l.estado);
    assert.ok(new Date(l.hecho.fecha) <= ahora, `${l.id}: el hecho está en el futuro`);
    for (const b of l.bitacora) assert.ok(new Date(b.ts) <= ahora, `${l.id}: la bitácora tiene algo en el futuro`);
    assert.deepEqual(l.bitacora.map((b) => b.ts), [...l.bitacora.map((b) => b.ts)].sort(), `${l.id}: bitácora desordenada`);
    for (const e of l.evidencias) { assert.ok(CATEGORIA_POR_ID[e.categoria], e.categoria); assert.ok(d.imagenes[e.id], `${e.id}: sin imagen`); }
    assert.ok(completitud(l).porcentaje >= 20);
    if (plazosDe(l, ahora).some((p) => p.estado === 'pronto')) conPlazoCerca += 1;
    // Nada de aseguradoras reales en los casos inventados.
    for (const t of l.terceros) if (t.aseguradora) assert.equal(buscarAseguradora(t.aseguradora), null, `${l.id}: usa una aseguradora real (${t.aseguradora})`);
  }
  assert.ok(conPlazoCerca >= 1, 'la demo tiene que mostrar al menos un plazo que se acerca');
  assert.equal(d.usuario.demo, true);
  assert.equal(USUARIO_DEMO.email.endsWith('@gmail.com'), true);
  assert.deepEqual(sembrarDemo(ahora).legajos, d.legajos, 'la demo tiene que ser determinista');
});

test('las fotos de archivo de la demo: reales, con crédito, licencia libre y el archivo presente', async () => {
  const LIBRES = /^(Dominio público|CC0|CC BY(-SA)? \d\.\d)/;
  for (const f of FOTOS) {
    assert.match(f.archivo, /^[a-z0-9-]+\.jpg$/, f.archivo);
    assert.ok(f.titulo && f.autor, `${f.archivo}: sin título o autor`);
    assert.match(f.licencia, LIBRES, `${f.archivo}: licencia ${f.licencia}`);
    assert.match(f.fuente, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, `${f.archivo}: sin enlace al original`);
    const bytes = await readFile(new URL(`../web/app/img/casos/${f.archivo}`, import.meta.url));
    assert.ok(bytes[0] === 0xff && bytes[1] === 0xd8, `${f.archivo}: no es un JPEG`);
    assert.ok(bytes.length < 400 * 1024, `${f.archivo}: pesa ${Math.round(bytes.length / 1024)} KB (se carga en el teléfono)`);
    assert.ok(!bytes.includes(Buffer.from('Exif')), `${f.archivo}: conserva metadatos de la cámara`);
    assert.ok(TIPOS.some((t) => fotosPara(t.id).some((x) => x.archivo === f.archivo)), `${f.archivo}: no se usa en ningún caso`);
  }
  const creditos = await readFile(new URL('../web/app/img/casos/CREDITOS.md', import.meta.url), 'utf8');
  for (const f of FOTOS) assert.ok(creditos.includes(`\`${f.archivo}\``) && creditos.includes(f.autor), `CREDITOS.md no nombra ${f.archivo}`);
  assert.equal(new Set(FOTOS.map((f) => f.archivo)).size, FOTOS.length, 'hay una foto repetida');
  assert.equal(creditosDeFotos().length, FOTOS.length);
  for (const t of TIPOS) {
    const fotos = fotosPara(t.id);
    assert.ok(fotos.length >= 2, `el caso ${t.id} tiene menos de 2 fotos reales`);
    assert.equal(new Set(fotos.map((f) => f.archivo)).size, fotos.length, `el caso ${t.id} repite una foto`);
    for (const f of fotos) assert.ok(CATEGORIA_POR_ID[f.categoria], `${t.id}: categoría ${f.categoria}`);
  }
  const d = sembrarDemo(new Date('2026-12-19T15:00:00Z'));
  for (const l of d.legajos) for (const e of l.evidencias) assert.ok(e.credito && e.fuente, `${e.id}: foto de la demo sin crédito`);
});

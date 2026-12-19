// Prueba de punta a punta: levanta el sitio de verdad y lo recorre con Chromium como lo haría una
// persona con el teléfono en la mano. Ve lo que los tests del motor no pueden ver: una pantalla que
// no abre, un error de JavaScript, una página que desborda a lo ancho, una foto que no se guarda.
//
// Uso: node scripts/e2e.mjs            (sale con código 1 si algo falla)
//      node scripts/e2e.mjs --capturas (además guarda capturas en scripts/.capturas/)

import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { crearServidor } from './servir.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const CAPTURAS = process.argv.includes('--capturas') ? join(AQUI, '.capturas') : null;
const TELEFONO = { viewport: { width: 412, height: 870 }, deviceScaleFactor: 1, locale: 'es-UY', timezoneId: 'America/Montevideo',
  geolocation: { latitude: -34.9011, longitude: -56.1645, accuracy: 12 }, permissions: ['geolocation'], acceptDownloads: true };

// ---------- utilidades ----------
const fallas = [];
let pasos = 0;
function comprobar(condicion, mensaje) {
  pasos += 1;
  if (condicion) return;
  fallas.push(mensaje);
  console.log(`  ✗ ${mensaje}`);
}

/** PNG liso de un color: una "foto" distinta por color, sin depender de archivos del repo. */
function png(r, g, b, lado = 96) {
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
    const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length);
    const suma = Buffer.alloc(4); suma.writeUInt32BE(crc32(cuerpo));
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(lado, 0); cabecera.writeUInt32BE(lado, 4);
  cabecera[8] = 8; cabecera[9] = 2;
  const fila = Buffer.concat([Buffer.from([0]), Buffer.alloc(lado * 3).map((_, i) => [r, g, b][i % 3])]);
  const pixeles = Buffer.concat(Array.from({ length: lado }, () => fila));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cabecera), trozo('IDAT', deflateSync(pixeles)), trozo('IEND', Buffer.alloc(0))]);
}

function vigilar(pagina, nombre) {
  pagina.on('pageerror', (e) => { fallas.push(`[${nombre}] error de JavaScript: ${e.message}`); });
  pagina.on('console', (m) => { if (m.type() === 'error') fallas.push(`[${nombre}] consola: ${m.text()}`); });
  pagina.on('response', (r) => { if (r.status() >= 400) fallas.push(`[${nombre}] HTTP ${r.status()} en ${r.url()}`); });
}

async function sinDesborde(pagina, donde) {
  const sobra = await pagina.evaluate(() => {
    const v = document.querySelector('#vista') ?? document.documentElement;
    return Math.max(v.scrollWidth - v.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
  });
  comprobar(sobra <= 1, `${donde}: desborda ${sobra}px a lo ancho`);
}

async function irA(pagina, ruta) {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForFunction((h) => location.hash === h && document.querySelector('#vista')?.children.length > 0, ruta);
  await pagina.waitForTimeout(250);
  const texto = await pagina.locator('#vista').innerText();
  comprobar(!/No se pudo abrir/.test(texto), `${ruta}: la pantalla no abrió — ${texto.slice(0, 120)}`);
  await sinDesborde(pagina, ruta);
}

let nCaptura = 0;
async function captura(pagina, nombre) {
  if (!CAPTURAS) return;
  await mkdir(CAPTURAS, { recursive: true });
  nCaptura += 1;
  await pagina.screenshot({ path: join(CAPTURAS, `${String(nCaptura).padStart(2, '0')}-${nombre}.png`) });
}

async function subir(pagina, disparador, archivos) {
  const [selector] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click(disparador)]);
  await selector.setFiles(archivos);
}

const textoDe = (pagina, sel = '#vista') => pagina.locator(sel).innerText();

// ---------- recorridos ----------
async function recorridoLanding(navegador, base) {
  console.log('• Landing');
  for (const [nombre, vista] of [['móvil', TELEFONO.viewport], ['escritorio', { width: 1280, height: 800 }]]) {
    const ctx = await navegador.newContext({ ...TELEFONO, viewport: vista });
    const p = await ctx.newPage();
    vigilar(p, `landing ${nombre}`);
    await p.goto(`${base}/`);
    await p.waitForSelector('h1');
    await sinDesborde(p, `landing ${nombre}`);
    const enlaces = await p.locator('a[href^="app/"], a[href="/app/"], a[href^="./app/"]').count();
    comprobar(enlaces > 0, `landing ${nombre}: no hay un enlace a la app`);
    comprobar(await p.locator('video').count() > 0, `landing ${nombre}: falta el video`);
    const texto = await p.locator('body').innerText();
    for (const frase of ['Mateo Pacheco', 'Maximiliano Piñero', '30 días hábiles', 'No firmes']) comprobar(texto.includes(frase), `landing ${nombre}: falta «${frase}»`);
    const apk = await p.locator('a[href$=".apk"]').first().getAttribute('href');
    comprobar((await ctx.request.head(`${base}/${apk}`)).ok(), `landing ${nombre}: el APK que se ofrece (${apk}) no está`);
    comprobar(/APK de prueba \d+\.\d+\.\d+ · [\d.]+ MB/.test(await p.locator('#nota-apk').innerText()), `landing ${nombre}: no muestra versión y tamaño del APK`);
    // Las portadas de los casos cargan recién al acercarse (loading="lazy"): acá se piden todas.
    await p.locator('#lista-casos img').evaluateAll((l) => l.forEach((i) => { i.loading = 'eager'; }));
    const cargaron = await p.waitForFunction(() => {
      const l = [...document.querySelectorAll('#lista-casos img')];
      return l.length === 11 && l.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 15000 }).then(() => true, () => false);
    comprobar(cargaron, `landing ${nombre}: las 11 fotos de los casos no cargaron`);
    await captura(p, `landing-${nombre}`);
    await ctx.close();
  }
}

async function recorridoDemo(navegador, base) {
  console.log('• Demo 360°: todas las pantallas');
  const ctx = await navegador.newContext(TELEFONO);
  const p = await ctx.newPage();
  vigilar(p, 'demo');
  const audios = new Set();
  p.on('response', (r) => { if (/\/audio\/.+\.mp3$/.test(r.url()) && r.status() < 400) audios.add(r.url().split('/').pop()); });

  await p.goto(`${base}/app/`);
  await p.waitForSelector('#btn-demo');
  await sinDesborde(p, 'bienvenida');
  await captura(p, 'bienvenida');
  await p.click('#btn-demo');
  await p.waitForSelector('#btn-sos', { timeout: 20000 });
  comprobar(await p.locator('#cinta').isVisible(), 'demo: no se ve la cinta de «datos sintéticos»');
  await captura(p, 'inicio');

  await irA(p, '#/legajos');
  const tarjetas = await p.locator('#vista a.tarjeta').count();
  comprobar(tarjetas === 11, `demo: se esperaban 11 legajos (uno por tipo de siniestro) y hay ${tarjetas}`);
  await captura(p, 'legajos');

  const tipos = ['choque', 'moto', 'peaton', 'ciclista', 'cadena', 'estacionado', 'fuga', 'sin_seguro', 'pasajero', 'animal', 'objeto'];
  for (const t of tipos) {
    for (const pestana of ['resumen', 'evidencia', 'partes', 'plazos', 'bitacora', 'profesional']) await irA(p, `#/legajo/leg_demo_${t}/${pestana}`);
    await irA(p, `#/aprender/${t}`);
  }
  await irA(p, '#/legajo/leg_demo_choque/evidencia');
  comprobar((await textoDe(p)).includes('Legajo sellado'), 'demo: el legajo de choque no figura como sellado');
  const fotos = await p.locator('#vista button.foto img').evaluateAll((l) => l.map((i) => i.naturalWidth));
  comprobar(fotos.length === 4 && fotos.every((ancho) => ancho >= 800), `demo: las evidencias del choque no son las fotos de archivo (${fotos.join(', ')})`);
  await p.locator('#vista button.foto').first().click();
  await p.waitForSelector('text=foto de archivo');
  comprobar(/Foto: .+ · (CC|Dominio)/.test(await p.locator('body').innerText()), 'demo: el visor no muestra el crédito de la foto');
  await p.locator('button.cerrar').click();
  await captura(p, 'legajo-evidencia');
  await irA(p, '#/legajo/leg_demo_pasajero/plazos');
  comprobar((await textoDe(p)).includes('Ley 18.412'), 'demo: los plazos no citan la Ley 18.412');
  await captura(p, 'legajo-plazos');

  for (const ruta of ['#/vera', '#/vera/leg_demo_choque', '#/directorio', '#/profesionales', '#/aprender', '#/experto', '#/mas', '#/vehiculos', '#/privacidad', '#/siniestro/leg_demo_estacionado']) {
    await irA(p, ruta);
    await captura(p, ruta.replace(/[#/]+/g, '-').replace(/^-/, ''));
  }

  // El directorio tiene que traer las emergencias y las aseguradoras con su teléfono de siniestros.
  await irA(p, '#/directorio');
  const dir = await textoDe(p);
  for (const dato of ['911', 'BSE', 'SURA', 'MAPFRE', 'Porto Seguro', 'Sancor']) comprobar(dir.includes(dato), `directorio: falta ${dato}`);

  // El video de la demo tiene que cargar.
  await irA(p, '#/aprender');
  const video = await p.evaluate(() => new Promise((ok) => {
    const v = document.querySelector('video');
    if (!v) return ok('sin video');
    if (v.readyState >= 1) return ok('ok');
    v.addEventListener('loadedmetadata', () => ok('ok'), { once: true });
    v.addEventListener('error', () => ok('error'), { once: true });
    v.load();
    setTimeout(() => ok('no cargó'), 8000);
  }));
  comprobar(video === 'ok', `aprender: el video de la demo ${video}`);

  // Vera contesta al instante, con fuente y con la voz grabada.
  await irA(p, '#/vera');
  await p.fill('#texto', '¿Cuánto tiempo tengo para reclamar?');
  await p.click('#btn-enviar');
  await p.waitForSelector('.msj.vera');
  const respuesta = await textoDe(p, '#conversacion');
  comprobar(/años/.test(respuesta) && /Fuente:/.test(respuesta), 'Vera: la respuesta sobre plazos no trae los años o la fuente');
  await p.fill('#texto', 'Chocamos y hay una persona que no respira');
  await p.click('#btn-enviar');
  await p.waitForSelector('a[href="tel:911"]');
  comprobar(true, '');
  await p.waitForTimeout(600);
  comprobar([...audios].some((a) => a.startsWith('kb_')), 'Vera: no se pidió ningún audio grabado de respuesta');
  await captura(p, 'vera-respuesta');

  // Panel del profesional en la demo: filtro por estado.
  await irA(p, '#/experto');
  comprobar(await p.locator('[data-fila]').count() === 11, 'panel: no lista los 11 legajos');
  await p.click('[data-f="cerrado"]');
  const visibles = await p.locator('[data-fila]:not([hidden])').count();
  comprobar(visibles >= 1 && visibles < 11, `panel: el filtro «Cerrado» deja ${visibles} legajos a la vista`);

  // Salir de la demo borra lo sintético.
  await irA(p, '#/mas');
  await p.click('#btn-salir');
  await p.waitForSelector('#btn-demo');
  const quedan = await p.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('mv-transito');
    r.onsuccess = () => { const t = r.result.transaction('legajos').objectStore('legajos').count(); t.onsuccess = () => ok(t.result); t.onerror = () => ok(-1); };
    r.onerror = () => ok(-1);
  }));
  comprobar(quedan === 0, `demo: al salir quedaron ${quedan} legajos sintéticos guardados`);
  await ctx.close();
}

async function recorridoCliente(navegador, base, carpeta) {
  console.log('• Cliente real: cuenta, vehículo, siniestro guiado, sello, Vera, derivación, exportación');
  const ctx = await navegador.newContext(TELEFONO);
  await ctx.route(/wa\.me|api\.whatsapp\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa</title>' }));
  const p = await ctx.newPage();
  vigilar(p, 'cliente');
  const audios = new Set();
  p.on('response', (r) => { if (/\/audio\/.+\.mp3$/.test(r.url()) && r.status() < 400) audios.add(r.url().split('/').pop()); });

  // 1. Cuenta con Gmail
  await p.goto(`${base}/app/`);
  await p.click('#btn-google');
  await p.fill('#f-cuenta [name=nombre]', 'Ana Prueba');
  await p.fill('#f-cuenta [name=email]', 'ana.prueba@hotmail.com');
  await p.click('#f-cuenta button[type=submit]');
  comprobar(await p.locator('#f-cuenta').isVisible(), 'cuenta: aceptó un correo que no es de Gmail');
  await p.fill('#f-cuenta [name=email]', 'ana.prueba@gmail.com');
  await p.click('#f-cuenta button[type=submit]');
  await p.waitForSelector('#btn-sos');
  comprobar(!(await p.locator('#cinta').isVisible()), 'cuenta: una cuenta real muestra la cinta de demo');

  // 2. Contactos de los profesionales (configuración)
  await irA(p, '#/mas');
  await p.click('#btn-config');
  await p.fill('[name="abogado.whatsapp"]', '099 111 222');
  await p.fill('[name="escribano.mail"]', 'escribania@example.com');
  await p.click('#f-config button[type=submit]');
  await irA(p, '#/profesionales');
  const prof = await textoDe(p);
  comprobar(prof.includes('Mateo Pacheco') && prof.includes('Maximiliano Piñero'), 'profesionales: faltan el abogado o el escribano');

  // 3. Vehículo
  await irA(p, '#/vehiculos');
  await p.click('#btn-nuevo');
  await p.fill('#f-veh [name=marca]', 'Chevrolet');
  await p.fill('#f-veh [name=modelo]', 'Onix');
  await p.fill('#f-veh [name=anio]', '2021');
  await p.fill('#f-veh [name=matricula]', 'sbx 4455');
  await p.selectOption('#f-veh [name=aseguradora]', 'BSE');
  await p.fill('#f-veh [name=poliza]', 'BSE-778899');
  await p.selectOption('#f-veh [name=cobertura]', { index: 1 });
  await p.click('#f-veh button[type=submit]');
  await p.waitForSelector('[data-editar]');
  comprobar((await textoDe(p)).includes('SBX 4455'), 'vehículo: no quedó guardado con la matrícula en mayúsculas');
  await sinDesborde(p, 'vehículos con uno cargado');

  // 4. Siniestro guiado, paso a paso
  await irA(p, '#/inicio');
  await p.click('#btn-sos');
  await p.waitForSelector('[data-paso="heridos"]');
  const paso = (id) => p.waitForSelector(`[data-paso="${id}"]`);
  const seguir = () => p.click('#btn-seguir');

  await p.click('#btn-seguir'); // sin contestar no deja seguir
  comprobar(await p.locator('[data-paso="heridos"]').count() === 1, 'guía: dejó pasar el paso de heridos sin respuesta');
  await p.click('[data-heridos="no"]');
  await seguir(); await paso('seguridad');
  await seguir(); await paso('tipo');
  await p.click('[data-tipo="moto"]'); await paso('lugar');
  await p.click('#btn-ubicacion');
  await p.waitForFunction(() => /Ubicación tomada/.test(document.querySelector('#btn-ubicacion')?.textContent ?? ''));
  await p.fill('#lugar-texto', 'Bv. Artigas y Av. Italia, Montevideo');
  await seguir(); await paso('fotos');
  const fotos = [];
  for (const [i, color] of [[200, 30, 30], [30, 160, 60], [30, 60, 200], [220, 180, 40]].entries()) {
    const ruta = join(carpeta, `foto-${i}.png`);
    await writeFile(ruta, png(...color));
    fotos.push(ruta);
  }
  await subir(p, '[data-galeria="panoramica"]', fotos.slice(0, 2));
  await p.waitForFunction(() => document.querySelectorAll('#guia .foto').length === 2);
  await subir(p, '[data-galeria="danos_propios"]', fotos.slice(2));
  await p.waitForFunction(() => document.querySelectorAll('#guia .foto').length === 4);
  await subir(p, '[data-galeria="posicion"]', fotos.slice(0, 1)); // repetida: no se duplica
  await p.waitForTimeout(700);
  comprobar(await p.locator('#guia .foto').count() === 4, 'guía: una foto repetida se guardó dos veces');
  comprobar(await p.evaluate(() => [...document.querySelectorAll('#guia .foto img')].every((i) => i.naturalWidth > 0)), 'guía: alguna foto cargada no se ve');
  await sinDesborde(p, 'guía · fotos');
  await captura(p, 'guia-fotos');
  await seguir(); await paso('tercero');
  await p.fill('#f-tercero [name=nombre]', 'Carlos Ejemplo');
  await p.fill('#f-tercero [name=matricula]', 'sbt 4321');
  await p.fill('#f-tercero [name=aseguradora]', 'SURA');
  await seguir(); await paso('testigos');
  await p.fill('#f-testigo [name=nombre]', 'Marta Testigo');
  await p.fill('#f-testigo [name=telefono]', '098 765 432');
  await seguir(); await paso('policia');
  await p.click('[data-policia="si"]');
  await p.fill('#pol-seccional', 'Seccional 10.ª');
  await seguir(); await paso('relato');
  await p.fill('#relato', 'Venía por Bv. Artigas hacia el sur a unos 40 km/h. Un auto giró a la izquierda sin señalizar y me cerró el paso.');
  await seguir(); await paso('cuidado');
  comprobar((await textoDe(p)).includes('1994'), 'guía: no muestra el teléfono de siniestros del BSE');
  await p.check('#aviso-hecho');
  await seguir(); await paso('cierre');
  comprobar(/\d+% completo/.test(await textoDe(p)), 'guía: el cierre no muestra el porcentaje del legajo');
  await captura(p, 'guia-cierre');
  await p.click('#btn-terminar');
  await p.waitForFunction(() => /^#\/legajo\//.test(location.hash));
  const idLegajo = (await p.evaluate(() => location.hash)).split('/')[2];
  comprobar(['paso_heridos.mp3', 'paso_fotos.mp3', 'paso_cierre.mp3'].every((a) => audios.has(a)), `guía: Vera no habló con su voz grabada en todos los pasos (se pidieron ${[...audios].join(', ')})`);

  // 5. Legajo: sello, partes, plazos, bitácora
  await irA(p, `#/legajo/${idLegajo}/evidencia`);
  comprobar((await textoDe(p)).includes('Legajo sellado'), 'legajo: no quedó sellado al terminar la guía');
  await irA(p, `#/legajo/${idLegajo}/partes`);
  const partes = await textoDe(p);
  comprobar(partes.includes('SBT 4321') && partes.includes('Marta Testigo'), 'legajo: faltan el tercero o el testigo cargados en la guía');
  await irA(p, `#/legajo/${idLegajo}/plazos`);
  const plazos = await textoDe(p);
  comprobar(plazos.includes('Cumplido') && plazos.includes('Reclamo civil'), 'legajo: los plazos no marcan el aviso al seguro como cumplido');
  comprobar(!plazos.includes('SOA'), 'legajo: sin lesionados no corresponde mostrar el plazo del SOA');
  await irA(p, `#/legajo/${idLegajo}/resumen`);
  comprobar((await textoDe(p)).includes('Siniestro en moto'), 'legajo: no tomó el tipo elegido en la guía');
  await captura(p, 'legajo-nuevo');

  // 6. Vera sobre el legajo: detecta datos y los anota
  await irA(p, `#/vera/${idLegajo}`);
  await p.fill('#texto', 'La matrícula del otro es SBU 9988 y está en Mapfre, póliza MP-5512');
  await p.click('#btn-enviar');
  await p.waitForSelector('[data-anotar]');
  await p.click('[data-anotar]');
  await p.waitForFunction(() => /anot/i.test(document.querySelector('#conversacion .msj.vera:last-of-type')?.textContent ?? ''));
  await irA(p, `#/legajo/${idLegajo}/partes`);
  comprobar((await textoDe(p)).includes('SBU 9988'), 'Vera: el dato anotado desde el chat no llegó al legajo');

  // 7. Derivación al abogado por WhatsApp
  await irA(p, `#/legajo/${idLegajo}/resumen`);
  await p.click('#btn-abogado');
  const [emergente] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-canal="WhatsApp"]')]);
  const destino = emergente.url();
  await emergente.close();
  comprobar(/59899111222/.test(destino) && /MVT-/.test(decodeURIComponent(destino)), `derivación: el enlace de WhatsApp no lleva el número o el legajo (${destino.slice(0, 90)})`);
  await irA(p, `#/legajo/${idLegajo}/bitacora`);
  comprobar(/abogado/i.test(await textoDe(p)), 'derivación: no quedó anotada en la bitácora');
  // El escribano no tiene WhatsApp cargado: ese botón tiene que estar apagado.
  await irA(p, `#/legajo/${idLegajo}/resumen`);
  await p.click('#btn-escribano');
  comprobar(await p.locator('[data-canal="WhatsApp"]').isDisabled() && await p.locator('[data-canal="Mail"]').isEnabled(), 'derivación: los canales del escribano no reflejan lo configurado');
  await p.locator('.velo').click({ position: { x: 5, y: 5 } });

  // 8. Exportaciones
  await p.click('#btn-exportar');
  const [bajadaHtml] = await Promise.all([p.waitForEvent('download'), p.click('[data-html]')]);
  const rutaHtml = join(carpeta, bajadaHtml.suggestedFilename());
  await bajadaHtml.saveAs(rutaHtml);
  const informe = await readFile(rutaHtml, 'utf8');
  comprobar(informe.includes('Carlos Ejemplo') && (informe.match(/data:image\//g) ?? []).length === 4, 'exportación HTML: faltan datos o las 4 fotos');
  await p.click('#btn-exportar');
  const [bajada] = await Promise.all([p.waitForEvent('download'), p.click('[data-datos]')]);
  const rutaDatos = join(carpeta, bajada.suggestedFilename());
  await bajada.saveAs(rutaDatos);
  comprobar(/\.mvt\.json$/.test(rutaDatos), 'exportación: el archivo de intercambio no termina en .mvt.json');

  // 9. Persistencia: al recargar, todo sigue ahí
  await p.reload();
  await p.waitForSelector('#vista');
  await irA(p, '#/legajos');
  comprobar(await p.locator('#vista a.tarjeta').count() === 1, 'persistencia: el legajo no sobrevivió a recargar la página');
  await ctx.close();
  return { rutaDatos, idLegajo };
}

async function recorridoProfesional(navegador, base, carpeta, { rutaDatos }) {
  console.log('• Profesional en otro dispositivo: PIN, importación con control de huellas, estado y nota');
  const ctx = await navegador.newContext(TELEFONO);
  const p = await ctx.newPage();
  vigilar(p, 'profesional');
  await p.goto(`${base}/app/`);
  await p.click('#btn-google');
  await p.fill('#f-cuenta [name=nombre]', 'Estudio Prueba');
  await p.fill('#f-cuenta [name=email]', 'estudio.prueba@gmail.com');
  await p.click('#f-cuenta button[type=submit]');
  await p.waitForSelector('#btn-sos');

  await irA(p, '#/experto');
  await p.click('#btn-pin');
  await p.fill('#f-pin [name=pin]', '4821');
  await p.click('#f-pin button[type=submit]');
  await p.waitForSelector('#btn-importar');

  // Un archivo alterado en el camino no entra.
  const original = JSON.parse(await readFile(rutaDatos, 'utf8'));
  const idEvidencia = Object.keys(original.binarios)[0];
  const alterado = { ...original, binarios: { ...original.binarios, [idEvidencia]: `data:image/png;base64,${png(1, 2, 3).toString('base64')}` } };
  const rutaAlterado = join(carpeta, 'alterado.mvt.json');
  await writeFile(rutaAlterado, JSON.stringify(alterado));
  await subir(p, '#btn-importar', rutaAlterado);
  await p.waitForFunction(() => /no coincide con su huella/.test(document.querySelector('#toast')?.textContent ?? ''));
  comprobar(await p.locator('[data-fila]').count() === 0, 'panel: importó un legajo con una evidencia alterada');

  await p.waitForTimeout(400);
  await subir(p, '#btn-importar', rutaDatos);
  await p.waitForSelector('[data-fila]');
  comprobar(await p.locator('[data-fila]').count() === 1, 'panel: el legajo del cliente no se importó');
  await captura(p, 'panel-profesional');
  await p.click('[data-fila] a');
  await p.waitForSelector('#sel-estado');
  await p.selectOption('#sel-estado', 'en_revision');
  await p.waitForFunction(() => /En revisión/.test(document.querySelector('#legajo .tarjeta .chip')?.textContent ?? '') || /En revisión/.test(document.querySelector('#legajo')?.textContent ?? ''));
  await p.fill('#f-nota [name=texto]', 'Recibido. Traé el parte policial y la libreta del vehículo.');
  await p.click('#f-nota button[type=submit]');
  await p.waitForFunction(() => /parte policial/.test(document.querySelector('#legajo')?.textContent ?? ''));
  const id = (await p.evaluate(() => location.hash)).split('/')[2];
  await irA(p, `#/legajo/${id}/evidencia`);
  comprobar(await p.locator('#legajo .foto').count() === 4, 'panel: las fotos del legajo importado no llegaron');
  comprobar(await p.evaluate(() => [...document.querySelectorAll('#legajo .foto img')].every((i) => i.naturalWidth > 0)), 'panel: alguna foto importada no se ve');
  await irA(p, `#/legajo/${id}/bitacora`);
  const bit = await textoDe(p);
  comprobar(bit.includes('importado') && /Informó que no hay heridos/.test(bit), 'panel: la bitácora no conserva la historia del cliente más la importación');
  await captura(p, 'panel-bitacora');
  await ctx.close();
}

// ---------- principal ----------
const servidor = crearServidor();
await new Promise((ok) => servidor.listen(0, ok));
const base = `http://localhost:${servidor.address().port}`;
const carpeta = await mkdtemp(join(tmpdir(), 'mvt-e2e-'));
const navegador = await chromium.launch();
let codigo = 0;
try {
  const hayLanding = await access(join(AQUI, '..', 'web', 'index.html')).then(() => true, () => false);
  comprobar(hayLanding, 'no existe web/index.html (la landing)');
  if (hayLanding) await recorridoLanding(navegador, base);
  await recorridoDemo(navegador, base);
  const cliente = await recorridoCliente(navegador, base, carpeta);
  await recorridoProfesional(navegador, base, carpeta, cliente);
} catch (error) {
  fallas.push(`el recorrido se cortó: ${error.message.split('\n')[0]}`);
} finally {
  await navegador.close();
  servidor.close();
}
const unicas = [...new Set(fallas.filter(Boolean))];
if (unicas.length) {
  console.log(`\nE2E: ${unicas.length} falla(s) en ${pasos} comprobaciones`);
  for (const f of unicas) console.log(` - ${f}`);
  codigo = 1;
} else {
  console.log(`\nE2E: ${pasos} comprobaciones, todo en verde`);
}
process.exit(codigo);

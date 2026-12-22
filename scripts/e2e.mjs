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

// Espera a que la pantalla deje de animarse. A mitad de la animación de entrada el rectángulo desplazado da
// 39,99997 px por redondeo (un botón de 40 parecería chico) y una captura sale a medio fundido. Las animaciones
// infinitas (el pulso del SOS) no terminan nunca: se ignoran.
async function quieta(pagina) {
  await pagina.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))),
    new Promise((listo) => setTimeout(listo, 2000)),
  ]));
}

async function irA(pagina, ruta) {
  await pagina.evaluate((h) => { location.hash = h; }, ruta);
  await pagina.waitForFunction((h) => location.hash === h && document.querySelector('#vista')?.children.length > 0, ruta);
  await pagina.waitForTimeout(250);
  await quieta(pagina);
  const texto = await pagina.locator('#vista').innerText();
  comprobar(!/No se pudo abrir/.test(texto), `${ruta}: la pantalla no abrió — ${texto.slice(0, 120)}`);
  await sinDesborde(pagina, ruta);
}

let nCaptura = 0;
async function captura(pagina, nombre) {
  if (!CAPTURAS) return;
  await mkdir(CAPTURAS, { recursive: true });
  nCaptura += 1;
  // Dos cuadros de dibujo: después de un desplazamiento suave, Chromium sin pantalla a veces captura el
  // encabezado fijo corrido unos píxeles (en la página está en su lugar; es la captura la que se adelanta).
  await quieta(pagina);
  await pagina.evaluate(() => new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo))));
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
  for (const [nombre, vista] of [['teléfono chico', { width: 320, height: 640 }], ['móvil', TELEFONO.viewport], ['tableta', { width: 768, height: 1024 }], ['escritorio', { width: 1280, height: 800 }]]) {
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
    comprobar(await p.locator('a[data-android]').first().isVisible(), `landing ${nombre}: en Android no se ve el botón del APK`);
    await captura(p, `landing-${nombre}`);
    await ctx.close();
  }

  // En un iPhone el APK no se puede instalar: no se ofrece, y el camino es Safari → «Agregar a pantalla de inicio».
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const ctx = await navegador.newContext({ ...TELEFONO, viewport: { width: 390, height: 844 }, userAgent: IPHONE, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  vigilar(p, 'landing iPhone');
  await p.goto(`${base}/`);
  await p.waitForSelector('h1');
  await sinDesborde(p, 'landing iPhone');
  const visibles = await p.locator('a[data-android]').evaluateAll((l) => l.filter((a) => a.getClientRects().length > 0).length);
  comprobar(visibles === 0, `landing iPhone: se ofrecen ${visibles} botón(es) del APK, que en iPhone no se puede instalar`);
  comprobar(!(await p.locator('#nota-apk').isVisible()), 'landing iPhone: se ve la nota del APK');
  comprobar(await p.locator('a[data-iphone]').first().isVisible(), 'landing iPhone: no se ve el botón «En iPhone»');
  await captura(p, 'landing-iphone');
  await p.locator('a[data-iphone]').first().click();
  await p.waitForFunction(() => location.hash === '#iphone');
  const pasos = await p.locator('#iphone').innerText();
  for (const frase of ['Safari', 'Compartir', 'Agregar a pantalla de inicio', 'App Store']) comprobar(pasos.includes(frase), `landing iPhone: los pasos no dicen «${frase}»`);
  const icono = await p.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  comprobar(icono && (await ctx.request.get(new URL(icono, `${base}/`).href)).ok(), `landing iPhone: el ícono de pantalla de inicio (${icono}) no está`);
  // El botón lleva a la sección con desplazamiento suave: se captura cuando la página dejó de moverse.
  await p.evaluate(async () => {
    const pausa = (ms) => new Promise((listo) => setTimeout(listo, ms));
    for (let i = 0, y = -1; i < 25 && scrollY !== y; i += 1) { y = scrollY; await pausa(200); }
    await new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo)));
  });
  const llego = await p.evaluate(() => Math.abs(document.querySelector('#iphone').getBoundingClientRect().top) < 200);
  comprobar(llego, 'landing iPhone: el botón «En iPhone» no lleva a los pasos');
  await captura(p, 'landing-iphone-pasos');
  // La app agregada al inicio abre a pantalla completa, con su nombre y su ícono.
  await p.goto(`${base}/app/`);
  await p.waitForSelector('#btn-demo');
  const meta = await p.evaluate(() => ({
    capaz: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content,
    titulo: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content,
    icono: document.querySelector('link[rel="apple-touch-icon"]')?.href,
    cubre: document.querySelector('meta[name="viewport"]')?.content.includes('viewport-fit=cover'),
  }));
  comprobar(meta.capaz === 'yes' && meta.titulo === 'MV Tránsito' && meta.cubre, `app en iPhone: faltan las etiquetas para abrir a pantalla completa (${JSON.stringify(meta)})`);
  comprobar(meta.icono && (await ctx.request.get(meta.icono)).ok(), `app en iPhone: el ícono (${meta.icono}) no está`);
  await sinDesborde(p, 'app en iPhone');
  await ctx.close();
}

async function recorridoDemo(navegador, base) {
  console.log('• Demo 360°: todas las pantallas');
  const ctx = await navegador.newContext(TELEFONO);
  const p = await ctx.newPage();
  vigilar(p, 'demo');
  const audios = new Set();
  p.on('response', (r) => { if (/\/audio\/.+\.mp3(\?|$)/.test(r.url()) && r.status() < 400) audios.add(r.url().split('/').pop().split('?')[0]); });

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

  for (const ruta of ['#/vera', '#/vera/leg_demo_choque', '#/directorio', '#/profesionales', '#/aprender', '#/experto', '#/mas', '#/vehiculos', '#/privacidad', '#/sos', '#/mis-datos', '#/siniestro/leg_demo_estacionado']) {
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

  // Ayuda inmediata: 911, seguro del vehículo, aviso al contacto, tarjeta de datos y mapa cercano.
  await irA(p, '#/inicio');
  comprobar(await p.locator('.rapidos > *').count() === 4, 'inicio: faltan los cuatro accesos de ayuda inmediata');
  comprobar(await p.locator('#rapido-911').getAttribute('href') === 'tel:911', 'inicio: el acceso al 911 no llama al 911');
  comprobar(await p.locator('[data-vence="seguro:veh_demo_1"]').count() === 1, 'inicio: no avisa que el seguro de la demo vence en tres semanas');
  comprobar(await p.locator('.preparate').count() === 1, 'inicio: falta la lista de preparación');
  await p.click('#rapido-seguro');
  await p.waitForSelector('.hoja .tarjeta.seguro');
  comprobar(await p.locator('.hoja .tarjeta.seguro').count() === 2, 'mi seguro: tiene que mostrar el seguro de cada vehículo');
  comprobar(await p.locator('.hoja a[href^="tel:"]').count() === 0, 'mi seguro: en la demo (aseguradoras inventadas) ningún botón puede llamar a un teléfono');
  await p.locator('.hoja [data-simulada]').first().click();
  await p.waitForFunction(() => /Demo/.test(document.querySelector('#toast')?.textContent ?? ''));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('.velo'));
  comprobar(true, 'la hoja se cierra con Escape');
  await p.click('[data-avisar-contacto]');
  await p.waitForFunction(() => /Martín/.test(document.querySelector('#toast')?.textContent ?? ''));

  await irA(p, '#/legajos');
  comprobar(await p.locator('#barra a[href="#/sos"]').count() === 1, 'barra: fuera del inicio tiene que estar el acceso a Emergencia');
  await irA(p, '#/sos');
  comprobar(await p.locator('#llamar-911').getAttribute('href') === 'tel:911', 'emergencia: el botón principal no llama al 911');
  const cerca = await p.locator('.cerca a').evaluateAll((l) => l.map((a) => a.href));
  comprobar(cerca.length === 6 && cerca.every((u) => u.startsWith('https://www.google.com/maps/search/?api=1&query=')), 'emergencia: los accesos al mapa cercano están mal armados');
  comprobar(await p.locator('a[href="tel:*288"]').count() === 1, 'emergencia: falta el auxilio en ruta *288');
  await p.click('#btn-tarjeta');
  await p.locator('.hoja [data-v="0"]').click();
  await p.waitForSelector('.tarjeta-datos');
  const tarjeta = await p.locator('.tarjeta-datos').innerText();
  comprobar(tarjeta.includes('SDM 1001') && tarjeta.includes('DP-448120') && tarjeta.includes('Lucía Fernández'), 'tarjeta de datos: faltan el vehículo, la póliza o el nombre');
  comprobar(!tarjeta.includes('@'), 'tarjeta de datos: no puede mostrar el mail');
  await p.locator('.hoja-cerrar').click();

  // Plazos al calendario y aviso redactado para la aseguradora.
  await irA(p, '#/legajo/leg_demo_estacionado/plazos');
  const [ics] = await Promise.all([p.waitForEvent('download'), p.locator('[data-cal]').first().click()]);
  const textoIcs = await readFile(await ics.path(), 'utf8');
  comprobar(ics.suggestedFilename().endsWith('.ics') && textoIcs.startsWith('BEGIN:VCALENDAR') && textoIcs.includes('BEGIN:VALARM') && /SUMMARY:Vence: .*MVT-/.test(textoIcs), 'calendario: el recordatorio del plazo no es un .ics válido');
  const [icsTodos] = await Promise.all([p.waitForEvent('download'), p.click('#btn-cal-todos')]);
  comprobar(((await readFile(await icsTodos.path(), 'utf8')).match(/BEGIN:VEVENT/g) ?? []).length >= 2, 'calendario: «todos los plazos» no trae todos');
  await irA(p, '#/legajo/leg_demo_choque/resumen');
  await p.click('#btn-aviso');
  await p.waitForSelector('.texto-aviso');
  const aviso = await p.locator('.texto-aviso').innerText();
  comprobar(aviso.includes('DP-448120') && aviso.includes('SDM 3040') && aviso.includes('Av. Italia y Comercio'), 'aviso a la aseguradora: no trae la póliza, el otro vehículo o el lugar');
  await p.locator('.hoja-cerrar').click();
  // Los contactos de los profesionales son reales: lo que se les manda desde la demo dice que es una demo.
  await p.click('#btn-abogado');
  const alAbogado = await p.locator('.hoja pre').textContent();
  comprobar(/DEMOSTRACIÓN/.test(alAbogado.split('\n').slice(0, 3).join(' ')), 'demo: el resumen que se le manda al abogado no avisa que es de demostración');
  comprobar(await p.locator('[data-canal="WhatsApp"]').isEnabled(), 'demo: el WhatsApp publicado del abogado no se ofrece');
  await p.locator('.hoja-cerrar').click();
  await irA(p, '#/profesionales');
  const [consulta] = await Promise.all([p.context().waitForEvent('page'), p.locator('[data-consulta="abogado"]').click()]);
  // WhatsApp redirige el enlace y escribe los espacios como «+».
  const aConsulta = decodeURIComponent(consulta.url().replace(/\+/g, ' '));
  await consulta.close();
  comprobar(/(wa\.me\/|phone=)59898508418/.test(aConsulta) && /demo de MV Tránsito/.test(aConsulta) && !/soy /.test(aConsulta), `demo: la consulta sin legajo no avisa que es de la demo (${aConsulta.slice(0, 90)})`);
  await irA(p, '#/vera');
  await p.fill('#texto', 'necesito una grúa, estoy en la ruta');
  await p.click('#btn-enviar');
  await p.waitForFunction(() => /\*288/.test(document.querySelector('#conversacion .msj.vera:last-of-type')?.textContent ?? ''));
  comprobar(true, 'Vera responde por la grúa con el *288');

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
  p.on('response', (r) => { if (/\/audio\/.+\.mp3(\?|$)/.test(r.url()) && r.status() < 400) audios.add(r.url().split('/').pop().split('?')[0]); });

  // 1. Cuenta con un mail cualquiera (no hace falta que sea de Gmail), pero bien escrito
  await p.goto(`${base}/app/`);
  await p.click('#btn-google');
  await p.fill('#f-cuenta [name=nombre]', 'Ana Prueba');
  await p.fill('#f-cuenta [name=email]', 'ana.prueba@hotmail');
  await p.click('#f-cuenta button[type=submit]');
  comprobar(await p.locator('#f-cuenta').isVisible(), 'cuenta: aceptó un mail incompleto');
  await p.fill('#f-cuenta [name=email]', 'ana.prueba@hotmail.com');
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

  // 3b. Con una aseguradora real, su teléfono de siniestros queda a un toque; y los datos propios.
  comprobar(await p.locator('.tarjeta.vehiculo a[data-seguro="siniestros"]').getAttribute('href') === 'tel:1994', 'vehículos: BSE tiene que llamar al 1994');
  await irA(p, '#/sos');
  comprobar(await p.locator('.tarjeta.seguro a[data-seguro="siniestros"]').getAttribute('href') === 'tel:1994', 'emergencia: el seguro del vehículo no llama a su central de siniestros');
  comprobar((await p.locator('.tarjeta.seguro a[data-seguro="whatsapp"]').getAttribute('href') ?? '').startsWith('https://wa.me/598'), 'emergencia: falta el WhatsApp de la aseguradora');
  await irA(p, '#/inicio');
  comprobar(/contacto de confianza|celular/i.test(await p.locator('.preparate').innerText()), 'inicio: la lista de preparación no pide lo que falta');
  await irA(p, '#/mis-datos');
  await p.fill('[name=telefono]', '099 555 444');
  await p.fill('[name=contactoNombre]', 'Luis Prueba');
  await p.fill('[name=contactoWhatsapp]', '123');
  await p.click('#f-datos button[type=submit]');
  await p.waitForFunction(() => /Revisá el WhatsApp/.test(document.querySelector('#toast')?.textContent ?? ''));
  await p.fill('[name=contactoWhatsapp]', '098 222 333');
  const enDias = (n) => { const f = new Date(Date.now() + n * 86400000); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`; };
  await p.fill('[name=libretaVence]', enDias(10));
  await p.click('#f-datos button[type=submit]');
  await p.waitForFunction(() => /guardados/.test(document.querySelector('#toast')?.textContent ?? ''));
  await irA(p, '#/inicio');
  comprobar(await p.locator('.preparate').count() === 0, 'inicio: con todo cargado la lista de preparación tiene que desaparecer');
  comprobar(await p.locator('[data-vence="libreta"]').count() === 1, 'inicio: no avisa que la libreta vence en 10 días');
  const [avisoWsp] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-avisar-contacto]')]);
  const urlAviso = decodeURIComponent(avisoWsp.url());
  await avisoWsp.close();
  comprobar(urlAviso.includes('59898222333') && urlAviso.includes('maps.google.com/?q=-34.9011,-56.1645') && urlAviso.includes('Ana Prueba'), `aviso al contacto: falta el número, el mapa o el nombre (${urlAviso.slice(0, 120)})`);
  await irA(p, '#/sos');
  await p.click('#btn-tarjeta');
  await p.waitForSelector('.tarjeta-datos');
  const miTarjeta = await p.locator('.tarjeta-datos').innerText();
  comprobar(miTarjeta.includes('099 555 444') && miTarjeta.includes('SBX 4455') && miTarjeta.includes('BSE-778899') && !miTarjeta.includes('@'), 'tarjeta de datos: no usa el celular, el vehículo y la póliza cargados');
  await p.locator('.hoja-cerrar').click();

  // 4. Siniestro guiado, paso a paso
  await irA(p, '#/inicio');
  await p.click('#btn-sos');
  await p.waitForSelector('[data-paso="heridos"]');
  const paso = (id) => p.waitForSelector(`[data-paso="${id}"]`);
  // La guía ignora un segundo toque pegado al primero (ver más abajo): acá se espera como una persona.
  const seguir = async () => { await p.waitForTimeout(450); await p.click('#btn-seguir'); };
  const hechoGuardado = () => p.evaluate(() => new Promise((ok) => {
    const pedido = indexedDB.open('mv-transito');
    pedido.onsuccess = () => { const t = pedido.result.transaction('legajos').objectStore('legajos').getAll(); t.onsuccess = () => ok(t.result.at(-1)); };
  }));

  await p.click('#btn-seguir'); // sin contestar no deja seguir
  comprobar(await p.locator('[data-paso="heridos"]').count() === 1, 'guía: dejó pasar el paso de heridos sin respuesta');
  await p.click('[data-heridos="no"]');
  await seguir(); await paso('seguridad');
  // Doble toque en "Seguir": avanza un paso, no dos.
  await p.waitForTimeout(450);
  await p.evaluate(() => { const b = document.querySelector('#btn-seguir'); b.click(); b.click(); });
  await paso('tipo');
  await p.waitForTimeout(500);
  comprobar(await p.locator('[data-paso="tipo"]').count() === 1, 'guía: un doble toque en Seguir salteó un paso');
  // A pie no se va en el auto: la guía pregunta y el legajo queda sin vehículo. Después se vuelve a elegir moto.
  await p.click('[data-tipo="peaton"]');
  await p.waitForSelector('.hoja [data-no]');
  await p.click('.hoja [data-no]');
  await paso('lugar');
  comprobar((await hechoGuardado()).vehiculo === null, 'guía: iba a pie y el legajo quedó con su auto y su póliza');
  await p.waitForTimeout(450);
  await p.click('#btn-atras'); await paso('tipo');
  await p.waitForTimeout(450);
  // Corrige el tipo a moto: como el auto se había sacado, la guía pregunta en qué vehículo iba.
  await p.click('[data-tipo="moto"]');
  await p.waitForSelector('.hoja [data-opcion="0"]');
  await p.click('.hoja [data-opcion="0"]');
  await paso('lugar');
  comprobar((await hechoGuardado()).vehiculo?.matricula === 'SBX 4455', 'guía: al corregir el tipo no volvió a poner el vehículo elegido');
  await p.click('#btn-ubicacion');
  await p.waitForFunction(() => /Ubicación tomada/.test(document.querySelector('#btn-ubicacion')?.textContent ?? ''));
  await p.fill('#lugar-texto', 'Bv. Artigas y Av. Italia, Montevideo');
  // Lo escrito se guarda solo: se sale con la flecha sin tocar "Seguir" y al volver sigue ahí.
  await p.waitForTimeout(900);
  comprobar((await hechoGuardado()).hecho.lugar.texto === 'Bv. Artigas y Av. Italia, Montevideo', 'guía: el lugar escrito no se guardó solo');
  await p.fill('#lugar-texto', 'Bv. Artigas y Av. Italia');
  await p.click('.barra .atras');
  await p.waitForSelector('#btn-sos');
  comprobar((await hechoGuardado()).hecho.lugar.texto === 'Bv. Artigas y Av. Italia', 'guía: al salir con la flecha se perdió lo escrito');
  await p.click('#btn-sos');
  await paso('lugar');
  comprobar(await p.inputValue('#lugar-texto') === 'Bv. Artigas y Av. Italia', 'guía: al volver no retomó el paso con lo escrito');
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
  // Tocar una foto la muestra; no la borra. Quitarla pide confirmación.
  await p.locator('#guia .foto').first().click();
  await p.waitForSelector('.visor[role="dialog"]');
  comprobar(await p.evaluate(() => document.activeElement?.closest('.visor') !== null), 'visor: el foco no quedó dentro de la foto abierta');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.visor', { state: 'detached' });
  comprobar(await p.locator('#guia .foto').count() === 4, 'guía: tocar una foto la borró');
  await p.locator('#guia .foto').first().click();
  await p.click('.visor [data-accion="0"]');
  await p.waitForSelector('.hoja [data-no]');
  await p.click('.hoja [data-no]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.visor', { state: 'detached' });
  comprobar(await p.locator('#guia .foto').count() === 4, 'guía: decir que no a quitar la foto igual la quitó');
  await sinDesborde(p, 'guía · fotos');
  await captura(p, 'guia-fotos');
  await seguir(); await paso('tercero');
  await p.fill('#f-tercero [name=nombre]', 'Carlos Ejemplo');
  await p.fill('#f-tercero [name=matricula]', 'sbt 4321');
  await p.fill('#f-tercero [name=aseguradora]', 'SURA');
  await seguir(); await paso('testigos');
  comprobar((await hechoGuardado()).terceros.length === 1, 'guía: el tercero escrito se guardó más de una vez o ninguna');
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
  await p.waitForTimeout(450);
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
  await p.waitForFunction(() => /Anotado en el legajo/.test(document.querySelector('#toast')?.textContent ?? ''));
  await irA(p, `#/legajo/${idLegajo}/partes`);
  const partesConChat = await textoDe(p);
  comprobar(partesConChat.includes('SBU 9988'), 'Vera: el dato anotado desde el chat no llegó al legajo');
  comprobar(partesConChat.includes('SBT 4321'), 'Vera: la matrícula nueva pisó la del tercero que ya estaba');
  // "Sí" con tilde también confirma el anotado.
  await irA(p, `#/vera/${idLegajo}`);
  await p.fill('#texto', 'El teléfono del otro conductor es 094 123 987');
  await p.click('#btn-enviar');
  await p.waitForSelector('[data-anotar]');
  await p.fill('#texto', 'Sí, anotalo');
  await p.click('#btn-enviar');
  // Termina cuando el último mensaje es el de Vera confirmando, después del "Sí" de la persona.
  await p.waitForFunction(() => { const ms = [...document.querySelectorAll('#conversacion .msj')]; const u = ms.at(-1); return ms.at(-2)?.textContent.includes('Sí, anotalo') && u?.classList.contains('vera') && /lo anoté en el legajo/.test(u.textContent); });
  await irA(p, `#/legajo/${idLegajo}/partes`);
  comprobar((await textoDe(p)).includes('094 123 987'), 'Vera: escribir "Sí, anotalo" no anotó el dato');
  // Quitar un tercero pide confirmación.
  await p.locator('[data-quitar-tercero]').first().click();
  await p.waitForSelector('.hoja [data-no]');
  await p.click('.hoja [data-no]');
  comprobar(await p.locator('[data-quitar-tercero]').count() === 2, 'partes: decir que no a quitar un tercero igual lo quitó');
  // La documentación a la aseguradora se puede marcar como entregada.
  await irA(p, `#/legajo/${idLegajo}/plazos`);
  await p.click('[data-documentacion="si"]');
  await p.waitForSelector('[data-documentacion="no"]');

  // 7. Derivación al abogado por WhatsApp
  await irA(p, `#/legajo/${idLegajo}/resumen`);
  await p.click('#btn-abogado');
  const [emergente] = await Promise.all([ctx.waitForEvent('page'), p.click('[data-canal="WhatsApp"]')]);
  const destino = emergente.url();
  await emergente.close();
  comprobar(/59899111222/.test(destino) && /MVT-/.test(decodeURIComponent(destino)), `derivación: el enlace de WhatsApp no lleva el número o el legajo (${destino.slice(0, 90)})`);
  await irA(p, `#/legajo/${idLegajo}/bitacora`);
  comprobar(/abogado/i.test(await textoDe(p)), 'derivación: no quedó anotada en la bitácora');
  // El escribano trae su WhatsApp publicado y en el equipo se le cargó un mail: valen los dos.
  await irA(p, `#/legajo/${idLegajo}/resumen`);
  await p.click('#btn-escribano');
  comprobar(await p.locator('[data-canal="WhatsApp"]').isEnabled() && await p.locator('[data-canal="Mail"]').isEnabled(), 'derivación: los canales del escribano no reflejan lo configurado');
  const alEscribano = await p.locator('.hoja pre').textContent();
  comprobar(/MVT-/.test(alEscribano) && !/DEMOSTRACIÓN/.test(alEscribano), 'derivación: un caso real salió marcado como demo (o el resumen vino vacío)');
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

  // 10. Cerrar sesión, probar la demo y salir de ella NO toca los datos de la persona.
  const salirDeLaCuenta = async () => {
    await irA(p, '#/mas');
    await p.click('#btn-salir');
    if (await p.locator('.hoja [data-si]').count()) await p.click('.hoja [data-si]');
    await p.waitForSelector('#btn-demo');
  };
  const entrarCon = async (nombre, mail) => {
    await p.click('#btn-google');
    await p.fill('#f-cuenta [name=nombre]', nombre);
    await p.fill('#f-cuenta [name=email]', mail);
    await p.click('#f-cuenta button[type=submit]');
    await p.waitForSelector('#btn-sos');
  };
  await salirDeLaCuenta();
  await p.click('#btn-demo');
  await p.waitForSelector('#btn-sos', { timeout: 20000 });
  await irA(p, '#/legajos');
  comprobar(await p.locator('#vista a.tarjeta').count() > 3, 'demo: no cargó sus casos');
  await p.evaluate((h) => { location.hash = h; }, `#/legajo/${idLegajo}`);
  await p.waitForFunction(() => location.hash === '#/legajos');
  comprobar(true, 'demo: el legajo de la persona no está entre los de demostración');
  await salirDeLaCuenta();
  await entrarCon('Ana Prueba', 'ana.prueba@hotmail.com');
  await irA(p, '#/legajos');
  comprobar(await p.locator('#vista a.tarjeta').count() === 1, 'demo: entrar y salir de la demo borró el legajo de la persona');
  await irA(p, `#/legajo/${idLegajo}/evidencia`);
  comprobar(await p.locator('#legajo .foto').count() === 4 && await p.evaluate(() => [...document.querySelectorAll('#legajo .foto img')].every((i) => i.naturalWidth > 0)), 'demo: entrar y salir de la demo borró las fotos de la persona');
  await irA(p, '#/vehiculos');
  comprobar((await textoDe(p)).includes('SBX 4455'), 'demo: entrar y salir de la demo borró el vehículo de la persona');
  await irA(p, '#/mis-datos');
  comprobar(await p.inputValue('[name=contactoNombre]') === 'Luis Prueba', 'cuenta: al volver a entrar se perdió el contacto de confianza');
  await irA(p, '#/profesionales');
  comprobar(!(await textoDe(p)).includes('Falta cargar su WhatsApp o su mail') || (await p.locator('.aviso.cuidado').count()) < 2, 'demo: entrar y salir de la demo borró los contactos de los profesionales');

  // 11. Otra persona en el mismo equipo no ve nada de la anterior.
  await salirDeLaCuenta();
  await entrarCon('Otra Persona', 'otra.persona@gmail.com');
  await irA(p, '#/legajos');
  comprobar(await p.locator('#vista a.tarjeta').count() === 0, 'cuentas: otra cuenta ve los legajos de la anterior');
  await irA(p, '#/vehiculos');
  comprobar(!(await textoDe(p)).includes('SBX 4455'), 'cuentas: otra cuenta ve los vehículos de la anterior');
  await ctx.close();
  return { rutaDatos, idLegajo };
}

// En un teléfono angosto (320 px) nada puede desbordar ni quedar sin nombre para un lector de pantalla.
async function recorridoPantallaChica(navegador, base) {
  console.log('• Teléfono chico (320 px): desbordes, nombres accesibles y tamaño de lo que se toca');
  const ctx = await navegador.newContext({ ...TELEFONO, viewport: { width: 320, height: 640 } });
  const p = await ctx.newPage();
  vigilar(p, 'pantalla chica');
  await p.goto(`${base}/app/`);
  await p.waitForSelector('#btn-demo');
  await sinDesborde(p, 'bienvenida a 320 px');
  await p.click('#btn-demo');
  await p.waitForSelector('#btn-sos', { timeout: 20000 });
  const rutas = ['#/inicio', '#/sos', '#/mis-datos', '#/vehiculos', '#/legajos', '#/directorio', '#/vera', '#/profesionales', '#/aprender', '#/aprender/choque', '#/mas', '#/privacidad',
    '#/siniestro/leg_demo_estacionado', ...['resumen', 'evidencia', 'partes', 'plazos', 'bitacora', 'profesional'].map((t) => `#/legajo/leg_demo_cadena/${t}`)];
  for (const ruta of rutas) {
    await irA(p, ruta);   // irA ya controla el desborde a lo ancho
    const problemas = await p.evaluate(() => {
      const aLaVista = (e) => { if (e.closest('details:not([open])') && !e.closest('summary')) return false; const k = e.getBoundingClientRect(); return k.width > 0 && k.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const nombre = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || '').trim();
      const sale = [];
      for (const e of document.querySelectorAll('#app a, #app button')) {
        if (!aLaVista(e)) continue;
        if (!nombre(e)) sale.push(`sin nombre: ${e.outerHTML.slice(0, 70)}`);
        const k = e.getBoundingClientRect();
        const enTexto = e.tagName === 'A' && !e.classList.contains('btn') && !e.classList.contains('chip') && e.closest('p, small, li, pre, .aviso, .dato');
        if (!enTexto && (k.width < 40 || k.height < 40)) sale.push(`muy chico para el dedo (${Math.round(k.width)}×${Math.round(k.height)}): ${nombre(e).slice(0, 30)}`);
      }
      for (const e of document.querySelectorAll('#app input, #app select, #app textarea')) {
        if (!aLaVista(e)) continue;
        if (!(e.closest('label')?.innerText?.trim() || e.getAttribute('aria-label'))) sale.push(`campo sin rótulo: ${e.name || e.id}`);
      }
      return sale;
    });
    comprobar(problemas.length === 0, `${ruta} a 320 px: ${problemas.slice(0, 3).join(' · ')}`);
  }
  // Cada teléfono trae su fuente y algunas son bastante más anchas que la de diseño. La máquina del CI usa
  // otra que esta: lo que acá entraba justo, allá se salía. Otra vuelta con una fuente ancha forzada.
  await p.addStyleTag({ content: ':root { --sans: "DejaVu Sans", Verdana, "Liberation Sans", sans-serif !important; }' });
  for (const ruta of rutas) {
    await p.evaluate((h) => { location.hash = h; }, ruta);
    await p.waitForFunction((h) => location.hash === h && document.querySelector('#vista')?.children.length > 0, ruta);
    await quieta(p);
    await sinDesborde(p, `${ruta} a 320 px con fuente ancha`);
  }
  await ctx.close();
}

// Sin señal: después de abrir la app una vez, todo tiene que abrir, también las pantallas que nunca se vieron.
async function recorridoSinSenal(navegador, base) {
  console.log('• Sin señal: la app, la guía y la voz abren desde la copia del teléfono');
  const ctx = await navegador.newContext(TELEFONO);
  const p = await ctx.newPage();
  vigilar(p, 'sin señal');
  await p.goto(`${base}/app/`);
  await p.waitForSelector('#btn-demo');
  // La copia se arma sola en la primera visita: código al instalarse, audios enseguida después.
  await p.evaluate(() => navigator.serviceWorker.ready);
  // Se consulta en un bucle: waitForFunction toma una promesa como "cumplido" sin esperar su resultado.
  const copiaLista = () => p.evaluate(async () => {
    const claves = await caches.keys();
    if (!claves.length || !navigator.serviceWorker.controller) return false;
    const copia = await caches.open(claves[0]);
    const guardados = (await copia.keys()).map((r) => r.url);
    const frases = Object.keys(await (await fetch('audio/manifest.json')).json()).length;
    return guardados.some((u) => u.includes('/js/vistas/guia.js')) && guardados.filter((u) => u.includes('.mp3')).length === frases;
  });
  const limite = Date.now() + 60000;
  let lista = false;
  while (!lista && Date.now() < limite) { lista = await copiaLista(); if (!lista) await p.waitForTimeout(500); }
  comprobar(lista, 'sin señal: la app no terminó de guardar su copia (código y audios) en un minuto');

  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('#btn-google');
  await p.click('#btn-google');
  await p.fill('#f-cuenta [name=nombre]', 'Sin Señal');
  await p.fill('#f-cuenta [name=email]', 'sin.senal@gmail.com');
  await p.click('#f-cuenta button[type=submit]');
  await p.waitForSelector('#btn-sos');
  await p.click('#btn-sos');
  await p.waitForSelector('[data-paso="heridos"]');
  comprobar(true, 'sin señal: la guía abre');
  for (const ruta of ['#/sos', '#/directorio', '#/vera', '#/legajos', '#/vehiculos', '#/mis-datos', '#/aprender/choque', '#/profesionales', '#/mas', '#/privacidad']) await irA(p, ruta);
  // La voz: el reproductor pide el audio por tramos y la copia tiene que contestarlos.
  const tramo = await p.evaluate(async () => {
    const manifiesto = await (await fetch('audio/manifest.json')).json();
    const r = await fetch(`audio/paso_heridos.mp3?v=${manifiesto.paso_heridos.archivo ?? manifiesto.paso_heridos.hash}`, { headers: { Range: 'bytes=0-99' } });
    return { estado: r.status, bytes: (await r.arrayBuffer()).byteLength, rango: r.headers.get('content-range') };
  });
  comprobar(tramo.estado === 206 && tramo.bytes === 100 && /^bytes 0-99\/\d+$/.test(tramo.rango ?? ''), `sin señal: el audio de la voz no sale de la copia (${JSON.stringify(tramo)})`);
  const suena = await p.evaluate(() => new Promise((ok) => {
    fetch('audio/manifest.json').then((r) => r.json()).then((m) => {
      const a = new Audio(`audio/paso_heridos.mp3?v=${m.paso_heridos.archivo ?? m.paso_heridos.hash}`);
      a.addEventListener('loadedmetadata', () => ok(a.duration > 1));
      a.addEventListener('error', () => ok(false));
      setTimeout(() => ok(false), 8000);
    });
  }));
  comprobar(suena, 'sin señal: el reproductor no pudo abrir el audio grabado');
  await ctx.setOffline(false);
  await ctx.close();
}

// Un enlace de la landing a una pantalla de consulta abre sin pedir cuenta; y lo que pide cuenta, vuelve a donde iba.
async function recorridoEnlaces(navegador, base) {
  console.log('• Enlaces desde la landing: consulta sin cuenta y destino recordado');
  const ctx = await navegador.newContext(TELEFONO);
  const p = await ctx.newPage();
  vigilar(p, 'enlaces');
  await p.goto(`${base}/app/#/directorio`);
  await p.waitForFunction(() => /911/.test(document.querySelector('#vista')?.innerText ?? ''));
  comprobar(await p.evaluate(() => location.hash) === '#/directorio', 'enlaces: el directorio de emergencias pidió una cuenta');
  comprobar(await p.locator('#btn-entrar').count() === 1, 'enlaces: sin cuenta no hay un botón para entrar');
  await irA(p, '#/aprender/choque');
  comprobar(/Choque/.test(await textoDe(p)), 'enlaces: la guía de un caso pidió una cuenta');
  await p.evaluate(() => { location.hash = '#/vehiculos'; });
  await p.waitForSelector('#btn-google');
  await p.click('#btn-google');
  await p.fill('#f-cuenta [name=nombre]', 'Lucía Enlace');
  await p.fill('#f-cuenta [name=email]', 'lucia.enlace@gmail.com');
  await p.click('#f-cuenta button[type=submit]');
  await p.waitForFunction(() => location.hash === '#/vehiculos');
  comprobar(true, 'enlaces: después de entrar vuelve a la pantalla pedida');
  // Un nombre de aseguradora genérico no trae el teléfono de otra.
  await p.click('#btn-nuevo');
  await p.fill('#f-veh [name=marca]', 'Fiat');
  await p.fill('#f-veh [name=modelo]', 'Uno');
  await p.fill('#f-veh [name=anio]', '2015');
  await p.fill('#f-veh [name=matricula]', 'saa 1111');
  await p.selectOption('#f-veh [name=aseguradora]', '__otra');
  await p.fill('#f-veh [name=aseguradoraOtra]', 'Seguros');
  await p.fill('#f-veh [name=poliza]', 'X-1');
  await p.click('#f-veh button[type=submit]');
  await p.waitForSelector('[data-editar]');
  comprobar(await p.locator('.tarjeta.vehiculo a[href^="tel:"], .tarjeta.vehiculo a[href*="wa.me"]').count() === 0, 'vehículos: una aseguradora "Seguros" muestra el teléfono de otra compañía');
  await ctx.close();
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
  await recorridoPantallaChica(navegador, base);
  const cliente = await recorridoCliente(navegador, base, carpeta);
  await recorridoProfesional(navegador, base, carpeta, cliente);
  await recorridoSinSenal(navegador, base);
  await recorridoEnlaces(navegador, base);
} catch (error) {
  // La segunda línea del error de Playwright dice qué elemento se estaba esperando: sin eso no se sabe dónde fue.
  fallas.push(`el recorrido se cortó: ${error.message.split('\n').slice(0, 3).map((l) => l.trim()).filter(Boolean).join(' · ')}`);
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

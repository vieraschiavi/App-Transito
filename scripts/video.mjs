// Graba el video de la landing: recorre la demo 360° en un teléfono (Chromium) mientras Vera narra.
//
// El guion vive en web/app/core/demo_guion.js: qué se dice y qué se ve en cada escena. La narración
// se sintetiza con la misma voz uruguaya de la app (scripts/generar_voz.py) y cada escena dura lo
// que dura su audio: no hay tiempos puestos a ojo que se desfasen cuando cambia un texto.
//
// Requisitos (herramientas de generación, no dependencias de la app): playwright, ffmpeg y, para la
// voz, la clave de Azure en AZURE_SPEECH_KEY o Piper con MVT_VOZ_MOTOR=piper (ver generar_voz.py).
// PYTHON elige el intérprete.
//
// Uso: node scripts/video.mjs            graba la voz que haya cambiado y el video
//      node scripts/video.mjs --sin-voz  usa la narración ya grabada en scripts/.video_audio/

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidor } from './servir.mjs';
import { GUION_VIDEO } from '../web/app/core/demo_guion.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const RAIZ = join(AQUI, '..');
const AUDIO = join(AQUI, '.video_audio');
const SALIDA = join(RAIZ, 'web', 'app', 'video');
const NOMBRE = 'mv-transito-demo';

const PANTALLA = { width: 400, height: 876 };   // la proporción del teléfono dibujado en la landing
const ESCALA = 2;                               // se graba al doble para que el texto salga nítido (ver PREPARAR)
const ANCHO_FINAL = 720;
const RESPIRO_MS = 450;                         // silencio entre una escena y la siguiente
const COLA_MS = 900;                            // imagen quieta al final
const ESCENA_PORTADA = 'evidencia';             // de dónde sale la imagen fija (póster)
const PORTADA_A_LOS_MS = 3200;
const TIPEO_MS = 45;

const correr = (cmd, args, opciones = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], ...opciones });

// Chromium graba en píxeles CSS: con deviceScaleFactor el video sale chico dentro de un marco gris.
// Por eso la ventana mide el doble y la página se amplía con zoom: mismo diseño de teléfono, texto nítido.
// De paso se marca dónde se toca: sin el dedo a la vista, la pantalla parece cambiar sola.
const PREPARAR = `
  window.addEventListener('DOMContentLoaded', () => {
    const estilo = document.createElement('style');
    estilo.textContent = 'html{zoom:${ESCALA}} body{background:var(--fondo)!important;padding:0!important}' +
      '#app{border-radius:0!important;box-shadow:none!important}' +
      '.toque-video{position:fixed;z-index:99999;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
      'background:rgba(245,181,60,.38);border:2px solid rgba(255,255,255,.85);pointer-events:none;animation:toque-video .55s ease-out forwards}' +
      '@keyframes toque-video{from{transform:scale(.35);opacity:1}to{transform:scale(1.25);opacity:0}}';
    document.head.append(estilo);
    window.addEventListener('pointerdown', (e) => {
      const punto = document.createElement('div');
      punto.className = 'toque-video';
      punto.style.left = e.clientX / ${ESCALA} + 'px'; punto.style.top = e.clientY / ${ESCALA} + 'px';
      document.body.append(punto);
      setTimeout(() => punto.remove(), 600);
    }, true);
  });`;

async function ejecutar(pagina, paso) {
  if (paso.esperar) return pagina.waitForTimeout(paso.esperar);
  if (paso.ir) {
    await pagina.evaluate((h) => { location.hash = h; }, paso.ir);
    return pagina.waitForFunction((h) => location.hash === h && document.querySelector('#vista')?.children.length > 0, paso.ir);
  }
  if (paso.tocar) return pagina.locator(paso.tocar).first().click();
  if (paso.escribir) return pagina.locator(paso.escribir[0]).pressSequentially(paso.escribir[1], { delay: TIPEO_MS });
  if (paso.bajar) {
    return pagina.evaluate((fraccion) => {
      const zona = [document.querySelector('#vista'), document.scrollingElement].find((e) => e && e.scrollHeight > e.clientHeight + 4);
      zona?.scrollBy({ top: zona.clientHeight * fraccion, behavior: 'smooth' });
    }, paso.bajar);
  }
  throw new Error(`Paso de guion desconocido: ${JSON.stringify(paso)}`);
}

async function grabar(url, duraciones) {
  const carpeta = await mkdtemp(join(tmpdir(), 'mvt-video-'));
  const navegador = await chromium.launch();
  const ventana = { width: PANTALLA.width * ESCALA, height: PANTALLA.height * ESCALA };
  const contexto = await navegador.newContext({
    viewport: ventana, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block', reducedMotion: 'no-preference',
    recordVideo: { dir: carpeta, size: ventana },
  });
  await contexto.addInitScript(PREPARAR);
  // La app habla sola al entrar a algunas pantallas; el video lleva su propia narración.
  await contexto.addInitScript(() => { window.HTMLMediaElement.prototype.play = () => Promise.resolve(); window.speechSynthesis?.cancel(); });

  const inicio = Date.now();
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', (e) => errores.push(e.message));
  await pagina.goto(`${url}/app/`);
  await pagina.waitForSelector('#btn-demo');
  await pagina.waitForTimeout(700);

  const marcas = [];
  for (const escena of GUION_VIDEO) {
    const desde = Date.now();
    marcas.push({ id: escena.id, ms: desde - inicio });
    for (const paso of escena.pasos) await ejecutar(pagina, paso);
    const falta = duraciones[escena.id] * 1000 + RESPIRO_MS - (Date.now() - desde);
    if (falta < -400) console.warn(`  ojo: «${escena.id}» tarda ${Math.round(-falta)} ms más que su narración`);
    if (falta > 0) await pagina.waitForTimeout(falta);
  }
  await pagina.waitForTimeout(COLA_MS);
  const fin = Date.now() - inicio;
  await contexto.close();
  await navegador.close();
  if (errores.length) throw new Error(`La app tiró errores durante la grabación:\n${errores.join('\n')}`);
  const webm = (await readdir(carpeta)).find((f) => f.endsWith('.webm'));
  return { webm: join(carpeta, webm), marcas, fin };
}

async function main() {
  if (!GUION_VIDEO.length) throw new Error('El guion del video está vacío (web/app/core/demo_guion.js).');
  if (!process.argv.includes('--sin-voz')) {
    correr(process.execPath, [join(AQUI, 'exportar_guion_voz.mjs')]);
    correr(process.env.PYTHON ?? 'python3', [join(AQUI, 'generar_voz.py')]);
  }
  const manifiesto = JSON.parse(await readFile(join(AUDIO, 'manifest.json'), 'utf8'));
  const duraciones = Object.fromEntries(GUION_VIDEO.map((e) => {
    const grabado = manifiesto[`video_${e.id}`];
    if (!grabado) throw new Error(`Falta la narración de «${e.id}». Corré sin --sin-voz.`);
    return [e.id, grabado.seg];
  }));

  const servidor = crearServidor();
  await new Promise((listo) => servidor.listen(0, listo));
  let toma;
  try {
    toma = await grabar(`http://localhost:${servidor.address().port}`, duraciones);
  } finally {
    servidor.close();
  }

  // El video arranca en la primera escena (lo anterior es la carga de la página); cada narración
  // entra en el instante en que empezó su escena.
  const corte = Math.max(0, toma.marcas[0].ms - 150);
  const dura = (toma.fin - corte) / 1000;
  await mkdir(SALIDA, { recursive: true });
  const mp4 = join(SALIDA, `${NOMBRE}.mp4`);
  const entradas = GUION_VIDEO.flatMap((e) => ['-i', join(AUDIO, `video_${e.id}.mp3`)]);
  const retardos = toma.marcas.map((m, i) => `[${i + 1}:a]adelay=${m.ms - corte}:all=1[a${i}]`).join(';');
  const mezcla = `${toma.marcas.map((_, i) => `[a${i}]`).join('')}amix=inputs=${toma.marcas.length}:normalize=0,apad[voz]`;
  correr('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (corte / 1000).toFixed(3), '-i', toma.webm, ...entradas,
    '-filter_complex', `[0:v]fps=30,scale=${ANCHO_FINAL}:-2:flags=lanczos,format=yuv420p[v];${retardos};${mezcla}`,
    '-map', '[v]', '-map', '[voz]', '-t', dura.toFixed(3),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-profile:v', 'high', '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '96k', '-ac', '1', mp4]);

  const portada = toma.marcas.find((m) => m.id === ESCENA_PORTADA) ?? toma.marcas[0];
  correr('ffmpeg', ['-y', '-loglevel', 'error', '-ss', ((portada.ms - corte + PORTADA_A_LOS_MS) / 1000).toFixed(3), '-i', mp4,
    '-frames:v', '1', '-q:v', '3', join(SALIDA, `${NOMBRE}.jpg`)]);

  const peso = (await stat(mp4)).size / 1024 / 1024;
  console.log(`Video: ${mp4}  ·  ${dura.toFixed(1)} s  ·  ${peso.toFixed(1)} MB  ·  ${GUION_VIDEO.length} escenas`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });

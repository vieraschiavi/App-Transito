// Arma los videos de la campaña de TikTok: 1080×1920, la app real (demo 360°) dentro de un teléfono, el gancho
// arriba, subtítulos grandes (en TikTok casi todos miran sin sonido) y la voz de Vera.
//
// Los guiones viven en marketing/tiktok/guiones.mjs. Como en el video de la landing, cada escena dura lo que
// dura su narración y los subtítulos se reparten dentro de ese tiempo.
//
// Requisitos (herramientas de generación, no de la app): playwright, ffmpeg y, para la voz, la clave de
// Azure en AZURE_SPEECH_KEY o Piper con MVT_VOZ_MOTOR=piper (ver generar_voz.py). PYTHON elige el intérprete.
//
// Uso: node scripts/tiktok.mjs [id …]      sin ids, arma todos
//      salida en marketing/tiktok/videos/ (MVT_TIKTOK_SALIDA cambia la carpeta)

import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearServidor } from './servir.mjs';
import { NAVY, AMBAR } from './marca.mjs';
import { VIDEOS, LINK } from '../marketing/tiktok/guiones.mjs';

const require = createRequire(import.meta.url);

const AQUI = fileURLToPath(new URL('.', import.meta.url));
const RAIZ = join(AQUI, '..');
const AUDIO = join(AQUI, '.tiktok_audio');
const SALIDA = process.env.MVT_TIKTOK_SALIDA ?? join(RAIZ, 'marketing', 'tiktok', 'videos');

const ANCHO = 1080;
const ALTO = 1920;
const TELEFONO = { x: 240, y: 470, ancho: 600, alto: 1200 };   // dónde va la app dentro del cuadro
const APP_ANCHO = 375;                                          // ancho de diseño de la app (px CSS)
const ZOOM = TELEFONO.ancho / APP_ANCHO;
const RESPIRO_MS = 250;      // entre escenas: en TikTok el ritmo es más corto que en la landing
const COLA_MS = 1200;        // la tarjeta final queda quieta un momento
const TIPEO_MS = 38;
const MAX_CARACTERES = 26;   // por bloque de subtítulo: una o dos líneas grandes

const correr = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** «a tu seguro en {5 días}» → lo de las llaves, resaltado. */
const resaltar = (s) => escapar(s).replace(/\{([^}]+)\}/g, '<em>$1</em>');

/** Parte un subtítulo en bloques cortos, cortando donde se respira (puntuación) o entre palabras. */
export function bloques(texto, max = MAX_CARACTERES) {
  const salida = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const junto = actual ? `${actual} ${palabra}` : palabra;
    if (junto.length > max && actual) { salida.push(actual); actual = palabra; } else actual = junto;
    if (/[.:?!]$/.test(palabra) && actual.length >= max * 0.45) { salida.push(actual); actual = ''; }
  }
  if (actual) salida.push(actual);
  return salida;
}

const ESCENARIO = (video) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box} html,body{margin:0}
  body{width:${ANCHO}px;height:${ALTO}px;overflow:hidden;color:#fff;font-family:Inter,"Segoe UI",Roboto,Arial,sans-serif;
    background:radial-gradient(130% 60% at 50% 0%,#21406b 0%,${NAVY} 55%,#050d19 100%)}
  #gancho{position:absolute;top:200px;left:50px;right:50px;text-align:center;font-weight:900;font-size:76px;line-height:1.04;
    letter-spacing:-2px;text-shadow:0 8px 28px rgba(0,0,0,.5)}
  #gancho em{font-style:normal;color:${AMBAR}}
  #ia{position:absolute;top:388px;left:0;right:0;text-align:center;font-size:27px;font-weight:600;color:#c8d3e3;opacity:.9}
  #tel{position:absolute;left:${TELEFONO.x - 16}px;top:${TELEFONO.y - 16}px;width:${TELEFONO.ancho + 32}px;height:${TELEFONO.alto + 32}px;
    border-radius:64px;background:#050b14;box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 0 3px #26354d;padding:16px}
  #app{width:${TELEFONO.ancho}px;height:${TELEFONO.alto}px;border:0;border-radius:48px;display:block;background:#eef2f7}
  #sub{position:absolute;left:70px;right:150px;top:1215px;display:flex;justify-content:center;pointer-events:none}
  #sub span{display:inline-block;max-width:100%;text-align:center;font-weight:900;font-size:60px;line-height:1.12;letter-spacing:-.5px;
    padding:18px 30px;border-radius:28px;background:rgba(10,26,47,.94);box-shadow:0 14px 40px rgba(0,0,0,.5),0 0 0 4px ${AMBAR};
    opacity:0;transform:scale(.92);transition:opacity .12s ease-out,transform .12s ease-out}
  #sub span.ve{opacity:1;transform:scale(1)}
  #sub em{font-style:normal;color:${AMBAR}}
  #cierre{position:absolute;left:${TELEFONO.x - 16}px;top:${TELEFONO.y - 16}px;width:${TELEFONO.ancho + 32}px;height:700px;border-radius:64px;
    background:linear-gradient(160deg,#16335a,${NAVY});box-shadow:0 30px 80px rgba(0,0,0,.55),0 0 0 3px ${AMBAR};
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;opacity:0;transform:translateY(40px);
    transition:opacity .35s ease-out,transform .35s ease-out}
  #cierre.ve{opacity:1;transform:none}
  #cierre .logo{width:180px;height:180px;border-radius:44px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
  #cierre b{font-size:64px;letter-spacing:-1.5px}
  #cierre p{margin:0;font-size:36px;color:#d6deea;font-weight:600}
  #cierre .link{font-size:38px;font-weight:800;color:${NAVY};background:${AMBAR};padding:16px 34px;border-radius:999px}
</style></head><body>
  <div id="gancho">${video.gancho.map(resaltar).join('<br>')}</div>
  <div id="ia">Voz: Vera, la asistente con IA de MV Tránsito · demo con datos inventados</div>
  <div id="tel"><iframe id="app" src="/app/"></iframe></div>
  <div id="cierre"><img class="logo" src="/app/img/icono.svg" alt=""><b>MV Tránsito</b><p>Si chocás, no estás solo.</p>
    <span class="link">${escapar(LINK)}</span><p>Demo gratis · link en el perfil</p></div>
  <div id="sub"><span></span></div>
  <script>
    // El gancho entra en dos renglones: si uno es largo, se achica la letra en vez de pasar a un tercero.
    (() => {
      const g = document.getElementById('gancho');
      let tam = 76;
      while (g.offsetHeight > 2 * tam * 1.1 && tam > 48) { tam -= 2; g.style.fontSize = tam + 'px'; }
    })();
    let relojes = [];
    window.escena = (partes, seg, cierre) => {
      relojes.forEach(clearTimeout); relojes = [];
      const span = document.querySelector('#sub span');
      const total = partes.reduce((n, p) => n + p.length, 0);
      let acumulado = 0;
      partes.forEach((texto, i) => {
        const desde = (acumulado / total) * seg * 1000; acumulado += texto.length;
        relojes.push(setTimeout(() => {
          span.classList.remove('ve');
          span.innerHTML = texto.replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/(\\*?\\d[\\d.,]*(?:\\s?(?:días corridos|días|m|años))?|911)/g, '<em>$1</em>');
          requestAnimationFrame(() => span.classList.add('ve'));
        }, desde));
      });
      if (cierre) document.getElementById('cierre').classList.add('ve');
    };
  </script>
</body></html>`;

// Adentro de la app: el zoom que la hace nítida en el cuadro, el dedo que marca dónde se toca y sin el audio
// propio de la app (el video lleva la narración).
const PREPARAR_APP = `
  if (location.pathname.startsWith('/app/')) {
    window.addEventListener('DOMContentLoaded', () => {
      const estilo = document.createElement('style');
      estilo.textContent = 'html{zoom:${ZOOM}} #app{border-radius:0!important;box-shadow:none!important}' +
        '.toque-video{position:fixed;z-index:99999;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;' +
        'background:rgba(245,181,60,.45);border:2px solid #fff;pointer-events:none;animation:toque-video .55s ease-out forwards}' +
        '@keyframes toque-video{from{transform:scale(.35);opacity:1}to{transform:scale(1.3);opacity:0}}';
      document.head.append(estilo);
      window.addEventListener('pointerdown', (e) => {
        const punto = document.createElement('div');
        punto.className = 'toque-video';
        punto.style.left = e.clientX / ${ZOOM} + 'px'; punto.style.top = e.clientY / ${ZOOM} + 'px';
        document.body.append(punto); setTimeout(() => punto.remove(), 600);
      }, true);
    });
    window.HTMLMediaElement.prototype.play = () => Promise.resolve();
    if (window.speechSynthesis) window.speechSynthesis.speak = () => {};
  }`;

async function ejecutar(app, paso) {
  if (paso.esperar) return app.page().waitForTimeout(paso.esperar);
  if (paso.ir) {
    await app.evaluate((h) => { location.hash = h; }, paso.ir);
    return app.waitForFunction((h) => location.hash === h && document.querySelector('#vista')?.children.length > 0, paso.ir);
  }
  if (paso.tocar) return app.locator(paso.tocar).first().click();
  if (paso.escribir) return app.locator(paso.escribir[0]).pressSequentially(paso.escribir[1], { delay: TIPEO_MS });
  if (paso.bajar) {
    return app.evaluate((fraccion) => {
      const zona = [document.querySelector('#vista'), document.scrollingElement].find((e) => e && e.scrollHeight > e.clientHeight + 4);
      zona?.scrollBy({ top: zona.clientHeight * fraccion, behavior: 'smooth' });
    }, paso.bajar);
  }
  throw new Error(`Paso desconocido: ${JSON.stringify(paso)}`);
}

async function grabar(navegador, url, video, duraciones) {
  const carpeta = await mkdtemp(join(tmpdir(), 'mvt-tiktok-'));
  const ventana = { width: ANCHO, height: ALTO };
  const contexto = await navegador.newContext({
    viewport: ventana, deviceScaleFactor: 1, locale: 'es-UY', timezoneId: 'America/Montevideo', serviceWorkers: 'block',
    recordVideo: { dir: carpeta, size: ventana },
  });
  await contexto.addInitScript(PREPARAR_APP);
  await contexto.route('**/__tiktok', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: ESCENARIO(video) }));
  const errores = [];
  const inicio = Date.now();
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => errores.push(e.message));
  await pagina.goto(`${url}/__tiktok`);
  const app = await (await pagina.waitForSelector('#app')).contentFrame();
  await app.waitForSelector('#btn-demo');
  await app.locator('#btn-demo').click();
  await app.waitForSelector('#btn-sos', { timeout: 20000 });
  await pagina.waitForTimeout(400);

  const marcas = [];
  for (const [i, escena] of video.escenas.entries()) {
    const desde = Date.now();
    marcas.push(desde - inicio);
    const seg = duraciones[i];
    await pagina.evaluate(([partes, s, cierre]) => window.escena(partes, s, cierre), [bloques(escena.sub), seg, Boolean(escena.cierre)]);
    for (const paso of escena.pasos) await ejecutar(app, paso);
    const falta = seg * 1000 + RESPIRO_MS - (Date.now() - desde);
    if (falta < -400) console.warn(`  ojo: ${video.id} escena ${i + 1} tarda ${Math.round(-falta)} ms más que su narración`);
    if (falta > 0) await pagina.waitForTimeout(falta);
  }
  await pagina.waitForTimeout(COLA_MS);
  const fin = Date.now() - inicio;
  await contexto.close();
  if (errores.length) throw new Error(`${video.id}: la página tiró errores:\n${errores.join('\n')}`);
  const webm = (await readdir(carpeta)).find((f) => f.endsWith('.webm'));
  return { webm: join(carpeta, webm), marcas, fin };
}

async function main() {
  const pedidos = process.argv.slice(2);
  const videos = pedidos.length ? VIDEOS.filter((v) => pedidos.includes(v.id)) : VIDEOS;
  if (!videos.length) throw new Error(`No hay videos con esos ids. Hay: ${VIDEOS.map((v) => v.id).join(', ')}`);

  const frases = videos.flatMap((v) => v.escenas.map((e, i) => ({ id: `${v.id}-${i + 1}`, texto: e.voz })));
  const lista = join(await mkdtemp(join(tmpdir(), 'mvt-tiktok-voz-')), 'frases.json');
  await writeFile(lista, JSON.stringify(frases));
  correr(process.env.PYTHON ?? 'python3', [join(AQUI, 'voz_tiktok.py'), lista, AUDIO]);
  const manifiesto = JSON.parse(await readFile(join(AUDIO, 'manifest.json'), 'utf8'));

  await mkdir(SALIDA, { recursive: true });
  const servidor = crearServidor();
  await new Promise((listo) => servidor.listen(0, listo));
  // Se carga acá y no arriba: los tests importan `bloques` y en el CI playwright se instala después de npm test.
  const { chromium } = require('playwright');
  const navegador = await chromium.launch();
  try {
    for (const video of videos) {
      const duraciones = video.escenas.map((_, i) => manifiesto[`${video.id}-${i + 1}`].seg);
      const toma = await grabar(navegador, `http://localhost:${servidor.address().port}`, video, duraciones);
      const corte = Math.max(0, toma.marcas[0] - 120);
      const dura = (toma.fin - corte) / 1000;
      const mp4 = join(SALIDA, `${video.id}.mp4`);
      const entradas = video.escenas.flatMap((_, i) => ['-i', join(AUDIO, `${video.id}-${i + 1}.mp3`)]);
      const retardos = toma.marcas.map((m, i) => `[${i + 1}:a]adelay=${m - corte}:all=1[a${i}]`).join(';');
      const mezcla = `${toma.marcas.map((_, i) => `[a${i}]`).join('')}amix=inputs=${toma.marcas.length}:normalize=0,apad,aresample=44100[voz]`;
      correr('ffmpeg', ['-y', '-loglevel', 'error', '-ss', (corte / 1000).toFixed(3), '-i', toma.webm, ...entradas,
        '-filter_complex', `[0:v]fps=30,format=yuv420p[v];${retardos};${mezcla}`,
        '-map', '[v]', '-map', '[voz]', '-t', dura.toFixed(3),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-profile:v', 'high', '-movflags', '+faststart',
        '-c:a', 'aac', '-b:a', '128k', '-ac', '2', mp4]);
      // Portada: el gancho a la vista, con la app ya en su pantalla.
      correr('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.4', '-i', mp4, '-frames:v', '1', '-q:v', '3', join(SALIDA, `${video.id}.jpg`)]);
      const peso = (await stat(mp4)).size / 1024 / 1024;
      console.log(`TikTok ${video.id}: ${dura.toFixed(1)} s · ${peso.toFixed(1)} MB · ${mp4}`);
    }
  } finally {
    await navegador.close();
    servidor.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });

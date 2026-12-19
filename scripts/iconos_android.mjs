// Dibuja los íconos y la pantalla de arranque de la app Android a partir del mismo escudo de la web.
// Se corre a mano cuando cambia la marca: node scripts/iconos_android.mjs  (necesita playwright).
// Lo que genera queda commiteado en android/app/src/main/res/.

import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RES = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'android', 'app', 'src', 'main', 'res');
const NAVY = '#0a1a2f';
const AMBAR = '#f5b83d';
const DEGRADE = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5b83d"/><stop offset="1" stop-color="#e39a2e"/></linearGradient></defs>';
const ESCUDO = `<path d="M256 96 120 152v104c0 80 56 140 136 160 80-20 136-80 136-160V152z" fill="${NAVY}"/>
  <path d="M256 176v64M256 272v64" stroke="${AMBAR}" stroke-width="28" stroke-linecap="round"/>`;

const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${contenido}</svg>`;
const CUADRADO = svg(`${DEGRADE}<rect x="20" y="20" width="472" height="472" rx="104" fill="url(#g)"/>${ESCUDO}`);
const REDONDO = svg(`${DEGRADE}<circle cx="256" cy="256" r="240" fill="url(#g)"/><g transform="translate(256 256) scale(.9) translate(-256 -256)">${ESCUDO}</g>`);
// Ícono adaptativo: Android recorta el 108 dp a la forma del teléfono; el dibujo vive en los 66 dp del centro.
const FRENTE = svg(`<g transform="translate(256 256) scale(.78) translate(-256 -256)">${ESCUDO}</g>`);
const arranque = (ancho, alto) => {
  const lado = Math.round(Math.min(ancho, alto) * 0.3);
  return `<div style="width:${ancho}px;height:${alto}px;background:${NAVY};display:grid;place-items:center">
    <div style="width:${lado}px;height:${lado}px">${svg(`${DEGRADE}<rect width="512" height="512" rx="112" fill="url(#g)"/>${ESCUDO}`)}</div></div>`;
};

const DENSIDADES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const ARRANQUES = {
  drawable: [480, 320],
  'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280], 'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
};

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
async function dibujar(html, ancho, alto, destino, transparente) {
  await pagina.setViewportSize({ width: ancho, height: alto });
  await pagina.setContent(`<body style="margin:0;background:transparent"><div style="width:${ancho}px;height:${alto}px">${html}</div></body>`);
  await mkdir(join(RES, destino, '..'), { recursive: true });
  await pagina.screenshot({ path: join(RES, destino), omitBackground: transparente, clip: { x: 0, y: 0, width: ancho, height: alto } });
}

let hechos = 0;
for (const [nombre, factor] of Object.entries(DENSIDADES)) {
  await dibujar(CUADRADO, 48 * factor, 48 * factor, `mipmap-${nombre}/ic_launcher.png`, true);
  await dibujar(REDONDO, 48 * factor, 48 * factor, `mipmap-${nombre}/ic_launcher_round.png`, true);
  await dibujar(FRENTE, 108 * factor, 108 * factor, `mipmap-${nombre}/ic_launcher_foreground.png`, true);
  hechos += 3;
}
for (const [carpeta, [ancho, alto]] of Object.entries(ARRANQUES)) {
  await dibujar(arranque(ancho, alto), ancho, alto, `${carpeta}/splash.png`, false);
  hechos += 1;
}
await navegador.close();
console.log(`Android: ${hechos} imágenes en ${RES}`);

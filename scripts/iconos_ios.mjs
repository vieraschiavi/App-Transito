// Dibuja el ícono y la pantalla de arranque de la app de iPhone con el mismo escudo de la web.
// Se corre a mano cuando cambia la marca: node scripts/iconos_ios.mjs  (necesita playwright y python3 con Pillow).
// Lo que genera queda commiteado en ios/App/App/Assets.xcassets/.
//
// Apple pide el ícono de 1024 × 1024 cuadrado, sin transparencia y sin esquinas redondeadas (las pone
// el sistema). Un PNG con canal alfa, aunque sea opaco, la App Store lo rechaza: se guarda en RGB.

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEGRADE, ESCUDO, svg, arranque } from './marca.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ACTIVOS = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'ios', 'App', 'App', 'Assets.xcassets');
const ICONO = svg(`${DEGRADE}<rect width="512" height="512" fill="url(#g)"/><g transform="translate(256 256) scale(1.12) translate(-256 -256)">${ESCUDO}</g>`);

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
async function dibujar(html, ancho, alto, destino) {
  await pagina.setViewportSize({ width: ancho, height: alto });
  await pagina.setContent(`<body style="margin:0"><div style="width:${ancho}px;height:${alto}px">${html}</div></body>`);
  await pagina.screenshot({ path: destino, clip: { x: 0, y: 0, width: ancho, height: alto } });
  const r = spawnSync('python3', ['-I', '-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[1], optimize=True)', destino], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`No se pudo pasar a RGB ${destino}: ${r.stderr}`);
}

await dibujar(ICONO, 1024, 1024, join(ACTIVOS, 'AppIcon.appiconset', 'AppIcon-512@2x.png'));
for (const nombre of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  await dibujar(arranque(2732, 2732, 0.2), 2732, 2732, join(ACTIVOS, 'Splash.imageset', nombre));
}
// El mismo ícono para cuando se agrega la web a la pantalla de inicio desde Safari (180 × 180, opaco:
// con transparencia, iOS pinta las esquinas de negro).
await dibujar(ICONO, 180, 180, join(ACTIVOS, '..', '..', '..', '..', 'web', 'app', 'img', 'apple-touch-icon.png'));
await navegador.close();
console.log(`iOS: ícono 1024 × 1024, 3 pantallas de arranque y el ícono de la web para iPhone`);

// Service worker de MV Tránsito (solo web: en la APK los archivos ya van adentro).
//
// Para qué: que la app abra en la calle sin señal. Un choque en ruta es justo
// el momento en que no hay datos.
//
// Estrategia:
//  - Código y datos (html, js, css, json): primero la red, y si no hay, la copia.
//    Así una versión nueva se ve en la primera visita con conexión.
//  - Audios e imágenes: primero la copia. No cambian sin cambiar de nombre o de
//    versión de caché, y es lo que hace que la voz salga sin espera.
//  - Video y pedidos parciales (Range): no se tocan. El navegador los pide por
//    tramos y una respuesta entera desde la caché rompe la reproducción.
const VERSION = 'mvt-v1';
const BASE = ['./', 'index.html', 'css/app.css', 'js/main.js', 'manifest.webmanifest', 'config.json', 'audio/manifest.json', 'img/icono.svg', 'img/icono-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const esEstatico = (ruta) => /\.(mp3|png|svg|jpg|webp|woff2)$/.test(ruta);

async function guardar(pedido, respuesta) {
  if (respuesta && respuesta.ok && respuesta.type === 'basic') {
    const cache = await caches.open(VERSION);
    await cache.put(pedido, respuesta.clone());
  }
  return respuesta;
}

async function primeroCopia(pedido) {
  const copia = await caches.match(pedido);
  return copia || guardar(pedido, await fetch(pedido));
}

async function primeroRed(pedido) {
  try {
    return await guardar(pedido, await fetch(pedido));
  } catch (error) {
    const copia = await caches.match(pedido, { ignoreSearch: true });
    if (copia) return copia;
    throw error;
  }
}

self.addEventListener('fetch', (e) => {
  const pedido = e.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) return;
  if (pedido.headers.has('range') || /\.mp4$/.test(url.pathname) || url.pathname.startsWith('/api/')) return;
  e.respondWith(esEstatico(url.pathname) ? primeroCopia(pedido) : primeroRed(pedido));
});

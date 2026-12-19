// Service worker de MV Tránsito (solo web: en la APK los archivos ya van adentro).
//
// Para qué: que la app abra en la calle sin señal. Un choque en ruta es justo
// el momento en que no hay datos.
//
// Qué se guarda y cuándo:
//  - Al instalarse, TODO el código de la app (html, css, cada módulo, íconos). La lista la arma
//    `npm run precache` en sw-lista.js. Así una pantalla que la persona nunca abrió también está.
//  - Enseguida después, y sin frenar nada, los audios de la voz de Vera.
//  - Las fotos de la demo y lo demás, la primera vez que se piden.
//
// Cómo se responde:
//  - Código y datos: primero la red (con un tope de espera), y si no hay o tarda, la copia.
//    Una versión nueva se ve en la primera visita con conexión.
//  - Audios e imágenes: primero la copia. Cada audio lleva en la dirección la huella de su grabación
//    (?v=…): una frase regrabada es otra dirección y nunca suena la vieja.
//  - Los audios se piden por tramos (Range): se contestan desde la copia, cortando el tramo pedido.
//  - El video no se toca.
importScripts('sw-lista.js');

const LISTA = self.MVT_PRECACHE;
const VERSION = `mvt-${LISTA.version}`;
const ESPERA_RED_MS = 3500;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(LISTA.base)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Baja los audios que falten, de a pocos. Si algo falla, queda para la próxima. */
async function guardarAudios() {
  const cache = await caches.open(VERSION);
  const faltan = [];
  for (const ruta of LISTA.audio) if (!(await cache.match(ruta))) faltan.push(ruta);
  for (let i = 0; i < faltan.length; i += 4) {
    await Promise.all(faltan.slice(i, i + 4).map((ruta) => cache.add(ruta).catch(() => {})));
  }
}

self.addEventListener('message', (e) => {
  if (e.data?.tipo === 'guardar-audios') e.waitUntil(guardarAudios());
});

const esEstatico = (ruta) => /\.(mp3|png|svg|jpg|webp|woff2)$/.test(ruta);

async function guardar(pedido, respuesta) {
  if (respuesta && respuesta.status === 200 && respuesta.type === 'basic') {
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
  const copia = () => caches.match(pedido, { ignoreSearch: true });
  const red = fetch(pedido).then((r) => guardar(pedido, r));
  // Con señal mala la red puede tardar más de lo que una persona espera en la calle.
  const tope = new Promise((ok) => { setTimeout(ok, ESPERA_RED_MS, null); });
  try {
    const primera = await Promise.race([red, tope]);
    if (primera) return primera;
    return (await copia()) ?? await red;
  } catch (error) {
    const guardada = await copia();
    if (guardada) return guardada;
    throw error;
  }
}

/** Contesta un pedido por tramos desde la copia entera del archivo. */
async function porTramos(pedido) {
  const url = pedido.url;
  let copia = await caches.match(url);
  if (!copia) {
    copia = await fetch(url); // entero, sin Range, para poder guardarlo
    if (copia.status !== 200) return copia;
    await guardar(new Request(url), copia.clone());
  }
  const datos = await copia.arrayBuffer();
  const total = datos.byteLength;
  const tipo = copia.headers.get('Content-Type') ?? 'audio/mpeg';
  const m = /^bytes=(\d+)-(\d*)$/.exec(pedido.headers.get('range') ?? '');
  if (!m) return new Response(datos, { status: 200, headers: { 'Content-Type': tipo, 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } });
  const desde = Number(m[1]);
  const hasta = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
  if (desde >= total || desde > hasta) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  return new Response(datos.slice(desde, hasta + 1), {
    status: 206,
    headers: { 'Content-Type': tipo, 'Content-Length': String(hasta - desde + 1), 'Content-Range': `bytes ${desde}-${hasta}/${total}`, 'Accept-Ranges': 'bytes' },
  });
}

self.addEventListener('fetch', (e) => {
  const pedido = e.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\.mp4$/.test(url.pathname) || url.pathname.startsWith('/api/')) return;
  if (pedido.headers.has('range')) {
    if (/\.mp3$/.test(url.pathname)) e.respondWith(porTramos(pedido));
    return;
  }
  e.respondWith(esEstatico(url.pathname) ? primeroCopia(pedido) : primeroRed(pedido));
});

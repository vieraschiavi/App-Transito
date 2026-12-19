// Arranque y navegación. Cada vista es un módulo que exporta `vista(ctx)` y devuelve
// { titulo, atras?, nav?, clase?, html, montar? }. `montar` puede devolver una función de limpieza.

import { estado, iniciar, guardarVoz } from './estado.js';
import { html, icono, LOGO, toast, iniciales } from './ui.js';
import { callar, precargar } from './voz.js';
import { soltarUrls } from './evidencias.js';

const RUTAS = [
  [/^\/bienvenida$/, () => import('./vistas/bienvenida.js'), { publica: true }],
  [/^\/inicio$/, () => import('./vistas/inicio.js')],
  [/^\/siniestro\/([\w-]+)$/, () => import('./vistas/guia.js')],
  [/^\/legajos$/, () => import('./vistas/legajos.js')],
  [/^\/legajo\/([\w-]+)(?:\/(\w+))?$/, () => import('./vistas/legajo.js')],
  [/^\/vera(?:\/([\w-]+))?$/, () => import('./vistas/vera.js')],
  [/^\/vehiculos$/, () => import('./vistas/vehiculos.js')],
  [/^\/directorio$/, () => import('./vistas/directorio.js'), { publica: true }],
  [/^\/sos$/, () => import('./vistas/sos.js')],
  [/^\/mis-datos$/, () => import('./vistas/misdatos.js')],
  [/^\/profesionales$/, () => import('./vistas/profesionales.js')],
  [/^\/aprender(?:\/([\w-]+))?$/, () => import('./vistas/aprender.js'), { publica: true }],
  [/^\/experto$/, () => import('./vistas/experto.js')],
  [/^\/mas$/, () => import('./vistas/mas.js')],
  [/^\/privacidad$/, () => import('./vistas/privacidad.js'), { publica: true }],
];

const NAV = [
  { ruta: '#/inicio', icono: 'inicio', texto: 'Inicio', grupo: ['inicio', 'siniestro', 'vehiculos', 'sos'] },
  { ruta: '#/legajos', icono: 'carpeta', texto: 'Legajos', grupo: ['legajos', 'legajo'] },
  { ruta: '#/vera', icono: 'mic', texto: 'Vera', vera: true, grupo: ['vera'] },
  { ruta: '#/directorio', icono: 'telefono', texto: 'Directorio', grupo: ['directorio'] },
  { ruta: '#/mas', icono: 'mas', texto: 'Más', grupo: ['mas', 'profesionales', 'aprender', 'experto', 'privacidad', 'mis-datos'] },
];

let limpiar = null;
let turno = 0;
// A dónde quería ir la persona cuando la app le pidió entrar (un enlace de la landing, por ejemplo).
let destino = null;

/** La pantalla a la que se va después de entrar: la que se había pedido, o el inicio. */
export function trasEntrar() {
  const ruta = destino ?? '#/inicio';
  destino = null;
  return ruta;
}

export function ir(ruta) {
  if (location.hash === ruta) render(); else location.hash = ruta;
}

function pintarBarra({ titulo, atras }, seccion = '') {
  const barra = document.getElementById('barra');
  barra.innerHTML = html`
    ${atras ? html`<a class="atras" href="${atras}" aria-label="Volver">${icono('atras')}</a>` : ''}
    <div class="marca">${atras ? '' : LOGO}<span>${titulo ?? estado.config.marca}</span></div>
    ${estado.usuario ? html`
      ${seccion === 'sos' || seccion === 'inicio' ? '' : html`<a class="icono-btn sos-mini" href="#/sos" aria-label="Centro de emergencia" title="Centro de emergencia">SOS</a>`}
      <button class="icono-btn ${estado.voz ? 'activo' : ''}" id="btn-voz" aria-pressed="${estado.voz ? 'true' : 'false'}"
        aria-label="${estado.voz ? 'Voz de Vera activada' : 'Voz de Vera apagada'}" title="Voz de Vera">${icono(estado.voz ? 'sonido' : 'mudo')}</button>
      <a class="icono-btn" href="#/mas" aria-label="Mi cuenta" title="${estado.usuario.nombre}" style="text-decoration:none;font-weight:800;font-size:13px">${iniciales(estado.usuario.nombre)}</a>`
    : seccion === 'bienvenida' ? '' : html`<a class="btn chico ambar" id="btn-entrar" href="#/bienvenida">Entrar</a>`}
  `.toString();
  barra.querySelector('#btn-voz')?.addEventListener('click', async () => {
    await guardarVoz(!estado.voz);
    if (!estado.voz) callar();
    toast(estado.voz ? 'Voz de Vera activada' : 'Voz de Vera apagada');
    pintarBarra({ titulo, atras }, seccion);
  });
}

function pintarNav(seccion, visible) {
  const nav = document.getElementById('nav');
  nav.hidden = !visible;
  if (!visible) return;
  nav.innerHTML = NAV.map((n) => html`
    <a href="${n.ruta}" class="${n.vera ? 'vera' : ''} ${n.grupo.includes(seccion) ? 'activa' : ''}" ${n.grupo.includes(seccion) ? html`aria-current="page"` : ''}>
      ${n.vera ? html`<span class="burbuja">${icono(n.icono)}</span>` : icono(n.icono)}<span>${n.texto}</span>
    </a>`.toString()).join('');
}

async function render() {
  const miTurno = ++turno;
  const camino = (location.hash || '#/inicio').slice(1).split('?')[0];
  let coincidencia = null;
  for (const [re, cargar, opciones] of RUTAS) {
    const m = camino.match(re);
    if (m) { coincidencia = { m, cargar, opciones: opciones ?? {} }; break; }
  }
  if (!coincidencia) return ir('#/inicio');
  if (!estado.usuario && !coincidencia.opciones.publica) { destino = `#${camino}`; return ir('#/bienvenida'); }
  if (estado.usuario && camino === '/bienvenida') return ir(trasEntrar());

  callar();
  limpiar?.();
  limpiar = null;
  soltarUrls();
  document.getElementById('capas').innerHTML = '';

  const cont = document.getElementById('vista');
  try {
    const modulo = await coincidencia.cargar();
    const v = await modulo.vista({ params: coincidencia.m.slice(1), ir, repintar: render });
    if (miTurno !== turno || !v) return; // la persona ya navegó a otro lado, o la vista redirigió
    const seccion = camino.split('/')[1];
    const conNav = v.nav !== false && Boolean(estado.usuario);
    pintarBarra(v, seccion);
    pintarNav(seccion, conNav);
    document.getElementById('cinta').hidden = !estado.usuario?.demo;
    cont.className = `${conNav ? '' : 'sin-nav'} ${v.clase ?? ''}`.trim();
    cont.innerHTML = v.html.toString();
    cont.scrollTop = 0;
    document.title = `${v.titulo ?? 'Inicio'} · MV Tránsito`;
    limpiar = v.montar?.(cont) ?? null;
    cont.focus({ preventScroll: true });
  } catch (error) {
    console.error(error);
    cont.className = 'sin-nav';
    cont.innerHTML = html`<div class="vacio">${icono('alerta')}<p class="fuerte">No se pudo abrir esta pantalla.</p>
      <p class="chico">Lo que cargaste sigue guardado. Probá de nuevo; si estás sin señal y es la primera vez que abrís la app, puede hacer falta conexión.</p>
      <div class="btn-fila" style="margin-top:14px;justify-content:center"><button class="btn" id="btn-reintentar">Probar de nuevo</button><a class="btn claro" href="#/inicio">Ir al inicio</a></div></div>`.toString();
    cont.querySelector('#btn-reintentar')?.addEventListener('click', render);
  }
}

window.addEventListener('hashchange', render);

// Un error que ninguna pantalla atajó no puede pasar en silencio: la persona tiene que saber que lo
// que tocó no se hizo. Se avisa una vez cada tanto para no tapar la pantalla.
let ultimoAviso = 0;
function avisarFalla(error) {
  console.error(error);
  if (error?.name === 'AbortError' || Date.now() - ultimoAviso < 4000) return;
  ultimoAviso = Date.now();
  toast('Eso no se pudo hacer. Probá de nuevo.');
}
window.addEventListener('unhandledrejection', (ev) => avisarFalla(ev.reason));
window.addEventListener('error', (ev) => { if (ev.error) avisarFalla(ev.error); });

iniciar()
  .then(render)
  // Lo primero que dice Vera en un siniestro, listo para sonar sin espera.
  .then(() => precargar(['paso_heridos', 'paso_heridos_si', 'paso_heridos_no', 'frase_saludo']))
  .catch((error) => {
    console.error(error);
    document.getElementById('vista').innerHTML = html`<div class="vacio">${icono('alerta')}
      <p class="fuerte">No se pudo abrir el almacenamiento de este dispositivo.</p>
      <p class="chico">Si estás en una ventana privada, probá en una normal. Detalle: ${error?.message ?? ''}</p></div>`.toString();
  });

// La copia para usar sin señal (solo en la web: dentro del APK los archivos ya están en el teléfono).
const conCopia = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && conCopia && !globalThis.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((registro) => registro.active?.postMessage({ tipo: 'guardar-audios' }))
    .catch(() => {});
}

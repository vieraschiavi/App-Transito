// Arranque y navegación. Cada vista es un módulo que exporta `vista(ctx)` y devuelve
// { titulo, atras?, nav?, clase?, html, montar? }. `montar` puede devolver una función de limpieza.

import { estado, iniciar, guardarVoz } from './estado.js';
import { html, icono, LOGO, toast, iniciales } from './ui.js';
import { callar } from './voz.js';
import { soltarUrls } from './evidencias.js';

const RUTAS = [
  [/^\/bienvenida$/, () => import('./vistas/bienvenida.js'), { publica: true }],
  [/^\/inicio$/, () => import('./vistas/inicio.js')],
  [/^\/siniestro\/([\w-]+)$/, () => import('./vistas/guia.js')],
  [/^\/legajos$/, () => import('./vistas/legajos.js')],
  [/^\/legajo\/([\w-]+)(?:\/(\w+))?$/, () => import('./vistas/legajo.js')],
  [/^\/vera(?:\/([\w-]+))?$/, () => import('./vistas/vera.js')],
  [/^\/vehiculos$/, () => import('./vistas/vehiculos.js')],
  [/^\/directorio$/, () => import('./vistas/directorio.js')],
  [/^\/profesionales$/, () => import('./vistas/profesionales.js')],
  [/^\/aprender(?:\/([\w-]+))?$/, () => import('./vistas/aprender.js')],
  [/^\/experto$/, () => import('./vistas/experto.js')],
  [/^\/mas$/, () => import('./vistas/mas.js')],
  [/^\/privacidad$/, () => import('./vistas/privacidad.js'), { publica: true }],
];

const NAV = [
  { ruta: '#/inicio', icono: 'inicio', texto: 'Inicio', grupo: ['inicio', 'siniestro', 'vehiculos'] },
  { ruta: '#/legajos', icono: 'carpeta', texto: 'Legajos', grupo: ['legajos', 'legajo'] },
  { ruta: '#/vera', icono: 'mic', texto: 'Vera', vera: true, grupo: ['vera'] },
  { ruta: '#/directorio', icono: 'telefono', texto: 'Directorio', grupo: ['directorio'] },
  { ruta: '#/mas', icono: 'mas', texto: 'Más', grupo: ['mas', 'profesionales', 'aprender', 'experto', 'privacidad'] },
];

let limpiar = null;
let turno = 0;

export function ir(ruta) {
  if (location.hash === ruta) render(); else location.hash = ruta;
}

function pintarBarra({ titulo, atras }) {
  const barra = document.getElementById('barra');
  barra.innerHTML = html`
    ${atras ? html`<a class="atras" href="${atras}" aria-label="Volver">${icono('atras')}</a>` : ''}
    <div class="marca">${atras ? '' : LOGO}<span>${titulo ?? estado.config.marca}</span></div>
    ${estado.usuario ? html`
      <button class="icono-btn ${estado.voz ? 'activo' : ''}" id="btn-voz" aria-pressed="${estado.voz ? 'true' : 'false'}"
        aria-label="${estado.voz ? 'Voz de Vera activada' : 'Voz de Vera apagada'}" title="Voz de Vera">${icono(estado.voz ? 'sonido' : 'mudo')}</button>
      <a class="icono-btn" href="#/mas" aria-label="Mi cuenta" title="${estado.usuario.nombre}" style="text-decoration:none;font-weight:800;font-size:13px">${iniciales(estado.usuario.nombre)}</a>` : ''}
  `.toString();
  barra.querySelector('#btn-voz')?.addEventListener('click', async () => {
    await guardarVoz(!estado.voz);
    if (!estado.voz) callar();
    toast(estado.voz ? 'Voz de Vera activada' : 'Voz de Vera apagada');
    pintarBarra({ titulo, atras });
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
  if (!estado.usuario && !coincidencia.opciones.publica) return ir('#/bienvenida');
  if (estado.usuario && camino === '/bienvenida') return ir('#/inicio');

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
    pintarBarra(v);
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
      <p class="chico">${error?.message ?? 'Error desconocido'}</p><p style="margin-top:14px"><a class="btn" href="#/inicio">Volver al inicio</a></p></div>`.toString();
  }
}

window.addEventListener('hashchange', render);

iniciar()
  .then(render)
  .catch((error) => {
    console.error(error);
    document.getElementById('vista').innerHTML = html`<div class="vacio">${icono('alerta')}
      <p class="fuerte">No se pudo abrir el almacenamiento de este dispositivo.</p>
      <p class="chico">Si estás en una ventana privada, probá en una normal. Detalle: ${error?.message ?? ''}</p></div>`.toString();
  });

if ('serviceWorker' in navigator && location.protocol === 'https:' && !globalThis.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

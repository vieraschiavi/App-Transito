// Piezas de ayuda inmediata que se repiten en varias pantallas: el seguro del vehículo a un toque,
// el aviso al contacto de confianza, la tarjeta de datos para el otro conductor, el aviso a la
// aseguradora y el pase de un vencimiento al calendario del teléfono.

import { estado } from './estado.js';
import { html, icono, hoja, toast, copiar } from './ui.js';
import { abrirExterno, entregarArchivo, ubicacionReciente, compartirTexto } from './plataforma.js';
import { seguroDe, mensajeUbicacion, tarjetaIntercambio, avisoAseguradora } from '../core/asistencia.js';
import { armarICS } from '../core/calendario.js';
import { enlaceWhatsApp } from '../core/enlaces.js';

const ICONO_ACCION = { siniestros: 'telefono', auxilio: 'grua', whatsapp: 'whatsapp', denuncia_web: 'documento', sitio: 'brujula' };
const CLASE_ACCION = { siniestros: 'rojo', auxilio: 'claro', whatsapp: 'wsp', denuncia_web: 'claro', sitio: 'claro' };

const esDemo = () => Boolean(estado.usuario?.demo);

/** Botones para llamar o escribirle a la aseguradora de un vehículo. `cuantas` limita cuántos se muestran. */
export function botonesSeguro(vehiculo, { cuantas = 5 } = {}) {
  const s = seguroDe(vehiculo, { demo: esDemo() });
  const visibles = s.acciones.filter((a) => a.id !== 'sitio' || cuantas > 3).slice(0, cuantas);
  if (!visibles.length) return html`<p class="chico">${s.nota}</p>`;
  return html`<div class="btn-fila">${visibles.map((a) => {
    const dentro = html`${icono(ICONO_ACCION[a.id])}<span class="doble"><b>${a.rotulo}</b><small>${a.detalle}</small></span>`;
    return a.simulada
      ? html`<button class="btn ${CLASE_ACCION[a.id]} alto" data-simulada="${a.rotulo}">${dentro}</button>`
      : html`<a class="btn ${CLASE_ACCION[a.id]} alto" href="${a.url}" data-seguro="${a.id}" ${a.url.startsWith('http') ? html`target="_blank" rel="noopener"` : ''}>${dentro}</a>`;
  })}</div>`;
}

/** Tarjeta completa del seguro de un vehículo: quién es, póliza para copiar y los botones. */
export function tarjetaSeguro(vehiculo, opciones = {}) {
  const s = seguroDe(vehiculo, { demo: esDemo() });
  const nombreVehiculo = vehiculo ? `${vehiculo.marca} ${vehiculo.modelo} · ${vehiculo.matricula}` : '';
  return html`<div class="tarjeta seguro" data-estado-seguro="${s.estado}">
    <div class="fila"><span class="ic-redondo">${icono('escudo')}</span>
      <div class="crece"><h3>${s.nombre || (s.estado === 'sin_seguro' ? 'Sin seguro' : 'Tu seguro')}</h3><p class="mini">${nombreVehiculo}</p></div></div>
    ${s.poliza ? html`<div class="chips" style="margin-top:10px"><button class="chip gris" data-copiar="${s.poliza}" data-que="Póliza" aria-label="Copiar el número de póliza ${s.poliza}">${icono('copiar', 'width="14" height="14"')} Póliza ${s.poliza}</button></div>` : ''}
    <div style="margin-top:12px">${botonesSeguro(vehiculo, opciones)}</div>
    ${s.acciones.length && s.nota ? html`<p class="mini" style="margin-top:10px">${s.nota}</p>` : ''}
    ${['sin_cargar', 'sin_telefonos', 'sin_vehiculo'].includes(s.estado) ? html`<a class="btn claro chico" href="#/vehiculos" style="margin-top:10px">${icono('lapiz')} Cargarlo ahora</a>` : ''}
  </div>`;
}

// Los navegadores solo dejan abrir WhatsApp o la hoja de compartir "enseguida" de un toque. Si leer
// la ubicación tardó más que esto, se pide un toque más en vez de fallar en silencio.
const GESTO_VIGENTE_MS = 1200;

/**
 * Busca la ubicación y después hace `accion(gps)` (gps puede ser null). Si la ubicación llegó
 * enseguida, la acción sale sola; si tardó, muestra un botón para que la persona la dispare.
 */
export async function trasUbicar({ titulo, boton, accion }) {
  const inicio = Date.now();
  toast('Buscando tu ubicación…', 6000);
  const gps = await ubicacionReciente(8000);
  if (Date.now() - inicio < GESTO_VIGENTE_MS) return accion(gps);
  return new Promise((resolver) => {
    let hecho = false;
    const h = hoja(html`<h2>${titulo}</h2>
      <p class="chico" style="margin-bottom:14px">${gps ? 'Ya tengo tu ubicación.' : 'No pude leer tu ubicación: el mensaje va sin el mapa.'}</p>
      <button class="btn wsp ancho" data-ahora>${icono('enviar')} ${boton}</button>`, { alCerrar: () => { if (!hecho) resolver('cancelado'); } });
    h.raiz.querySelector('[data-ahora]').addEventListener('click', async () => { hecho = true; h.cerrar(); resolver(await accion(gps)); });
  });
}

/** Avisa al contacto de confianza dónde está la persona. Si no hay contacto, deja elegir a quién. */
export async function avisarContacto({ lugar = '' } = {}) {
  const u = estado.usuario ?? {};
  if (esDemo()) { toast(`Demo: acá se abre WhatsApp con tu ubicación para ${u.contacto?.nombre ?? 'tu contacto'}.`, 3600); return 'simulado'; }
  const conContacto = Boolean(enlaceWhatsApp(u.contacto?.whatsapp));
  return trasUbicar({
    titulo: conContacto ? `Avisarle a ${u.contacto.nombre || 'tu contacto'}` : 'Avisar dónde estoy',
    boton: conContacto ? 'Abrir WhatsApp' : 'Elegir a quién avisarle',
    accion: async (gps) => {
      const texto = mensajeUbicacion({ nombre: u.nombre, lat: gps?.lat, lng: gps?.lng, lugar });
      const wsp = enlaceWhatsApp(u.contacto?.whatsapp, texto);
      if (wsp) { toast(gps ? `Abriendo WhatsApp para ${u.contacto.nombre || 'tu contacto'}` : 'Sin ubicación: el aviso va sin el mapa'); abrirExterno(wsp); return 'whatsapp'; }
      const r = await compartirTexto(texto, 'Aviso de siniestro');
      if (r === 'copiado') toast('Mensaje copiado: pegalo en el chat que quieras');
      if (r === 'sin_soporte') toast('No se pudo compartir desde este equipo');
      return r;
    },
  });
}

/** Hoja con los datos para el otro conductor, en grande para que los fotografíe o los reciba por mensaje. */
export function hojaTarjeta(vehiculo) {
  const t = tarjetaIntercambio({ usuario: estado.usuario, vehiculo });
  const h = hoja(html`<h2>Mis datos para el otro conductor</h2>
    <div class="tarjeta-datos">
      ${t.filas.map(([rotulo, valor]) => html`<div><span>${rotulo}</span><b>${valor}</b></div>`)}
    </div>
    <p class="mini" style="margin-top:10px">Mostrale esta pantalla para que la fotografíe, o mandásela. No incluye tu cédula ni tu mail.</p>
    <div class="btn-fila" style="margin-top:14px">
      <button class="btn wsp" data-enviar>${icono('compartir')} Enviar</button>
      <button class="btn claro" data-copiar-tarjeta>${icono('copiar')} Copiar</button>
    </div>
    ${t.filas.length < 4 ? html`<div class="aviso cuidado" style="margin-top:12px">${icono('info')}<span>Faltan datos. Completalos en <a href="#/mis-datos" data-cerrar>Mis datos</a> y en <a href="#/vehiculos" data-cerrar>Mis vehículos</a>.</span></div>` : ''}`);
  h.raiz.querySelector('[data-enviar]').addEventListener('click', async () => {
    const r = await compartirTexto(t.texto, 'Mis datos');
    if (r === 'copiado') toast('Datos copiados');
  });
  h.raiz.querySelector('[data-copiar-tarjeta]').addEventListener('click', async () => toast(await copiar(t.texto) ? 'Datos copiados' : 'No se pudo copiar'));
  return h;
}

/**
 * Hoja para avisarle del siniestro a la aseguradora propia: llamar, o mandar el aviso ya redactado.
 * `alAvisar(numero)` se llama cuando la persona marca que ya avisó.
 */
export function hojaAviso(legajo, alAvisar) {
  const texto = avisoAseguradora(legajo);
  const previo = legajo.hecho.avisoAseguradora ?? {};
  const h = hoja(html`<h2>Avisar a mi aseguradora</h2>
    <p class="chico">Avisá enseguida y hacé la denuncia formal dentro de los 5 días corridos. Contá los hechos: no hace falta que digas quién tuvo la culpa.</p>
    <div style="margin-top:12px">${botonesSeguro(legajo.vehiculo, { cuantas: 4 })}</div>
    <details class="acordeon" style="margin-top:14px" open><summary>Aviso ya redactado con los datos del legajo</summary>
      <div class="dentro"><pre class="texto-aviso">${texto}</pre>
        <div class="btn-fila" style="margin-top:10px">
          <button class="btn claro chico" data-copiar-aviso>${icono('copiar')} Copiar</button>
          <button class="btn claro chico" data-compartir-aviso>${icono('compartir')} Enviar</button>
        </div></div></details>
    <form class="tarjeta pila" id="f-aviso" style="margin-top:14px">
      <label class="campo"><span>N.º de siniestro que te dieron (opcional)</span><input name="numero" value="${previo.numero ?? ''}" autocomplete="off"></label>
      <button class="btn verde ancho" type="submit">${icono('ok')} ${previo.hecho ? 'Guardar' : 'Ya avisé'}</button>
    </form>`);
  h.raiz.querySelector('[data-copiar-aviso]').addEventListener('click', async () => toast(await copiar(texto) ? 'Aviso copiado' : 'No se pudo copiar'));
  h.raiz.querySelector('[data-compartir-aviso]').addEventListener('click', async () => {
    const r = await compartirTexto(texto, `Aviso de siniestro · ${legajo.numero}`);
    if (r === 'copiado') toast('Aviso copiado');
  });
  h.raiz.querySelector('#f-aviso').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const numero = new FormData(ev.currentTarget).get('numero').trim();
    h.cerrar();
    await alAvisar(numero);
  });
  montarAsistencia(h.raiz);
  return h;
}

/** Entrega un .ics para que el calendario del teléfono avise. `eventos`: salida de eventoDeDia(). */
export async function alCalendario(nombre, eventos) {
  const blob = new Blob([armarICS(eventos)], { type: 'text/calendar' });
  const r = await entregarArchivo(`${nombre}.ics`, blob, 'Recordatorio de MV Tránsito');
  if (r === 'descargado') toast('Recordatorio descargado: abrilo para sumarlo a tu calendario', 3600);
  return r;
}

/** Conecta, dentro de `raiz`, lo que estas piezas dejan marcado con atributos data-*. */
export function montarAsistencia(raiz, { vehiculo = null, lugar = '' } = {}) {
  raiz.querySelectorAll('[data-simulada]').forEach((b) => b.addEventListener('click', () => {
    toast(`Demo: con tu seguro real, «${b.dataset.simulada}» abre su teléfono o su chat.`, 3600);
  }));
  raiz.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', async () => {
    toast(await copiar(b.dataset.copiar) ? `${b.dataset.que ?? 'Dato'} copiado` : 'No se pudo copiar');
  }));
  raiz.querySelectorAll('[data-avisar-contacto]').forEach((b) => b.addEventListener('click', () => avisarContacto({ lugar })));
  raiz.querySelectorAll('[data-tarjeta]').forEach((b) => b.addEventListener('click', () => hojaTarjeta(vehiculo ?? estado.vehiculos[0] ?? null)));
}

// Centro de emergencia: lo que se necesita en los primeros minutos, a un toque y sin escribir nada.

import { estado, listarLegajos } from '../estado.js';
import { empezarSiniestro } from '../siniestro.js';
import { html, icono, hoja, toast } from '../ui.js';
import { tarjetaSeguro, montarAsistencia, hojaTarjeta, trasUbicar } from '../asistir.js';
import { compartirTexto } from '../plataforma.js';
import { CERCA, enlaceCerca, mensajeUbicacion } from '../../core/asistencia.js';
import { EMERGENCIAS, EN_RUTA } from '../../core/directorio.js';
import { enlaceTel } from '../../core/enlaces.js';

export async function vista({ ir }) {
  const u = estado.usuario;
  const vehiculos = estado.vehiculos;
  const enCalle = (await listarLegajos()).find((l) => l.estado === 'en_calle');
  const principal = EMERGENCIAS.find((e) => e.principal);
  const contacto = u.contacto?.nombre ? u.contacto.nombre.split(' ')[0] : null;

  return {
    titulo: 'Emergencia', atras: '#/inicio',
    html: html`
    <a class="sos" id="llamar-911" href="${enlaceTel(principal.telefono)}" style="text-decoration:none">
      <span class="pulso">${icono('telefono')}</span>
      <span><b>Llamar al 911</b><span>Heridos, fuego o riesgo. Funciona aunque no tengas saldo.</span></span></a>

    ${enlaceTel(u.emergencia?.telefono) ? html`<a class="item" id="llamar-emergencia" href="${enlaceTel(u.emergencia.telefono)}" style="margin-top:12px">
      <span class="ic" style="background:var(--rojo-suave);color:var(--rojo)">${icono('cruz')}</span>
      <span class="cuerpo"><b>${u.emergencia.nombre || 'Tu emergencia médica'}</b><small>${u.emergencia.telefono} · tu servicio de emergencia móvil</small></span>
      <span class="flecha">${icono('telefono')}</span></a>` : ''}

    <div class="seccion"><h2>Tu seguro</h2>
      ${vehiculos.length ? vehiculos.map((v) => tarjetaSeguro(v, { cuantas: 4 })) : tarjetaSeguro(null)}
    </div>

    <div class="seccion"><h2>Avisá y compartí</h2>
      <div class="accesos">
        <button class="acceso" data-avisar-contacto><span class="ic verde">${icono('whatsapp')}</span><b>Avisar a ${contacto ?? 'un contacto'}</b><small>${contacto ? 'Le llega tu ubicación por WhatsApp' : 'Elegí a quién mandarle tu ubicación'}</small></button>
        <button class="acceso" id="btn-ubicacion"><span class="ic">${icono('ubicacion')}</span><b>Compartir dónde estoy</b><small>El enlace al mapa, por la app que quieras</small></button>
        <button class="acceso" id="btn-tarjeta"><span class="ic violeta">${icono('tarjeta')}</span><b>Mis datos para el otro</b><small>Nombre, vehículo, seguro y póliza en pantalla</small></button>
        <a class="acceso" href="#/vera"><span class="ic ambar">${icono('chat')}</span><b>Preguntarle a Vera</b><small>Qué hacer y qué no, ahora</small></a>
      </div>
      ${contacto ? '' : html`<p class="mini" style="margin-top:8px">Cargá un contacto de confianza en <a href="#/mis-datos">Mis datos</a> y el aviso sale con un toque.</p>`}
    </div>

    <div class="seccion"><h2>Cerca tuyo, en el mapa</h2>
      <div class="cerca">${CERCA.map((c) => html`<a href="${enlaceCerca(c.id)}" target="_blank" rel="noopener" data-cerca="${c.id}">${icono(c.icono)}<span>${c.nombre}</span></a>`)}</div>
    </div>

    <div class="seccion"><h2>Si estás en una ruta nacional</h2>
      ${EN_RUTA.map((r) => html`<a class="item" href="${enlaceTel(r.telefono)}">
        <span class="ic" style="background:var(--amber-suave);color:#8a5800;font-weight:800;font-size:13px">${r.telefono}</span>
        <span class="cuerpo"><b>${r.nombre}</b><small style="white-space:normal">${r.para}</small></span></a>`)}
    </div>

    <div class="seccion">
      <button class="btn ambar ancho" id="btn-guia">${icono('mic')} ${enCalle ? 'Seguir el legajo con Vera' : 'Armar el legajo con Vera'}</button>
      <p class="mini centrado" style="margin-top:8px">Fotos, datos del otro conductor y testigos, paso a paso y por voz.</p>
    </div>`,
    montar(raiz) {
      montarAsistencia(raiz);
      raiz.querySelector('#btn-ubicacion').addEventListener('click', () => trasUbicar({
        titulo: 'Compartir dónde estoy', boton: 'Elegir a quién mandarla',
        accion: async (gps) => {
          if (!gps) { toast('No pude leer tu ubicación. Revisá el permiso de ubicación del teléfono.', 4000); return; }
          const r = await compartirTexto(mensajeUbicacion({ nombre: u.nombre, lat: gps.lat, lng: gps.lng }), 'Mi ubicación');
          toast(r === 'copiado' ? 'Ubicación copiada: pegala donde quieras' : r === 'sin_soporte' ? 'No se pudo compartir desde este equipo' : 'Listo');
        },
      }));
      raiz.querySelector('#btn-guia').addEventListener('click', () => empezarSiniestro(ir));
      raiz.querySelector('#btn-tarjeta').addEventListener('click', () => {
        if (vehiculos.length <= 1) { hojaTarjeta(vehiculos[0] ?? null); return; }
        const h = hoja(html`<h2>¿Los datos de qué vehículo?</h2><div class="lista">${vehiculos.map((v, i) => html`<button class="item" data-v="${i}"><span class="ic">${icono('auto')}</span>
          <span class="cuerpo"><b>${v.marca} ${v.modelo}</b><small>${v.matricula}</small></span></button>`)}</div>`);
        h.raiz.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { h.cerrar(); hojaTarjeta(vehiculos[+b.dataset.v]); }));
      });
    },
  };
}

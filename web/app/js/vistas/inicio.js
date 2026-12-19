import { estado, listarLegajos, nuevoLegajo } from '../estado.js';
import { html, icono, hoja } from '../ui.js';
import { TIPO_POR_ID, ESTADO_POR_ID } from '../../core/tipos.js';
import { plazoMasProximo, textoRestan } from '../../core/plazos.js';
import { completitud } from '../../core/legajo.js';
import { fechaCorta } from '../../core/texto.js';
import { contactoListo } from '../../core/config.js';

export async function vista({ ir }) {
  const legajos = await listarLegajos();
  const enCalle = legajos.find((l) => l.estado === 'en_calle');
  const alertas = legajos
    .map((l) => ({ l, p: plazoMasProximo(l) }))
    .filter((x) => x.p && x.p.estado === 'pronto' && x.l.estado !== 'cerrado')
    .sort((a, b) => a.p.restan - b.p.restan).slice(0, 2);
  const nombre = (estado.usuario?.nombre ?? '').split(' ')[0];
  const sinVehiculo = estado.vehiculos.length === 0;
  const faltaContacto = !contactoListo(estado.config.abogado) && !contactoListo(estado.config.escribano);

  return {
    titulo: 'MV Tránsito',
    html: html`
    <h1 class="titulo">Hola, ${nombre || 'bienvenido'}</h1>
    <p class="subtitulo">Ojalá no la necesites. Pero si pasa, acá está todo.</p>

    <div class="seccion" style="margin-top:16px">
      <button class="sos" id="btn-sos">
        <span class="pulso">${icono('alerta')}</span>
        <span><b>Tuve un siniestro</b><span>Vera te guía paso a paso y arma el legajo</span></span>
      </button>
    </div>

    ${enCalle ? html`<div class="seccion"><a class="item" href="#/siniestro/${enCalle.id}">
      <span class="ic" style="background:var(--rojo-suave);color:var(--rojo)">${icono('reloj')}</span>
      <span class="cuerpo"><b>Seguir donde quedaste</b><small>${TIPO_POR_ID[enCalle.tipo].nombre} · ${enCalle.numero}</small></span>
      <span class="flecha">${icono('flecha')}</span></a></div>` : ''}

    ${alertas.length ? html`<div class="seccion"><h2>Plazos que se acercan</h2><div class="lista">
      ${alertas.map(({ l, p }) => html`<a class="item" href="#/legajo/${l.id}/plazos">
        <span class="ic" style="background:var(--amber-suave);color:#8a5800">${icono('reloj')}</span>
        <span class="cuerpo"><b>${p.nombre}</b><small>${l.numero} · ${textoRestan(p.restan)} (${fechaCorta(p.vence)})</small></span>
        <span class="flecha">${icono('flecha')}</span></a>`)}
    </div></div>` : ''}

    ${sinVehiculo ? html`<div class="seccion"><div class="aviso cuidado">${icono('auto')}<span><b>Cargá tu vehículo y tu seguro ahora</b>, con tiempo. En un siniestro ya quedan anotados. <a href="#/vehiculos">Cargarlo</a></span></div></div>` : ''}

    <div class="seccion"><h2>Accesos</h2>
      <div class="accesos">
        <a class="acceso" href="#/vera"><span class="ic ambar">${icono('chat')}</span><b>Preguntale a Vera</b><small>Seguros, SOA, plazos y qué hacer</small></a>
        <a class="acceso" href="#/vehiculos"><span class="ic">${icono('auto')}</span><b>Mis vehículos</b><small>${estado.vehiculos.length ? `${estado.vehiculos.length} cargado${estado.vehiculos.length > 1 ? 's' : ''}` : 'Marca, matrícula y seguro'}</small></a>
        <a class="acceso" href="#/profesionales"><span class="ic violeta">${icono('balanza')}</span><b>Abogado y escribano</b><small>${estado.config.abogado.nombre} · ${estado.config.escribano.nombre}</small></a>
        <a class="acceso" href="#/aprender"><span class="ic verde">${icono('brujula')}</span><b>Casos 360°</b><small>Cómo se atiende cada tipo de siniestro</small></a>
        <a class="acceso" href="#/directorio"><span class="ic rojo">${icono('telefono')}</span><b>Emergencias y seguros</b><small>Teléfonos verificados, a un toque</small></a>
        <a class="acceso" href="#/legajos"><span class="ic">${icono('carpeta')}</span><b>Mis legajos</b><small>${legajos.length ? `${legajos.length} caso${legajos.length > 1 ? 's' : ''}` : 'Todavía no tenés ninguno'}</small></a>
      </div>
    </div>

    ${legajos.length ? html`<div class="seccion"><h2>Último movimiento</h2><div class="lista">
      ${[...legajos].sort((a, b) => (a.actualizado < b.actualizado ? 1 : -1)).slice(0, 2).map((l) => html`<a class="item" href="#/legajo/${l.id}">
        <span class="ic">${icono(TIPO_POR_ID[l.tipo].icono)}</span>
        <span class="cuerpo"><b>${TIPO_POR_ID[l.tipo].nombre}</b><small>${l.numero} · ${ESTADO_POR_ID[l.estado].nombre} · ${completitud(l).porcentaje}% completo</small></span>
        <span class="flecha">${icono('flecha')}</span></a>`)}
    </div></div>` : ''}

    ${faltaContacto && !estado.usuario?.demo ? html`<p class="mini centrado" style="margin-top:18px">Los contactos del abogado y del escribano todavía no están cargados. Se configuran en Más → Configuración.</p>` : ''}
    `,
    montar(raiz) {
      const empezar = async (vehiculo) => {
        const l = await nuevoLegajo('choque', vehiculo);
        ir(`#/siniestro/${l.id}`);
      };
      raiz.querySelector('#btn-sos').addEventListener('click', () => {
        if (enCalle) { ir(`#/siniestro/${enCalle.id}`); return; }
        if (estado.vehiculos.length <= 1) { empezar(estado.vehiculos[0] ?? null); return; }
        const h = hoja(html`<h2>¿En qué vehículo ibas?</h2><div class="lista">
          ${estado.vehiculos.map((v, i) => html`<button class="item" data-v="${i}"><span class="ic">${icono('auto')}</span>
            <span class="cuerpo"><b>${v.marca} ${v.modelo}</b><small>${v.matricula}</small></span></button>`)}
          <button class="item" data-v="-1"><span class="ic" style="background:#edf1f6;color:var(--gris)">${icono('persona')}</span>
            <span class="cuerpo"><b>En ninguno de estos</b><small>Iba a pie, de pasajero o en otro vehículo</small></span></button>
        </div>`);
        h.raiz.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { h.cerrar(); empezar(estado.vehiculos[+b.dataset.v] ?? null); }));
      });
    },
  };
}

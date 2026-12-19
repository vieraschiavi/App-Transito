import { estado, listarLegajos } from '../estado.js';
import { empezarSiniestro } from '../siniestro.js';
import { html, icono, hoja } from '../ui.js';
import { TIPO_POR_ID, ESTADO_POR_ID } from '../../core/tipos.js';
import { plazoMasProximo, textoRestan } from '../../core/plazos.js';
import { completitud } from '../../core/legajo.js';
import { fechaCorta } from '../../core/texto.js';
import { contactoListo } from '../../core/config.js';
import { seguroDe, vencimientos, preparacion } from '../../core/asistencia.js';
import { EMERGENCIAS } from '../../core/directorio.js';
import { enlaceTel } from '../../core/enlaces.js';
import { montarAsistencia, tarjetaSeguro } from '../asistir.js';

export async function vista({ ir }) {
  const legajos = await listarLegajos();
  const enCalle = legajos.find((l) => l.estado === 'en_calle');
  const alertas = legajos
    .map((l) => ({ l, p: plazoMasProximo(l) }))
    .filter((x) => x.p && ['pronto', 'vencido'].includes(x.p.estado) && x.l.estado !== 'cerrado')
    .sort((a, b) => a.p.restan - b.p.restan).slice(0, 2);
  const nombre = (estado.usuario?.nombre ?? '').split(' ')[0];
  const faltaContacto = !contactoListo(estado.config.abogado) && !contactoListo(estado.config.escribano);
  const principal = estado.vehiculos[0] ?? null;
  const seguro = seguroDe(principal, { demo: Boolean(estado.usuario?.demo) });
  const porVencer = vencimientos({ vehiculos: estado.vehiculos, usuario: estado.usuario }).filter((v) => v.estado !== 'ok');
  const prep = preparacion({ usuario: estado.usuario, vehiculos: estado.vehiculos });
  const pendiente = prep.pasos.find((p) => !p.hecho);
  const nueveOnce = EMERGENCIAS.find((e) => e.principal);
  const contacto = estado.usuario?.contacto?.nombre?.split(' ')[0];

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

    <div class="rapidos" aria-label="Ayuda inmediata">
      <a href="${enlaceTel(nueveOnce.telefono)}" class="rojo" id="rapido-911">${icono('telefono')}<b>911</b><small>Emergencia</small></a>
      <button id="rapido-seguro">${icono('escudo')}<b>Mi seguro</b><small>${seguro.nombre ? seguro.nombre.replace(/\s*\(demo\)/, '') : 'Cargarlo'}</small></button>
      <button data-avisar-contacto>${icono('whatsapp')}<b>Avisar</b><small>${contacto ? `a ${contacto}` : 'mi ubicación'}</small></button>
      <a href="#/sos">${icono('cruz')}<b>Más ayuda</b><small>Grúa, mapa…</small></a>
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

    ${porVencer.length ? html`<div class="seccion"><h2>Vencimientos</h2><div class="lista">
      ${porVencer.map((v) => html`<a class="item" href="${v.ruta}" data-vence="${v.id}">
        <span class="ic" style="background:${v.estado === 'vencido' ? 'var(--rojo-suave);color:var(--rojo)' : 'var(--amber-suave);color:#8a5800'}">${icono('campana')}</span>
        <span class="cuerpo"><b>${v.titulo}</b><small>${v.restan < 0 ? `Venció el ${fechaCorta(`${v.vence}T12:00:00`)}` : `${textoRestan(v.restan)[0].toUpperCase()}${textoRestan(v.restan).slice(1)} · ${fechaCorta(`${v.vence}T12:00:00`)}`} · ${v.detalle}</small></span>
        <span class="flecha">${icono('flecha')}</span></a>`)}
    </div></div>` : ''}

    ${prep.completa ? '' : html`<div class="seccion"><a class="preparate" href="${pendiente.ruta}">
      <span class="anillo" style="--avance:${Math.round((prep.hechos / prep.pasos.length) * 100)}"><b>${prep.hechos}/${prep.pasos.length}</b></span>
      <span class="crece"><b>Dejá todo listo antes de necesitarlo</b>
        <small>Sigue: ${pendiente.titulo.toLowerCase()}. ${pendiente.detalle}.</small></span>
      <span class="flecha">${icono('flecha')}</span></a></div>`}

    <div class="seccion"><h2>Accesos</h2>
      <div class="accesos">
        <a class="acceso" href="#/vera"><span class="ic ambar">${icono('chat')}</span><b>Preguntale a Vera</b><small>Seguros, SOA, plazos y qué hacer</small></a>
        <a class="acceso" href="#/vehiculos"><span class="ic">${icono('auto')}</span><b>Mis vehículos</b><small>${estado.vehiculos.length ? `${estado.vehiculos.length} cargado${estado.vehiculos.length > 1 ? 's' : ''}` : 'Marca, matrícula y seguro'}</small></a>
        <a class="acceso" href="#/profesionales"><span class="ic violeta">${icono('balanza')}</span><b>Abogado y escribano</b><small>${estado.config.abogado.nombre} · ${estado.config.escribano.nombre}</small></a>
        <a class="acceso" href="#/aprender"><span class="ic verde">${icono('brujula')}</span><b>Casos 360°</b><small>Cómo se atiende cada tipo de siniestro</small></a>
        <a class="acceso" href="#/sos"><span class="ic rojo">${icono('cruz')}</span><b>Centro de emergencia</b><small>911, tu seguro, grúa y mapa cercano</small></a>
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
      montarAsistencia(raiz, { vehiculo: principal });
      raiz.querySelector('#rapido-seguro').addEventListener('click', () => {
        if (!estado.vehiculos.length) { ir('#/vehiculos'); return; }
        const h = hoja(html`<h2>Mi seguro</h2>${estado.vehiculos.map((v) => tarjetaSeguro(v, { cuantas: 4 }))}
          <a class="btn claro ancho" href="#/directorio" data-cerrar style="margin-top:12px">${icono('telefono')} Ver todas las aseguradoras</a>`);
        montarAsistencia(h.raiz);
      });
      raiz.querySelector('#btn-sos').addEventListener('click', () => empezarSiniestro(ir));
    },
  };
}

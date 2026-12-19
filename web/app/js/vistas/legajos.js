import { listarLegajos } from '../estado.js';
import { html, icono } from '../ui.js';
import { TIPO_POR_ID, ESTADO_POR_ID } from '../../core/tipos.js';
import { completitud } from '../../core/legajo.js';
import { plazoMasProximo, textoRestan } from '../../core/plazos.js';
import { fechaCorta } from '../../core/texto.js';

export function tarjetaLegajo(l, destino = `#/legajo/${l.id}`) {
  const e = ESTADO_POR_ID[l.estado];
  const c = completitud(l);
  const p = l.estado === 'cerrado' ? null : plazoMasProximo(l);
  return html`<a class="tarjeta" href="${destino}" style="display:block;text-decoration:none;color:inherit" data-estado="${l.estado}">
    <div class="fila"><span class="ic" style="width:44px;height:44px;border-radius:13px;display:grid;place-items:center;background:var(--azul-suave);color:var(--azul);flex:0 0 auto">${icono(TIPO_POR_ID[l.tipo].icono, 'width="22" height="22"')}</span>
      <div class="crece"><h3>${TIPO_POR_ID[l.tipo].nombre}</h3><p class="mini mono"><span class="junto">${l.numero}</span> · <span class="junto">${fechaCorta(l.hecho.fecha)}</span></p></div>
      <span class="chip ${e.color}">${e.nombre}</span></div>
    ${l.hecho.lugar.texto ? html`<p class="chico" style="margin-top:8px">${l.hecho.lugar.texto}</p>` : ''}
    <div class="fila" style="margin-top:10px"><div class="progreso crece"><i style="width:${c.porcentaje}%"></i></div><span class="mini">${c.porcentaje}%</span></div>
    <div class="chips" style="margin-top:10px">
      <span class="chip gris">${l.evidencias.length} foto${l.evidencias.length === 1 ? '' : 's'}</span>
      ${l.hecho.lesionados ? html`<span class="chip rojo">Con lesionados</span>` : ''}
      ${l.sello ? html`<span class="chip verde">Sellado</span>` : ''}
      ${p && p.estado === 'pronto' ? html`<span class="chip ambar">${p.nombre.split(' (')[0]}: ${textoRestan(p.restan)}</span>` : ''}
      ${l.notasExperto.length ? html`<span class="chip violeta">${l.notasExperto.length} nota${l.notasExperto.length > 1 ? 's' : ''} del profesional</span>` : ''}
    </div></a>`;
}

export async function vista() {
  const legajos = await listarLegajos();
  return {
    titulo: 'Mis legajos',
    html: html`
    <p class="subtitulo" style="margin-top:0">Cada siniestro queda como un legajo: evidencia, datos, plazos y todo lo que se hizo.</p>
    <div class="seccion">${legajos.length ? legajos.map((l) => tarjetaLegajo(l))
    : html`<div class="vacio">${icono('carpeta')}<p class="fuerte">Todavía no tenés legajos</p><p class="chico">Ojalá siga así. Si pasa algo, tocá “Tuve un siniestro” en Inicio.</p>
        <p style="margin-top:14px"><a class="btn claro" href="#/aprender">Ver cómo se atiende cada caso</a></p></div>`}</div>`,
  };
}

// Casos 360°: cómo se atiende cada tipo de siniestro de punta a punta, y las guías de consulta.

import { html, icono, formato } from '../ui.js';
import { decir } from '../voz.js';
import { TIPOS, TIPO_POR_ID, CATEGORIA_POR_ID } from '../../core/tipos.js';
import { RUTAS, FOTOS_POR_TIPO, pasosPara } from '../../core/guia.js';
import { KB, KB_POR_ID, TEMAS, FECHA_VERIFICACION } from '../../core/kb.js';
import { fechaCorta } from '../../core/texto.js';
import { listarLegajos } from '../estado.js';

async function detalle(tipoId) {
  const t = TIPO_POR_ID[tipoId];
  const r = RUTAS[tipoId];
  const ejemplo = (await listarLegajos()).find((l) => l.tipo === tipoId && l.demo);
  return {
    titulo: t.corto, atras: '#/aprender',
    html: html`
    <div class="legajo-cabeza"><span class="numero">Caso 360°</span><h1>${t.nombre}</h1><p class="meta">${t.resumen}</p></div>
    <div class="seccion"><h2>1 · En el lugar</h2><div class="tarjeta"><ol style="margin:0;padding-left:20px" class="pila">${r.enElLugar.map((p) => html`<li>${p}</li>`)}</ol>
      <p class="mini" style="margin-top:10px">Vera te pide ${pasosPara(tipoId).length} pasos en este tipo de caso.</p></div></div>
    <div class="seccion"><h2>2 · Fotos que se piden</h2><div class="chips">${FOTOS_POR_TIPO[tipoId].map((c) => html`<span class="chip">${CATEGORIA_POR_ID[c].nombre}</span>`)}</div></div>
    <div class="seccion"><h2>3 · A quién se reclama</h2><div class="tarjeta"><p style="color:var(--tinta)">${r.reclamo}</p></div></div>
    <div class="seccion"><h2>4 · La prueba que más pesa</h2><div class="aviso cuidado">${icono('sello')}<span>${r.pruebaClave}</span></div></div>
    <div class="seccion"><h2>5 · Cuándo entra cada profesional</h2>
      <div class="tarjeta"><div class="fila"><span class="ic" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--azul-suave);color:var(--azul);flex:0 0 auto">${icono('balanza', 'width="20" height="20"')}</span><div class="crece"><h3>Abogado</h3><p class="chico">${r.abogado}</p></div></div></div>
      <div class="tarjeta"><div class="fila"><span class="ic" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--violeta-suave);color:var(--violeta);flex:0 0 auto">${icono('pluma', 'width="20" height="20"')}</span><div class="crece"><h3>Escribano</h3><p class="chico">${r.escribano}</p></div></div></div></div>
    <div class="seccion"><h2>6 · Lo que dice la norma</h2>${r.kb.map((id) => KB_POR_ID[id]).map((e) => html`<details class="acordeon"><summary>${e.titulo}</summary><div class="dentro">${formato(e.respuesta)}
      ${e.fuentes.length ? html`<p class="mini" style="margin-top:8px">Fuente: ${e.fuentes.map((f, i) => html`${i ? ' · ' : ''}<a href="${f.u}" target="_blank" rel="noopener">${f.t}</a>`)}</p>` : ''}
      <button class="btn claro chico" data-oir="${e.id}" style="margin-top:10px">${icono('sonido')} Escuchar a Vera</button></div></details>`)}</div>
    ${ejemplo ? html`<div class="seccion"><a class="btn ambar ancho" href="#/legajo/${ejemplo.id}">${icono('carpeta')} Ver un legajo de ejemplo de este caso</a></div>` : ''}`,
    montar(raiz) {
      raiz.querySelectorAll('[data-oir]').forEach((b) => b.addEventListener('click', () => decir(`kb_${b.dataset.oir}`, KB_POR_ID[b.dataset.oir].voz, { forzar: true })));
    },
  };
}

export async function vista({ params }) {
  if (params[0] && TIPO_POR_ID[params[0]]) return detalle(params[0]);
  return {
    titulo: 'Casos 360°', atras: '#/inicio',
    html: html`
    <p class="subtitulo" style="margin-top:0">Elegí un tipo de siniestro y mirá el recorrido completo: qué se hace en el lugar, a quién se reclama, qué prueba pesa y cuándo entra cada profesional.</p>
    <div class="seccion lista">${TIPOS.map((t) => html`<a class="item" href="#/aprender/${t.id}"><span class="ic">${icono(t.icono)}</span>
      <span class="cuerpo"><b>${t.nombre}</b><small>${t.resumen}</small></span><span class="flecha">${icono('flecha')}</span></a>`)}</div>
    <div class="seccion"><h2>Video</h2><video controls preload="metadata" playsinline poster="video/mv-transito-demo.jpg"><source src="video/mv-transito-demo.mp4" type="video/mp4"></video>
      <p class="mini" style="margin-top:6px">La demo completa en dos minutos. Necesita conexión.</p></div>
    <div class="seccion"><h2>Guías de consulta</h2>
      ${Object.entries(TEMAS).map(([id, nombre]) => html`<details class="acordeon"><summary>${nombre}</summary><div class="dentro">
        ${KB.filter((e) => e.tema === id).map((e) => html`<details class="acordeon" style="box-shadow:none;border:1px solid var(--linea)"><summary>${e.titulo}</summary><div class="dentro">${formato(e.respuesta)}
          ${e.fuentes.length ? html`<p class="mini" style="margin-top:8px">Fuente: ${e.fuentes.map((f, i) => html`${i ? ' · ' : ''}<a href="${f.u}" target="_blank" rel="noopener">${f.t}</a>`)}</p>` : ''}</div></details>`)}</div></details>`)}
      <p class="mini centrado" style="margin-top:12px">Normativa leída en las fuentes oficiales el ${fechaCorta(`${FECHA_VERIFICACION}T12:00:00`)}. Orientación general: no reemplaza el asesoramiento profesional.</p></div>`,
  };
}

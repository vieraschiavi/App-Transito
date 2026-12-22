// Detalle de un legajo: resumen, evidencia, partes, plazos, bitácora y el seguimiento del profesional.

import { estado, leerLegajo, guardarLegajo, borrarLegajo, actorActual } from '../estado.js';
import { cambiarVehiculoDelLegajo } from '../siniestro.js';
import { html, icono, hoja, toast, leerFormulario, confirmar, formato, visorFoto, unaVez } from '../ui.js';
import { cargarEvidencias, borrarEvidencia, elegirArchivos, urlDe, procedencia } from '../evidencias.js';
import { derivar, exportarLegajoHTML, exportarLegajoDatos } from '../derivar.js';
import { TIPO_POR_ID, ESTADOS, ESTADO_POR_ID, CATEGORIAS_FOTO, CATEGORIA_POR_ID } from '../../core/tipos.js';
import { completitud, actualizarHecho, anotar, agregarTercero, quitarTercero, agregarTestigo, quitarTestigo, cambiarEstado, agregarNotaExperto, marcarDocumentacion, marcarRespuestaReclamo } from '../../core/legajo.js';
import { plazosDe, textoRestan } from '../../core/plazos.js';
import { sellar, selloVigente } from '../../core/hash.js';
import { fechaLarga, fechaCorta } from '../../core/texto.js';
import { enlaceMapa } from '../../core/enlaces.js';
import { RUTAS } from '../../core/guia.js';
import { ASEGURADORAS } from '../../core/directorio.js';
import { eventoDeDia, diaDe } from '../../core/calendario.js';
import { botonesSeguro, hojaAviso, alCalendario, montarAsistencia } from '../asistir.js';

const PESTANAS = [['resumen', 'Resumen'], ['evidencia', 'Evidencia'], ['partes', 'Partes'], ['plazos', 'Plazos'], ['bitacora', 'Bitácora'], ['profesional', 'Profesional']];
const ACTOR = { cliente: 'Vos', vera: 'Vera', experto: 'Profesional', sistema: 'Sistema' };
const paraInput = (iso) => { const f = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}T${p(f.getHours())}:${p(f.getMinutes())}`; };

export async function vista({ params, ir }) {
  let legajo = await leerLegajo(params[0]);
  if (!legajo) { ir('#/legajos'); return null; }
  let pestana = PESTANAS.some(([id]) => id === params[1]) ? params[1] : 'resumen';
  let selloOk = legajo.sello ? await selloVigente(legajo) : false;

  // Un solo legajo en memoria: cada cambio se aplica sobre él en el momento y después se escribe.
  const aplicar = async (fn) => { legajo = fn(legajo); await guardarLegajo(legajo); selloOk = legajo.sello ? await selloVigente(legajo) : false; return legajo; };
  const acceso = { leer: () => legajo, aplicar };

  return {
    titulo: legajo.numero, atras: estado.experto ? '#/experto' : '#/legajos',
    html: html`<div id="legajo"></div>`,
    montar(raiz) {
      const cont = raiz.querySelector('#legajo');

      const cuerpos = {
        resumen: () => {
          const h = legajo.hecho;
          const c = completitud(legajo);
          const ruta = RUTAS[legajo.tipo];
          return html`
          ${legajo.estado === 'en_calle' ? html`<a class="btn rojo ancho" href="#/siniestro/${legajo.id}" style="margin-bottom:12px">${icono('mic')} Seguir la guía con Vera</a>` : ''}
          ${c.faltan.length ? html`<div class="aviso cuidado" style="margin-bottom:12px">${icono('info')}<span><b>Para completar:</b> ${c.faltan.map((f) => f.nombre.toLowerCase()).join(', ')}.</span></div>` : ''}
          <div class="tarjeta"><div class="fila"><h3 class="crece">El hecho</h3><button class="btn fantasma chico" id="btn-editar">${icono('lapiz')} Editar</button></div>
            <div class="dato"><span>Fecha</span><b>${fechaLarga(h.fecha, { hora: true })}</b></div>
            <div class="dato"><span>Lugar</span><b>${h.lugar.texto || 'Sin cargar'}${h.lugar.lat != null ? html` · <a href="${enlaceMapa(h.lugar.lat, h.lugar.lng)}" target="_blank" rel="noopener">ver mapa</a>` : ''}</b></div>
            <div class="dato"><span>Lesionados</span><b>${h.lesionados === null ? 'Sin dato' : h.lesionados ? `Sí${h.lesionadosDetalle ? ` · ${h.lesionadosDetalle}` : ''}` : 'No'}</b></div>
            <div class="dato"><span>Policía</span><b>${h.policia.intervino === null ? 'Sin dato' : h.policia.intervino ? [h.policia.seccional || 'Intervino', h.policia.novedad && `novedad ${h.policia.novedad}`].filter(Boolean).join(' · ') : 'No intervino'}</b></div>
            <div class="dato"><span>Aviso al seguro</span><b>${h.avisoAseguradora?.hecho ? `Hecho${h.avisoAseguradora.numero ? ` · n.º ${h.avisoAseguradora.numero}` : ''}` : 'Pendiente'}</b></div>
            ${h.relato ? html`<hr class="sep"><p class="chico" style="color:var(--tinta)">${h.relato}</p>` : ''}
          </div>
          <div class="tarjeta"><div class="fila"><h3 class="crece">Tu vehículo</h3><button class="btn fantasma chico" id="btn-vehiculo">${icono('lapiz')} ${legajo.vehiculo ? 'Cambiar' : 'Agregar'}</button></div>
            ${legajo.vehiculo ? html`<div class="dato"><span>Vehículo</span><b>${legajo.vehiculo.marca} ${legajo.vehiculo.modelo} ${legajo.vehiculo.anio}</b></div>
              <div class="dato"><span>Matrícula</span><b>${legajo.vehiculo.matricula}</b></div>
              <div class="dato"><span>Seguro</span><b>${legajo.vehiculo.cobertura === 'ninguno' ? 'Sin seguro' : [legajo.vehiculo.aseguradora, legajo.vehiculo.poliza].filter(Boolean).join(' · ') || 'Sin cargar'}</b></div>
              ${legajo.vehiculo.cobertura !== 'ninguno' && legajo.vehiculo.aseguradora ? html`<div style="margin-top:12px">${botonesSeguro(legajo.vehiculo, { cuantas: 2 })}</div>
                <button class="btn ${h.avisoAseguradora?.hecho ? 'claro' : 'ambar'} ancho" id="btn-aviso" style="margin-top:10px">${icono('documento')} ${h.avisoAseguradora?.hecho ? 'Ver el aviso a mi aseguradora' : 'Avisar a mi aseguradora'}</button>` : ''}`
    : html`<p class="chico" style="margin-top:6px">Este legajo no tiene un vehículo tuyo. Si ibas en el tuyo, agregalo: de él salen tu seguro y el plazo para avisarle.</p>`}
          </div>
          <div class="tarjeta"><h3>Cómo sigue un caso así</h3>
            <p class="chico" style="margin-top:6px"><b>A quién se reclama:</b> ${ruta.reclamo}</p>
            <p class="chico" style="margin-top:6px"><b>La prueba que más pesa:</b> ${ruta.pruebaClave}</p>
            <p class="chico" style="margin-top:6px"><b>Abogado:</b> ${ruta.abogado}</p>
            <p class="chico" style="margin-top:6px"><b>Escribano:</b> ${ruta.escribano}</p>
          </div>
          <div class="seccion pila">
            <button class="btn wsp ancho" id="btn-abogado">${icono('balanza')} Enviar al abogado</button>
            <button class="btn claro ancho" id="btn-escribano">${icono('pluma')} Pedir un acta al escribano</button>
            <a class="btn claro ancho" href="#/vera/${legajo.id}">${icono('chat')} Consultar a Vera sobre este caso</a>
            <button class="btn claro ancho" id="btn-exportar">${icono('compartir')} Exportar el legajo</button>
            <button class="btn fantasma ancho" id="btn-borrar" style="color:var(--rojo)">${icono('basura')} Borrar este legajo</button>
          </div>`;
        },

        evidencia: () => html`
          <div class="tarjeta"><div class="fila"><span class="ic" style="width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:${legajo.sello && selloOk ? 'var(--verde-suave)' : 'var(--amber-suave)'};color:${legajo.sello && selloOk ? 'var(--verde)' : '#8a5800'};flex:0 0 auto">${icono('sello', 'width="22" height="22"')}</span>
            <div class="crece"><h3>${legajo.sello && selloOk ? 'Legajo sellado' : legajo.evidencias.length ? 'Sin sellar' : 'Sin evidencia todavía'}</h3>
              ${legajo.sello && selloOk ? html`<p class="mini">${fechaLarga(legajo.sello.ts, { hora: true })} · ${legajo.sello.archivos} archivo(s)</p><p class="mono" style="margin-top:4px">${legajo.sello.hash}</p>`
    : html`<p class="chico">El sello es una huella del conjunto de archivos: si alguno cambia, deja de coincidir.</p>`}</div></div>
            ${legajo.evidencias.length && !(legajo.sello && selloOk) ? html`<button class="btn ambar ancho" id="btn-sellar" style="margin-top:12px">${icono('sello')} Sellar ahora</button>` : ''}
            <p class="mini" style="margin-top:10px">Prueba que los archivos no cambiaron desde que se cargaron. Para darle fecha cierta frente a terceros, el camino es un acta del escribano sobre estas huellas.</p>
          </div>
          <div class="btn-fila" style="margin:12px 0"><button class="btn" id="btn-sacar">${icono('camara')} Sacar foto</button><button class="btn claro" id="btn-galeria">${icono('subir')} Galería</button></div>
          ${CATEGORIAS_FOTO.map((cat) => {
    const mias = legajo.evidencias.filter((e) => e.categoria === cat.id);
    if (!mias.length) return '';
    return html`<div class="seccion" style="margin-top:16px"><h2>${cat.nombre} · ${mias.length}</h2><div class="fotos">
            ${mias.map((e) => html`<button class="foto" data-ver="${e.id}" aria-label="Ver ${cat.nombre}"><img data-src="${e.id}" alt="${cat.nombre}"><span class="sello">${(e.sha256 ?? '').slice(0, 8)}</span></button>`)}</div></div>`;
  })}
          ${legajo.evidencias.length ? '' : html`<div class="vacio">${icono('camara')}<p class="fuerte">Todavía no hay fotos</p><p class="chico">Sacalas antes de mover los vehículos, si se puede.</p></div>`}`,

        partes: () => html`
          <div class="seccion" style="margin-top:0"><h2>Terceros</h2>
          ${legajo.terceros.length ? legajo.terceros.map((t) => html`<div class="tarjeta"><div class="fila"><div class="crece"><h3>${t.nombre || t.matricula || 'Tercero'}</h3><p class="mini">${t.rol ?? ''}</p></div>
            <button class="btn fantasma chico" data-quitar-tercero="${t.id}" aria-label="Quitar a ${t.nombre || t.matricula || 'este tercero'}">${icono('basura')}</button></div>
            ${[['Cédula', t.ci], ['Teléfono', t.telefono], ['Matrícula', t.matricula], ['Vehículo', [t.marca, t.modelo].filter(Boolean).join(' ')], ['Aseguradora', t.aseguradora], ['Póliza', t.poliza]].filter(([, v]) => v).map(([k, v]) => html`<div class="dato"><span>${k}</span><b>${v}</b></div>`)}</div>`)
    : html`<p class="chico">No hay terceros cargados.</p>`}
          <button class="btn claro ancho" id="btn-tercero" style="margin-top:10px">${icono('persona')} Agregar tercero</button></div>
          <div class="seccion"><h2>Testigos</h2>
          ${legajo.testigos.length ? legajo.testigos.map((t) => html`<div class="tarjeta"><div class="fila"><div class="crece"><h3>${t.nombre || 'Testigo'}</h3><p class="chico">${[t.telefono, t.nota].filter(Boolean).join(' · ')}</p></div>
            <button class="btn fantasma chico" data-quitar-testigo="${t.id}" aria-label="Quitar a ${t.nombre || 'este testigo'}">${icono('basura')}</button></div></div>`)
    : html`<p class="chico">No hay testigos cargados.</p>`}
          <button class="btn claro ancho" id="btn-testigo" style="margin-top:10px">${icono('personas')} Agregar testigo</button></div>`,

        plazos: () => {
          const lista = plazosDe(legajo);
          return html`
          <div class="aviso info" style="margin-bottom:12px">${icono('info')}<span>Plazos generales de la ley, contados desde el ${fechaCorta(legajo.hecho.fecha)}. No contemplan interrupciones ni lo que diga tu póliza: confirmalos con el abogado y no esperes al límite.</span></div>
          ${lista.some((p) => p.estado !== 'cumplido' && p.restan >= 0) ? html`<button class="btn claro ancho" id="btn-cal-todos" style="margin-bottom:12px">${icono('calendario')} Llevar todos los plazos a mi calendario</button>` : ''}
          ${lista.map((p) => html`<div class="tarjeta plazo ${p.estado === 'pronto' ? 'pronto' : p.estado === 'vencido' ? 'vencido' : ''}">
            <div class="fila"><div class="crece"><h3>${p.nombre}</h3><p class="mini">Hasta el ${fechaLarga(p.vence)}</p></div>
              <span class="chip ${p.estado === 'cumplido' ? 'verde' : p.estado === 'vencido' ? 'rojo' : p.estado === 'pronto' ? 'ambar' : 'gris'}">${p.estado === 'cumplido' ? 'Cumplido' : p.estado === 'vencido' ? 'Vencido' : p.estado === 'pronto' ? 'Se acerca' : 'En plazo'}</span></div>
            ${p.estado === 'cumplido' ? '' : html`<p class="dias" style="margin-top:8px;color:${p.estado === 'vencido' ? 'var(--rojo)' : 'var(--tinta)'}">${textoRestan(p.restan)}</p>`}
            <p class="chico" style="margin-top:6px">${p.detalle}</p>
            <p class="mini" style="margin-top:6px"><a href="${p.url}" target="_blank" rel="noopener">${p.norma}</a></p>
            <div class="btn-fila" style="margin-top:10px">
              ${p.id === 'aviso_aseguradora' && p.estado !== 'cumplido' ? html`<button class="btn claro chico" data-avise>${icono('ok')} Ya avisé a mi aseguradora</button>` : ''}
              ${p.id === 'documentacion_aseguradora' ? html`<button class="btn claro chico" data-documentacion="${p.estado === 'cumplido' ? 'no' : 'si'}">${icono('ok')} ${p.estado === 'cumplido' ? 'Marcar como pendiente' : 'Ya entregué la documentación'}</button>` : ''}
              ${p.id === 'respuesta_soa' ? html`<button class="btn claro chico" data-respondio="${p.estado === 'cumplido' ? 'no' : 'si'}">${icono('ok')} ${p.estado === 'cumplido' ? 'Marcar como pendiente' : 'La aseguradora ya respondió'}</button>` : ''}
              ${p.estado !== 'cumplido' && p.restan >= 0 ? html`<button class="btn claro chico" data-cal="${p.id}" aria-label="Recordarme: ${p.nombre}">${icono('calendario')} Recordarme</button>` : ''}
            </div>
          </div>`)}`;
        },

        bitacora: () => html`<p class="chico" style="margin-bottom:14px">Todo lo que pasó con este legajo, en orden. No se puede editar.</p>
          <ol class="linea-tiempo">${[...legajo.bitacora].reverse().map((b) => html`<li class="${b.actor}"><time>${fechaLarga(b.ts, { hora: true })} · ${ACTOR[b.actor] ?? b.actor}</time><b>${b.accion}</b>${b.detalle ? html`<small>${b.detalle}</small>` : ''}</li>`)}</ol>`,

        profesional: () => html`
          <div class="tarjeta"><h3>Estado del caso</h3>
            <div class="fila" style="margin-top:8px"><span class="chip ${ESTADO_POR_ID[legajo.estado].color}">${ESTADO_POR_ID[legajo.estado].nombre}</span><p class="chico crece">${ESTADO_POR_ID[legajo.estado].detalle}</p></div>
            ${estado.experto ? html`<label class="campo" style="margin-top:12px"><span>Cambiar estado</span><select id="sel-estado">${ESTADOS.map((e) => html`<option value="${e.id}" ${e.id === legajo.estado ? html`selected` : ''}>${e.nombre}</option>`)}</select></label>` : ''}
          </div>
          ${legajo.derivaciones.length ? html`<div class="tarjeta"><h3>Envíos</h3>${legajo.derivaciones.map((d) => html`<div class="dato"><span>${fechaCorta(d.ts)}</span><b>Al ${d.a} · ${d.canal}</b></div>`)}</div>` : ''}
          <div class="seccion"><h2>Notas del profesional</h2>
          ${legajo.notasExperto.length ? [...legajo.notasExperto].reverse().map((n) => html`<div class="tarjeta"><p class="mini">${fechaLarga(n.ts, { hora: true })} · ${n.autor}</p><div style="margin-top:6px">${formato(n.texto)}</div></div>`)
    : html`<p class="chico">Todavía no hay notas. Cuando el abogado o el escribano tomen el caso, sus indicaciones quedan acá.</p>`}
          ${estado.experto ? html`<form class="tarjeta pila" id="f-nota" style="margin-top:12px"><label class="campo"><span>Nueva nota para el cliente</span><textarea name="texto" required minlength="3" placeholder="Indicaciones, pedidos de documentación, próximos pasos…"></textarea></label>
            <button class="btn" type="submit">${icono('lapiz')} Guardar nota</button></form>`
    : html`<div class="btn-fila" style="margin-top:12px"><button class="btn wsp" id="btn-abogado">${icono('balanza')} Al abogado</button><button class="btn claro" id="btn-escribano">${icono('pluma')} Al escribano</button></div>`}
          </div>
          ${legajo.chat.length ? html`<div class="seccion"><h2>Consultas a Vera en este caso</h2><a class="item" href="#/vera/${legajo.id}"><span class="ic" style="background:var(--amber-suave);color:#8a5800">${icono('chat')}</span><span class="cuerpo"><b>${legajo.chat.length} mensaje${legajo.chat.length > 1 ? 's' : ''}</b><small>Ver la conversación</small></span><span class="flecha">${icono('flecha')}</span></a></div>` : ''}`,
      };

      function pintar() {
        const c = completitud(legajo);
        const e = ESTADO_POR_ID[legajo.estado];
        cont.innerHTML = html`
          <div class="legajo-cabeza">
            <div class="fila"><span class="numero crece">${legajo.numero}${legajo.demo ? ' · DEMO' : ''}${legajo.importado ? ' · IMPORTADO' : ''}</span><span class="chip ${e.color}">${e.nombre}</span></div>
            <h1>${TIPO_POR_ID[legajo.tipo].nombre}</h1>
            <p class="meta">${fechaLarga(legajo.hecho.fecha)}${legajo.hecho.lugar.texto ? ` · ${legajo.hecho.lugar.texto}` : ''}</p>
            ${estado.experto ? html`<p class="meta">Cliente: ${legajo.titular.nombre || 'sin nombre'}${legajo.titular.telefono ? ` · ${legajo.titular.telefono}` : ''}</p>` : ''}
            <div class="progreso"><i style="width:${c.porcentaje}%"></i></div>
            <p class="meta" style="font-size:12.5px">${c.hechos} de ${c.total} datos clave · ${legajo.evidencias.length} archivo(s)</p>
          </div>
          <div class="pestanas" role="tablist">${PESTANAS.map(([id, nombre]) => html`<button role="tab" aria-selected="${id === pestana ? 'true' : 'false'}" class="${id === pestana ? 'activa' : ''}" data-pestana="${id}">${nombre}</button>`)}</div>
          <div role="tabpanel">${cuerpos[pestana]()}</div>`.toString();
        cont.querySelectorAll('img[data-src]').forEach(async (img) => { img.src = await urlDe(img.dataset.src); });
        enganchar();
      }

      function enganchar() {
        const q = (s) => cont.querySelector(s);
        cont.querySelectorAll('[data-pestana]').forEach((b) => b.addEventListener('click', () => {
          pestana = b.dataset.pestana;
          pintar();
          // Al repintar, el foco del teclado tiene que seguir en la pestaña elegida.
          cont.querySelector('[data-pestana].activa')?.focus({ preventScroll: true });
        }));
        q('#btn-vehiculo')?.addEventListener('click', async () => { if (await cambiarVehiculoDelLegajo(acceso, actorActual())) { toast('Vehículo del legajo actualizado'); pintar(); } });
        q('#btn-abogado')?.addEventListener('click', () => derivar(legajo, 'abogado', (l) => { legajo = l; pintar(); }));
        q('#btn-escribano')?.addEventListener('click', () => derivar(legajo, 'escribano', (l) => { legajo = l; pintar(); }));

        q('#btn-exportar')?.addEventListener('click', () => {
          const h = hoja(html`<h2>Exportar el legajo</h2><div class="pila">
            <button class="btn ancho" data-html>${icono('documento')} Para leer o imprimir (HTML)</button>
            <p class="mini">Un solo archivo con todo y las fotos. Se abre en cualquier navegador y desde ahí se imprime a PDF.</p>
            <button class="btn claro ancho" data-datos>${icono('carpeta')} Para el panel del profesional (.mvt.json)</button>
            <p class="mini">El profesional lo importa en su panel y sigue el caso con el mismo legajo.</p></div>`);
          h.raiz.querySelector('[data-html]').addEventListener('click', async () => { await exportarLegajoHTML(legajo); h.cerrar(); });
          h.raiz.querySelector('[data-datos]').addEventListener('click', async () => { const r = await exportarLegajoDatos(legajo); h.cerrar(); if (r === 'descargado') toast('Archivo descargado'); });
        });

        q('#btn-borrar')?.addEventListener('click', async () => {
          if (await confirmar('¿Borrar este legajo?', 'Se borran sus fotos y su bitácora de este dispositivo. No se puede deshacer. Si ya lo exportaste, el archivo exportado no se toca.', { si: 'Borrar', peligro: true })) {
            await borrarLegajo(legajo);
            toast('Legajo borrado');
            ir(estado.experto ? '#/experto' : '#/legajos');
          }
        });

        q('#btn-editar')?.addEventListener('click', () => {
          const h0 = legajo.hecho;
          const h = hoja(html`<h2>Editar el hecho</h2><form class="pila" id="f-hecho">
            <label class="campo"><span>Fecha y hora</span><input name="fecha" type="datetime-local" required value="${paraInput(h0.fecha)}" max="${paraInput(new Date())}"></label>
            <label class="campo"><span>Lugar</span><input name="lugar" value="${h0.lugar.texto}" autocomplete="off"></label>
            <label class="campo"><span>¿Hubo lesionados?</span><select name="lesionados"><option value="">Sin dato</option><option value="si" ${h0.lesionados === true ? html`selected` : ''}>Sí</option><option value="no" ${h0.lesionados === false ? html`selected` : ''}>No</option></select></label>
            <label class="campo"><span>Detalle de las lesiones</span><input name="lesionadosDetalle" value="${h0.lesionadosDetalle}" autocomplete="off"></label>
            <label class="campo"><span>¿Intervino la Policía?</span><select name="policia"><option value="">Sin dato</option><option value="si" ${h0.policia.intervino === true ? html`selected` : ''}>Sí</option><option value="no" ${h0.policia.intervino === false ? html`selected` : ''}>No</option></select></label>
            <div class="dos"><label class="campo"><span>Seccional</span><input name="seccional" value="${h0.policia.seccional}" autocomplete="off"></label>
              <label class="campo"><span>N.º de novedad</span><input name="novedad" value="${h0.policia.novedad}" autocomplete="off"></label></div>
            <label class="campo"><span>N.º de siniestro de tu aseguradora</span><input name="numero" value="${h0.avisoAseguradora?.numero ?? ''}" autocomplete="off"></label>
            <label class="campo"><span>Relato</span><textarea name="relato">${h0.relato}</textarea></label>
            <button class="btn ancho" type="submit">Guardar</button></form>`);
          h.raiz.querySelector('#f-hecho').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const d = leerFormulario(ev.currentTarget);
            const f = new Date(d.fecha);
            if (Number.isNaN(f.getTime()) || f > new Date()) { toast('Revisá la fecha: no puede ser futura.'); return; }
            const tri = (v) => (v === 'si' ? true : v === 'no' ? false : null);
            const cambios = {
              fecha: f.toISOString(), lugar: { ...h0.lugar, texto: d.lugar }, lesionados: tri(d.lesionados), lesionadosDetalle: d.lesionadosDetalle,
              policia: { intervino: tri(d.policia), seccional: d.seccional, novedad: d.novedad }, relato: d.relato,
              avisoAseguradora: { ...h0.avisoAseguradora, numero: d.numero, hecho: h0.avisoAseguradora?.hecho || Boolean(d.numero), fecha: h0.avisoAseguradora?.fecha ?? (d.numero ? new Date().toISOString() : null) },
            };
            await aplicar((l) => anotar(actualizarHecho(l, cambios), actorActual(), 'Datos del hecho editados'));
            h.cerrar();
            toast('Guardado');
            pintar();
          });
        });

        // evidencia
        q('#btn-sellar')?.addEventListener('click', unaVez(async () => {
          const base = legajo;
          const { sello } = await sellar(base);
          // El sello vale para las fotos sobre las que se calculó: si mientras tanto cambió algo, no se aplica.
          await aplicar((l) => (l.evidencias.length === base.evidencias.length
            ? anotar({ ...l, sello }, 'sistema', 'Legajo sellado', `${sello.archivos} archivo(s) · ${sello.hash.slice(0, 16)}…`) : l));
          toast(legajo.sello ? 'Legajo sellado' : 'Cambió la evidencia mientras se sellaba. Tocá de nuevo.');
          pintar();
        }));
        const sumar = (camara) => {
          const h = hoja(html`<h2>¿Qué vas a cargar?</h2><div class="lista">${CATEGORIAS_FOTO.map((c) => html`<button class="item" data-cat="${c.id}"><span class="ic">${icono('camara')}</span><span class="cuerpo"><b>${c.nombre}</b><small style="white-space:normal">${c.guia}</small></span></button>`)}</div>`);
          h.raiz.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', async () => {
            h.cerrar();
            const elegidos = await elegirArchivos({ camara });
            if (!elegidos.length) return;
            toast('Guardando y sellando…', 20000);
            const r = await cargarEvidencias(acceso, b.dataset.cat, elegidos, { camara });
            toast(r.fallo ? `No se pudieron guardar todas las fotos${r.sumadas ? ` (quedaron ${r.sumadas})` : ''}. Puede faltar espacio en el teléfono.`
              : r.sumadas ? 'Evidencia guardada. Volvé a sellar el legajo.' : 'Ese archivo ya estaba cargado', r.fallo ? 5000 : undefined);
            pintar();
          }));
        };
        q('#btn-sacar')?.addEventListener('click', () => sumar(true));
        q('#btn-galeria')?.addEventListener('click', () => sumar(false));
        cont.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', async () => {
          const e = legajo.evidencias.find((x) => x.id === b.dataset.ver);
          if (!e) return;
          const nombre = CATEGORIA_POR_ID[e.categoria].nombre;
          visorFoto({
            url: await urlDe(e.id), alt: nombre,
            pie: html`<b>${nombre}</b>${e.demo ? (e.credito ? ' · foto de archivo' : ' · ilustración de demo') : ''}<br>
              ${e.credito ? html`<span style="color:#b9c6d8">Foto: ${e.credito}${/^https:\/\//.test(e.fuente ?? '') ? html` · <a href="${e.fuente}" target="_blank" rel="noopener" style="color:#f5b83d">original</a>` : ''}</span><br>` : ''}
              ${[procedencia(e), `${e.origen === 'galeria' ? 'cargada el ' : ''}${fechaLarga(e.capturada, { hora: true })}`].filter(Boolean).join(' · ')}${typeof e.lat === 'number' ? ` · ${e.lat}, ${e.lng}` : ''}
              <br><span class="mono" style="color:#b9c6d8">SHA-256 ${e.sha256 ?? 'sin huella'}</span>`,
            acciones: [{ rotulo: 'Quitar del legajo', icono: 'basura', clase: 'claro', alTocar: async ({ cerrar }) => {
              if (!(await confirmar('¿Quitar esta evidencia?', 'Queda anotado en la bitácora que se quitó, y el legajo hay que volver a sellarlo.', { si: 'Quitar', peligro: true }))) return;
              cerrar();
              await borrarEvidencia(acceso, e.id);
              pintar();
            } }],
          });
        }));

        // partes
        q('#btn-tercero')?.addEventListener('click', () => {
          const h = hoja(html`<h2>Agregar tercero</h2><form class="pila" id="f-ter">
            <label class="campo"><span>Rol</span><input name="rol" value="Conductor del otro vehículo" autocomplete="off"></label>
            <label class="campo"><span>Nombre y apellido</span><input name="nombre" autocomplete="off"></label>
            <div class="dos"><label class="campo"><span>Cédula</span><input name="ci" autocomplete="off"></label><label class="campo"><span>Teléfono</span><input name="telefono" type="tel" autocomplete="off"></label></div>
            <div class="dos"><label class="campo"><span>Matrícula</span><input name="matricula" autocapitalize="characters" autocomplete="off"></label><label class="campo"><span>Marca</span><input name="marca" autocomplete="off"></label></div>
            <div class="dos"><label class="campo"><span>Modelo</span><input name="modelo" autocomplete="off"></label><label class="campo"><span>N.º de póliza</span><input name="poliza" autocomplete="off"></label></div>
            <label class="campo"><span>Aseguradora</span><input name="aseguradora" list="lista-aseg-l" autocomplete="off"></label>
            <datalist id="lista-aseg-l">${ASEGURADORAS.map((a) => html`<option value="${a.nombre_corto}"></option>`)}</datalist>
            <button class="btn ancho" type="submit">Guardar</button></form>`);
          h.raiz.querySelector('#f-ter').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const d = leerFormulario(ev.currentTarget);
            // El rol viene escrito de entrada: cuenta como dato solo lo que la persona cargó.
            if (!Object.entries(d).some(([k, v]) => k !== 'rol' && v)) { toast('Escribí al menos un dato del tercero.'); return; }
            await aplicar((l) => agregarTercero(l, { ...d, matricula: d.matricula.toUpperCase() }, new Date(), actorActual()));
            h.cerrar(); pintar();
          });
        });
        q('#btn-testigo')?.addEventListener('click', () => {
          const h = hoja(html`<h2>Agregar testigo</h2><form class="pila" id="f-tes">
            <label class="campo"><span>Nombre</span><input name="nombre" autocomplete="off"></label>
            <label class="campo"><span>Teléfono</span><input name="telefono" type="tel" autocomplete="off"></label>
            <label class="campo"><span>Qué vio</span><input name="nota" autocomplete="off"></label>
            <button class="btn ancho" type="submit">Guardar</button></form>`);
          h.raiz.querySelector('#f-tes').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const d = leerFormulario(ev.currentTarget);
            if (!Object.values(d).some(Boolean)) { toast('Escribí al menos un dato del testigo.'); return; }
            await aplicar((l) => agregarTestigo(l, d, new Date(), actorActual()));
            h.cerrar(); pintar();
          });
        });
        cont.querySelectorAll('[data-quitar-tercero]').forEach((b) => b.addEventListener('click', async () => {
          const t = legajo.terceros.find((x) => x.id === b.dataset.quitarTercero);
          if (!t || !(await confirmar(`¿Quitar a ${t.nombre || t.matricula || 'este tercero'}?`, 'Se borran sus datos del legajo. Queda anotado en la bitácora que se quitó.', { si: 'Quitar', peligro: true }))) return;
          await aplicar((l) => quitarTercero(l, t.id, new Date(), actorActual()));
          pintar();
        }));
        cont.querySelectorAll('[data-quitar-testigo]').forEach((b) => b.addEventListener('click', async () => {
          const t = legajo.testigos.find((x) => x.id === b.dataset.quitarTestigo);
          if (!t || !(await confirmar(`¿Quitar a ${t.nombre || 'este testigo'}?`, 'Se borran sus datos del legajo. Queda anotado en la bitácora que se quitó.', { si: 'Quitar', peligro: true }))) return;
          await aplicar((l) => quitarTestigo(l, t.id, new Date(), actorActual()));
          pintar();
        }));

        // seguro propio: llamar, aviso redactado y marcar que se avisó
        montarAsistencia(cont, { vehiculo: legajo.vehiculo, lugar: legajo.hecho.lugar.texto });
        q('#btn-aviso')?.addEventListener('click', () => hojaAviso(legajo, async (numero) => {
          await aplicar((actual) => {
            const previo = actual.hecho.avisoAseguradora ?? {};
            const l = actualizarHecho(actual, { avisoAseguradora: { hecho: true, numero, fecha: previo.fecha ?? new Date().toISOString() } });
            return previo.hecho ? l : anotar(l, actorActual(), 'Aviso a la aseguradora', numero ? `Siniestro n.º ${numero}` : '');
          });
          toast('Aviso anotado en el legajo');
          pintar();
        }));

        // plazos al calendario del teléfono
        const eventoDePlazo = (p) => eventoDeDia({
          uid: `${legajo.id}-${p.id}`, titulo: `Vence: ${p.nombre} · ${legajo.numero}`, dia: diaDe(p.vence),
          descripcion: `${p.detalle}\n${p.norma}: ${p.url}\nPlazo general: confirmalo con tu abogado. Recordatorio de MV Tránsito.`,
          avisarDiasAntes: p.restan > 60 ? [30, 7] : p.restan > 10 ? [7, 2] : [2, 1].filter((d) => d < p.restan).concat(0),
        });
        cont.querySelectorAll('[data-cal]').forEach((b) => b.addEventListener('click', () => {
          const p = plazosDe(legajo).find((x) => x.id === b.dataset.cal);
          alCalendario(`plazo-${p.id}-${legajo.numero}`.toLowerCase(), [eventoDePlazo(p)]);
        }));
        q('#btn-cal-todos')?.addEventListener('click', () => {
          const vivos = plazosDe(legajo).filter((p) => p.estado !== 'cumplido' && p.restan >= 0);
          alCalendario(`plazos-${legajo.numero}`.toLowerCase(), vivos.map(eventoDePlazo));
        });

        // plazos
        q('[data-avise]')?.addEventListener('click', async () => {
          await aplicar((l) => anotar(actualizarHecho(l, { avisoAseguradora: { ...l.hecho.avisoAseguradora, hecho: true, fecha: new Date().toISOString() } }), actorActual(), 'Aviso a la aseguradora'));
          toast('Anotado'); pintar();
        });
        q('[data-documentacion]')?.addEventListener('click', async (ev) => {
          const hecho = ev.currentTarget.dataset.documentacion === 'si';
          await aplicar((l) => marcarDocumentacion(l, hecho, actorActual()));
          toast('Anotado'); pintar();
        });
        q('[data-respondio]')?.addEventListener('click', async (ev) => {
          const respondio = ev.currentTarget.dataset.respondio === 'si';
          await aplicar((l) => marcarRespuestaReclamo(l, respondio, actorActual()));
          toast('Anotado'); pintar();
        });

        // profesional
        q('#sel-estado')?.addEventListener('change', async (ev) => {
          const nuevo = ev.target.value;
          await aplicar((actual) => {
            const l = cambiarEstado(actual, nuevo, 'experto');
            return nuevo === 'reclamo' && !l.reclamo ? { ...l, reclamo: { fecha: new Date().toISOString(), respondido: false } } : l;
          });
          toast(`Estado: ${ESTADO_POR_ID[legajo.estado].nombre}`);
          pintar();
        });
        q('#f-nota')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const d = leerFormulario(ev.currentTarget);
          await aplicar((l) => agregarNotaExperto(l, estado.usuario?.nombre ?? 'Profesional', d.texto));
          toast('Nota guardada'); pintar();
        });
      }

      pintar();
    },
  };
}

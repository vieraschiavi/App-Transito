// Enviar un legajo al abogado o al escribano, y exportarlo.

import { estado, modificarLegajo } from './estado.js';
import { html, icono, hoja, toast, esc } from './ui.js';
import { abrirExterno, entregarArchivo } from './plataforma.js';
import { archivos } from './db.js';
import { resumenTexto, registrarDerivacion, exportable, cambiarEstado, nombreSeguro } from '../core/legajo.js';
import { enlaceWhatsApp, enlaceMail } from '../core/enlaces.js';
import { contactoListo } from '../core/config.js';
import { TIPO_POR_ID, ESTADO_POR_ID, CATEGORIA_POR_ID } from '../core/tipos.js';
import { plazosDe } from '../core/plazos.js';
import { fechaLarga, fechaCorta } from '../core/texto.js';

/** "Sacada con la app el…" o "Elegida de la galería, cargada el…": nunca se presenta la carga como la toma. */
function rotuloCarga(e) {
  const cuando = fechaLarga(e.capturada, { hora: true });
  if (e.origen === 'camara') return `Sacada con la app el ${cuando}`;
  if (e.origen === 'galeria') return `Elegida de la galería · cargada el ${cuando}${e.fechaArchivo ? ` · fecha del archivo: ${fechaLarga(e.fechaArchivo, { hora: true })}` : ''}`;
  return `Cargada el ${cuando}`;
}

const aDataURL = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(blob); });

/** Hoja para elegir cómo mandarle el caso al profesional. `alEnviar(legajoNuevo)` avisa a la vista. */
export function derivar(legajo, a, alEnviar) {
  const p = a === 'escribano' ? estado.config.escribano : estado.config.abogado;
  const texto = resumenTexto(legajo, { para: a });
  const wsp = enlaceWhatsApp(p.whatsapp, texto);
  const mail = enlaceMail(p.mail, `Legajo ${legajo.numero} · ${TIPO_POR_ID[legajo.tipo].nombre}`, texto.replace(/\*/g, ''));
  const tratamiento = a === 'escribano' ? 'Esc.' : 'Dr.';

  const h = hoja(html`<h2>Enviar a ${tratamiento} ${p.nombre}</h2>
    <p class="chico">Se envía el resumen del legajo ${legajo.numero}. Las fotos van aparte: después exportá el legajo y adjuntalo en la misma conversación.</p>
    ${contactoListo(p) ? '' : html`<div class="aviso cuidado" style="margin-top:12px">${icono('info')}<span>Todavía no hay un WhatsApp ni un mail cargados para ${p.nombre}. Se cargan en <a href="#/mas" data-cerrar>Más → Configuración</a>. Mientras tanto podés copiar el resumen.</span></div>`}
    <div class="pila" style="margin-top:14px">
      <button class="btn wsp ancho" data-canal="WhatsApp" ${wsp ? '' : html`disabled`}>${icono('whatsapp')} Enviar por WhatsApp</button>
      <button class="btn claro ancho" data-canal="Mail" ${mail ? '' : html`disabled`}>${icono('mail')} Enviar por mail</button>
      <button class="btn claro ancho" data-copiar>${icono('documento')} Copiar el resumen</button>
      <button class="btn claro ancho" data-exportar>${icono('compartir')} Exportar el legajo con las fotos</button>
    </div>
    <details class="acordeon" style="margin-top:14px"><summary>Ver lo que se envía</summary><div class="dentro"><pre style="white-space:pre-wrap;font:inherit;margin:0">${texto}</pre></div></details>`);

  h.raiz.querySelectorAll('[data-canal]').forEach((b) => b.addEventListener('click', async () => {
    const canal = b.dataset.canal;
    abrirExterno(canal === 'WhatsApp' ? wsp : mail);
    // Sobre el legajo como está guardado ahora: esta hoja puede haberse abierto con una copia de hace un rato.
    const l = await modificarLegajo(legajo.id, (actual) => {
      const con = registrarDerivacion(actual, a, canal);
      return con.estado === 'en_calle' ? cambiarEstado(con, 'abierto', 'sistema') : con;
    });
    h.cerrar();
    toast(`Se abrió ${canal} con el resumen. Queda anotado en el legajo.`);
    alEnviar?.(l);
  }));
  h.raiz.querySelector('[data-copiar]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(texto.replace(/\*/g, '')); toast('Resumen copiado'); } catch { toast('No se pudo copiar: mantené apretado el texto para seleccionarlo'); }
  });
  h.raiz.querySelector('[data-exportar]').addEventListener('click', async () => { await exportarLegajoHTML(legajo); });
}

/** Legajo completo en un solo archivo HTML (fotos adentro): se abre en cualquier navegador y se imprime a PDF. */
export async function exportarLegajoHTML(legajo) {
  toast('Armando el archivo…');
  const fotos = [];
  for (const e of legajo.evidencias) {
    const blob = await archivos.get(e.id);
    fotos.push({ e, src: blob ? await aDataURL(blob) : '' });
  }
  const h = legajo.hecho;
  const fila = (k, v) => (v ? `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>` : '');
  const doc = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Legajo ${esc(legajo.numero)}</title><style>
body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f2038;max-width:900px;margin:0 auto;padding:24px;line-height:1.45}
h1{font-size:24px;margin:0}h2{font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#55657b;border-bottom:2px solid #f5b83d;padding-bottom:4px;margin:28px 0 10px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;vertical-align:top;padding:6px 8px;border-bottom:1px solid #e1e7f0}th{width:34%;color:#55657b;font-weight:600}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}figure{margin:0;break-inside:avoid;border:1px solid #e1e7f0;border-radius:8px;overflow:hidden}
figure img{width:100%;height:190px;object-fit:cover;display:block}figcaption{font-size:11px;padding:6px 8px}code{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;word-break:break-all;color:#55657b}
.n{font-size:12.5px;color:#55657b}.demo{background:#fff6e0;padding:8px 12px;border-radius:8px;font-size:13px;margin:12px 0}@media print{body{padding:0}}
</style></head><body>
<p class="n">MV Tránsito · exportado el ${esc(fechaLarga(new Date(), { hora: true }))}</p>
<h1>Legajo ${esc(legajo.numero)}</h1>
<p>${esc(TIPO_POR_ID[legajo.tipo].nombre)} · ${esc(ESTADO_POR_ID[legajo.estado].nombre)}</p>
${legajo.demo ? '<p class="demo"><b>Legajo de demostración.</b> Personas, vehículos y pólizas son sintéticos. Las imágenes son fotos de archivo con licencia libre y no corresponden a este caso.</p>' : ''}
<h2>El hecho</h2><table>
${fila('Fecha y hora', fechaLarga(h.fecha, { hora: true }))}${fila('Lugar', h.lugar.texto)}${fila('Coordenadas', h.lugar.lat != null ? `${h.lugar.lat}, ${h.lugar.lng}` : '')}
${fila('Lesionados', h.lesionados === null ? 'Sin dato' : h.lesionados ? `Sí. ${h.lesionadosDetalle}` : 'No')}
${fila('Policía', h.policia.intervino === null ? 'Sin dato' : h.policia.intervino ? `Intervino. ${h.policia.seccional} ${h.policia.novedad ? `· novedad ${h.policia.novedad}` : ''}` : 'No intervino')}
${fila('Aviso a la aseguradora', h.avisoAseguradora?.hecho ? `Sí${h.avisoAseguradora.numero ? ` · n.º ${h.avisoAseguradora.numero}` : ''}` : 'Pendiente')}
${fila('Relato', h.relato)}</table>
<h2>Titular y vehículo</h2><table>
${fila('Titular', [legajo.titular.nombre, legajo.titular.telefono, legajo.titular.email].filter(Boolean).join(' · '))}
${legajo.vehiculo ? fila('Vehículo', `${legajo.vehiculo.marca} ${legajo.vehiculo.modelo} ${legajo.vehiculo.anio} · ${legajo.vehiculo.matricula}`) + fila('Seguro', [legajo.vehiculo.aseguradora, legajo.vehiculo.poliza && `póliza ${legajo.vehiculo.poliza}`].filter(Boolean).join(' · ')) : fila('Vehículo', 'No iba en un vehículo propio')}
</table>
${legajo.terceros.length ? `<h2>Terceros</h2><table>${legajo.terceros.map((t) => fila(t.rol ?? 'Tercero', [t.nombre, t.ci && `CI ${t.ci}`, t.telefono, t.matricula, [t.marca, t.modelo].filter(Boolean).join(' '), t.aseguradora && `seguro ${t.aseguradora}`, t.poliza && `póliza ${t.poliza}`].filter(Boolean).join(' · '))).join('')}</table>` : ''}
${legajo.testigos.length ? `<h2>Testigos</h2><table>${legajo.testigos.map((t) => fila(t.nombre || 'Testigo', [t.telefono, t.nota].filter(Boolean).join(' · ') || '—')).join('')}</table>` : ''}
<h2>Plazos de referencia</h2><table>${plazosDe(legajo).map((p) => fila(p.nombre, `${fechaCorta(p.vence)} · ${p.norma}${p.estado === 'cumplido' ? ' · cumplido' : ''}`)).join('')}</table>
<p class="n">Plazos generales de la ley, calculados desde la fecha del hecho. No contemplan interrupciones ni lo que disponga cada póliza.</p>
<h2>Evidencia (${legajo.evidencias.length})</h2>
${legajo.sello ? `<p class="n">Sello del conjunto (SHA-256): <code>${esc(legajo.sello.hash)}</code> · ${esc(fechaLarga(legajo.sello.ts, { hora: true }))}</p>` : '<p class="n">Legajo sin sellar.</p>'}
<div class="g">${fotos.map(({ e, src }) => `<figure>${src ? `<img src="${src}" alt="">` : ''}<figcaption><b>${esc(CATEGORIA_POR_ID[e.categoria]?.nombre ?? e.categoria)}</b><br>${esc(rotuloCarga(e))}${typeof e.lat === 'number' && typeof e.lng === 'number' ? `<br>Ubicación del teléfono al sacarla: ${esc(`${e.lat}, ${e.lng}`)}` : ''}<br><code>${esc(e.sha256 ?? '')}</code>${e.credito ? `<br>Foto de archivo: ${esc(e.credito)}` : ''}</figcaption></figure>`).join('')}</div>
<p class="n">La fecha de cada archivo es la del momento en que entró al legajo. En una foto elegida de la galería, esa no es la fecha en que se sacó. La huella SHA-256 es la de la copia guardada en el legajo (achicada para poder enviarla) y prueba que no cambió desde que se cargó. No prueba la autoría ni da fecha cierta frente a terceros: para eso corresponde un acta notarial.</p>
${legajo.notasExperto.length ? `<h2>Notas del profesional</h2><table>${legajo.notasExperto.map((n) => fila(`${fechaCorta(n.ts)} · ${n.autor}`, n.texto)).join('')}</table>` : ''}
<h2>Bitácora</h2><table>${legajo.bitacora.map((b) => fila(fechaLarga(b.ts, { hora: true }), `${b.accion}${b.detalle ? ` — ${b.detalle}` : ''} (${b.actor})`)).join('')}</table>
</body></html>`;
  const res = await entregarArchivo(`Legajo-${nombreSeguro(legajo.numero)}.html`, new Blob([doc], { type: 'text/html' }), `Legajo ${legajo.numero}`);
  if (res === 'descargado') toast('Legajo descargado: abrilo para verlo o imprimirlo en PDF');
  return res;
}

/** Legajo con las fotos adentro en formato de intercambio, para abrirlo en el panel del profesional. */
export async function exportarLegajoDatos(legajo) {
  toast('Armando el archivo…');
  const binarios = {};
  for (const e of legajo.evidencias) {
    const blob = await archivos.get(e.id);
    if (blob) binarios[e.id] = await aDataURL(blob);
  }
  const contenido = JSON.stringify({ ...exportable(legajo), binarios });
  return entregarArchivo(`Legajo-${nombreSeguro(legajo.numero)}.mvt.json`, new Blob([contenido], { type: 'application/json' }), `Legajo ${legajo.numero}`);
}

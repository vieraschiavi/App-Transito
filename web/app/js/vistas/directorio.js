import { html, icono } from '../ui.js';
import { EMERGENCIAS, EN_RUTA, ORGANISMOS, ASEGURADORAS, FECHA_DIRECTORIO } from '../../core/directorio.js';
import { enlaceTel } from '../../core/enlaces.js';
import { fechaCorta, normalizar } from '../../core/texto.js';
import { estado } from '../estado.js';

const linea = (rotulo, dato, clase = 'claro') => (dato
  ? html`<a class="btn ${clase} chico" href="${enlaceTel(dato.tel)}">${icono('telefono')} ${rotulo}: ${dato.muestra}</a>`
  : html`<span class="chip gris">${rotulo}: mirá tu póliza</span>`);

function tarjeta(a, mia) {
  return html`<div class="tarjeta" data-aseg="${normalizar(`${a.nombre} ${a.nombre_corto} ${a.alias.join(' ')}`)}">
    <div class="fila"><div class="crece"><h3>${a.nombre_corto}</h3><p class="mini">${a.nombre}</p></div>
      ${mia ? html`<span class="chip ambar">Tu seguro</span>` : ''}${a.verificacion === 'indirecta' ? html`<span class="chip gris">Verificación indirecta</span>` : ''}</div>
    <div class="btn-fila" style="margin-top:10px">
      ${linea('Siniestros', a.siniestros, 'rojo')}
      ${a.auxilio && a.auxilio.tel !== a.siniestros?.tel ? linea('Auxilio', a.auxilio) : a.auxilio ? '' : linea('Auxilio', null)}
    </div>
    <div class="chips" style="margin-top:10px">
      ${a.general ? html`<a class="chip" href="${enlaceTel(a.general.tel)}">Atención: ${a.general.muestra}</a>` : ''}
      ${a.whatsapp ? html`<a class="chip verde" href="https://wa.me/${a.whatsapp.numero}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      ${a.denuncia_url ? html`<a class="chip violeta" href="${a.denuncia_url}" target="_blank" rel="noopener">Denuncia web</a>` : ''}
      ${a.web ? html`<a class="chip gris" href="${a.web}" target="_blank" rel="noopener">Sitio</a>` : ''}
    </div>
    <p class="chico" style="margin-top:10px">${a.nota}${a.siniestros?.indirecta ? ' El número de denuncia surge de fuentes indirectas.' : ''}${a.whatsapp ? ` WhatsApp: ${a.whatsapp.nota.toLowerCase()}.` : ''}</p>
    <p class="mini" style="margin-top:6px"><a href="${a.fuente}" target="_blank" rel="noopener">Fuente</a></p>
  </div>`;
}

export async function vista() {
  const mias = new Set(estado.vehiculos.map((v) => v.aseguradora).filter(Boolean));
  const ordenadas = [...ASEGURADORAS].sort((a, b) => Number(mias.has(b.nombre_corto)) - Number(mias.has(a.nombre_corto)));
  const [principal, ...otras] = EMERGENCIAS;
  return {
    titulo: 'Directorio',
    html: html`
    <a class="sos" href="${enlaceTel(principal.telefono)}" style="text-decoration:none">
      <span class="pulso">${icono('telefono')}</span><span><b>Llamar al 911</b><span>${principal.para}</span></span></a>

    <div class="seccion"><h2>Otras líneas</h2><div class="lista">
      ${otras.map((e) => html`<a class="item" href="${enlaceTel(e.telefono)}">
        <span class="ic" style="background:var(--rojo-suave);color:var(--rojo);font-weight:800">${e.telefono}</span>
        <span class="cuerpo"><b>${e.nombre}</b><small style="white-space:normal">${e.para}${e.aviso ? ` ${e.aviso}` : ''}</small></span></a>`)}
    </div></div>

    <div class="seccion"><h2>En ruta nacional</h2><div class="lista">
      ${EN_RUTA.map((r) => html`<a class="item" href="${enlaceTel(r.telefono)}">
        <span class="ic" style="background:var(--amber-suave);color:#8a5800;font-weight:800;font-size:13px">${r.telefono}</span>
        <span class="cuerpo"><b>${r.nombre}</b><small style="white-space:normal">${r.para} ${r.aviso}</small></span></a>`)}
    </div></div>

    <div class="seccion"><h2>Aseguradoras de automóviles</h2>
      <label class="campo" style="margin-bottom:12px"><input type="search" id="buscar" placeholder="Buscar aseguradora…" aria-label="Buscar aseguradora"></label>
      <div id="lista-aseg">${ordenadas.map((a) => tarjeta(a, mias.has(a.nombre_corto)))}</div>
      <p class="vacio" id="sin-resultados" hidden>No hay una aseguradora con ese nombre en el directorio.</p>
    </div>

    <div class="seccion"><h2>Organismos y trámites</h2><div class="lista">
      ${ORGANISMOS.map((o) => html`<div class="tarjeta"><h3>${o.nombre}</h3><p class="chico" style="margin-top:4px">${o.para}</p>
        <div class="btn-fila" style="margin-top:10px">
          ${o.telefono ? html`<a class="btn claro chico" href="${enlaceTel(o.telefono)}">${icono('telefono')} ${o.muestra ?? o.telefono}</a>` : ''}
          ${o.enlace ? html`<a class="btn claro chico" href="${o.enlace}" target="_blank" rel="noopener">${icono('documento')} Abrir trámite</a>` : ''}
        </div></div>`)}
    </div></div>

    <p class="mini centrado" style="margin-top:18px">Números leídos en los sitios oficiales el ${fechaCorta(`${FECHA_DIRECTORIO}T12:00:00`)}. Si alguno cambió, manda el que figura en tu póliza.</p>`,
    montar(raiz) {
      const buscar = raiz.querySelector('#buscar');
      buscar.addEventListener('input', () => {
        const q = normalizar(buscar.value);
        let visibles = 0;
        raiz.querySelectorAll('[data-aseg]').forEach((t) => { const ve = !q || t.dataset.aseg.includes(q); t.hidden = !ve; if (ve) visibles += 1; });
        raiz.querySelector('#sin-resultados').hidden = visibles > 0;
      });
    },
  };
}

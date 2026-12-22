import { estado, listarLegajos, leerLegajo } from '../estado.js';
import { html, icono, hoja, iniciales, toast } from '../ui.js';
import { derivar } from '../derivar.js';
import { abrirExterno } from '../plataforma.js';
import { enlaceWhatsApp, enlaceMail } from '../../core/enlaces.js';
import { contactoListo } from '../../core/config.js';
import { TIPO_POR_ID } from '../../core/tipos.js';
import { ORGANISMOS } from '../../core/directorio.js';

const SERVICIOS = {
  abogado: ['Qué hacer y qué no después de un siniestro', 'Reclamo por SOA ante la aseguradora', 'Reclamo de daños contra el responsable', 'Citaciones de Policía o Fiscalía', 'Revisión de ofertas y acuerdos antes de firmar'],
  escribano: ['Acta de constatación del vehículo o del lugar', 'Acta sobre mensajes, audios o filmaciones', 'Fecha cierta para la evidencia del legajo', 'Certificación de firmas de un acuerdo', 'Cartas poder y títulos del vehículo'],
};

function tarjeta(clave, p) {
  const listo = contactoListo(p);
  const trato = clave === 'abogado' ? 'Dr.' : 'Esc.';
  return html`<div class="tarjeta">
    <div class="fila"><span class="avatar" style="background:${clave === 'abogado' ? 'linear-gradient(135deg,#2563c9,#17385e)' : 'linear-gradient(135deg,#6b4bd8,#3d2a8c)'};color:#fff">${iniciales(p.nombre)}</span>
      <div class="crece"><h3>${trato} ${p.nombre}</h3><p class="chico">${p.titulo}${p.matricula ? ` · matrícula ${p.matricula}` : ''}</p>${p.horario ? html`<p class="mini">${p.horario}</p>` : ''}</div></div>
    <ul class="chico" style="margin:12px 0 0;padding-left:20px">${SERVICIOS[clave].map((s) => html`<li>${s}</li>`)}</ul>
    ${listo ? '' : html`<div class="aviso cuidado" style="margin-top:12px">${icono('info')}<span>Falta cargar su WhatsApp o su mail en <a href="#/mas">Más → Configuración</a>.</span></div>`}
    <div class="btn-fila" style="margin-top:12px">
      <button class="btn wsp" data-caso="${clave}">${icono('carpeta')} Enviarle un legajo</button>
      <button class="btn claro" data-consulta="${clave}" ${listo ? '' : html`disabled`}>${icono('whatsapp')} Consulta sin legajo</button>
    </div></div>`;
}

export async function vista() {
  const { abogado, escribano } = estado.config;
  const legajos = (await listarLegajos()).filter((l) => l.estado !== 'cerrado');
  const consultaPJ = ORGANISMOS.find((o) => o.id === 'profesionales');
  return {
    titulo: 'Abogado y escribano', atras: '#/mas',
    html: html`
    <p class="subtitulo" style="margin-top:0">Vera te orienta; las decisiones de tu caso las tomás con ellos. Llegás con el legajo armado, así la primera consulta ya es sobre el fondo.</p>
    <div class="seccion">${tarjeta('abogado', abogado)}${tarjeta('escribano', escribano)}</div>
    <div class="seccion"><div class="aviso info">${icono('escudo')}<span><b>Antes de contratar a cualquier profesional</b>, verificá su habilitación en la <a href="${consultaPJ.enlace}" target="_blank" rel="noopener">Consulta de Profesionales del Poder Judicial</a> y pedí los honorarios por escrito.</span></div></div>`,
    montar(raiz) {
      raiz.querySelectorAll('[data-caso]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.caso;
        if (!legajos.length) { hoja(html`<h2>No tenés legajos abiertos</h2><p class="chico">Un legajo se arma desde Inicio → “Tuve un siniestro”. Si tu consulta no es por un caso puntual, usá “Consulta sin legajo”.</p><button class="btn ancho" data-cerrar style="margin-top:14px">Entendido</button>`); return; }
        // El legajo se vuelve a leer al enviarlo: la lista de esta pantalla puede ser de hace un rato.
        const enviar = async (id) => { const l = await leerLegajo(id); if (l) derivar(l, a); };
        if (legajos.length === 1) { enviar(legajos[0].id); return; }
        const h = hoja(html`<h2>¿Qué legajo?</h2><div class="lista">${legajos.map((l) => html`<button class="item" data-l="${l.id}"><span class="ic">${icono(TIPO_POR_ID[l.tipo].icono)}</span><span class="cuerpo"><b>${TIPO_POR_ID[l.tipo].nombre}</b><small>${l.numero}</small></span></button>`)}</div>`);
        h.raiz.querySelectorAll('[data-l]').forEach((x) => x.addEventListener('click', () => { h.cerrar(); enviar(x.dataset.l); }));
      }));
      raiz.querySelectorAll('[data-consulta]').forEach((b) => b.addEventListener('click', () => {
        const p = estado.config[b.dataset.consulta];
        // En la demo la persona es inventada: el saludo no lleva ese nombre y avisa que viene de la demo.
        const texto = estado.usuario?.demo
          ? 'Hola, te escribo desde la demo de MV Tránsito por una consulta.'
          : `Hola, soy ${estado.usuario?.nombre ?? ''}. Te escribo desde MV Tránsito por una consulta.`;
        const enlace = enlaceWhatsApp(p.whatsapp, texto) || enlaceMail(p.mail, 'Consulta desde MV Tránsito', texto);
        if (!enlace) { toast('Todavía no hay un WhatsApp ni un mail cargados para esta consulta.'); return; }
        abrirExterno(enlace);
      }));
    },
  };
}

// Chat con Vera, por texto o por voz. Responde al instante desde la base de conocimiento (con la voz
// ya grabada). Si la IA en línea está activada y la base no tiene la respuesta, consulta al servidor.

import { estado, leerLegajo, guardarLegajo } from '../estado.js';
import { empezarSiniestro } from '../siniestro.js';
import { kv } from '../db.js';
import { html, icono, formato, toast } from '../ui.js';
import { decir, callar, alHablar, puedeEscuchar, escuchar, precargar } from '../voz.js';
import { derivar } from '../derivar.js';
import { responder, porId, ATAJOS } from '../../core/motor.js';
import { KB_POR_ID, FRASES } from '../../core/kb.js';
import { extraerDatos, aplicarDatosATercero } from '../../core/extraer.js';
import { agregarMensaje, anotar } from '../../core/legajo.js';
import { ASEGURADORAS } from '../../core/directorio.js';
import { TIPO_POR_ID } from '../../core/tipos.js';
import { normalizar } from '../../core/texto.js';
import { enlaceTel } from '../../core/enlaces.js';

const MAX_GENERAL = 60;

// Los mismos topes que aplica el servidor: recortar acá evita que un mensaje largo lo haga rechazar todo.
const MAX_PREGUNTA_IA = 600;
const MAX_TEXTO_IA = 1200;
const SI = /^(si|dale|ok|okey|anotalo|anota|anotalos|claro|por favor|obvio|bueno|listo)(\s|$)/;

/**
 * Consulta a la IA en línea. Viajan la pregunta y lo que Vera ya contestó de su base (texto público).
 * NO viajan los mensajes anteriores de la persona ni los datos detectados: ahí puede haber matrículas,
 * teléfonos o nombres de terceros, que no salen del teléfono.
 */
async function consultarIA(pregunta, historial, legajo) {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), 20000);
  try {
    const r = await fetch(estado.config.iaEndpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: control.signal,
      body: JSON.stringify({
        pregunta: pregunta.slice(0, MAX_PREGUNTA_IA),
        historial: historial.filter((m) => m.de === 'vera' && m.kb && KB_POR_ID[m.kb]).slice(-4)
          .map((m) => ({ de: 'vera', texto: KB_POR_ID[m.kb].voz.slice(0, MAX_TEXTO_IA) })),
        caso: legajo ? { tipo: TIPO_POR_ID[legajo.tipo].nombre, lesionados: legajo.hecho.lesionados, dias: Math.round((Date.now() - new Date(legajo.hecho.fecha)) / 86400000) } : null,
      }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    return typeof d.texto === 'string' && d.texto.trim() ? d : null;
  } catch { return null; } finally { clearTimeout(corte); }
}

export async function vista({ params, ir }) {
  let legajo = params[0] ? await leerLegajo(params[0]) : null;
  let mensajes = legajo ? [...legajo.chat] : await kv.get('chat_general', []);
  let pendientes = null;      // datos detectados en el último mensaje, a la espera del "sí, anotalo"
  let cortar = null;

  async function persistir(m) {
    mensajes = [...mensajes, m];
    if (legajo) {
      const extra = { ...(m.kb ? { kb: m.kb } : {}), ...(m.audio ? { audio: m.audio } : {}), ...(m.aviso911 ? { aviso911: true } : {}), ...(m.anotar ? { anotar: true } : {}), ...(m.ia ? { ia: true } : {}), ...(m.derivar ? { derivar: m.derivar } : {}) };
      legajo = agregarMensaje(legajo, m.de, m.texto ?? '', extra, new Date(m.ts));
      await guardarLegajo(legajo);
    } else await kv.set('chat_general', mensajes.slice(-MAX_GENERAL));
  }

  return {
    titulo: legajo ? `Vera · ${legajo.numero}` : 'Vera', atras: legajo ? `#/legajo/${legajo.id}` : null, clase: 'con-redactor',
    html: html`<div id="conversacion" class="chat"></div>
      <div class="redactor" id="redactor">
        <textarea id="texto" rows="1" placeholder="Escribí tu consulta…" aria-label="Tu consulta"></textarea>
        ${puedeEscuchar() ? html`<button class="mic" id="btn-mic" aria-label="Hablar">${icono('mic')}</button>` : ''}
        <button id="btn-enviar" aria-label="Enviar">${icono('enviar')}</button>
      </div>`,
    montar(raiz) {
      const conv = raiz.querySelector('#conversacion');
      const redactor = raiz.querySelector('#redactor');
      document.getElementById('app').appendChild(redactor); // fijo sobre la barra de navegación
      const area = redactor.querySelector('#texto');
      const dejarDeOir = alHablar((h) => conv.querySelector('.avatar.ultimo')?.classList.toggle('hablando', h));

      function burbuja(m, i) {
        if (m.de === 'yo') return html`<div class="msj yo"><div class="burbuja-chat">${m.texto}</div></div>`;
        const e = m.kb ? KB_POR_ID[m.kb] : null;
        const r = e ? porId(e.id) : null;
        const ultimo = i === mensajes.length - 1;
        return html`<div class="msj vera"><span class="avatar ${ultimo ? 'ultimo' : ''}" style="width:34px;height:34px">${icono('mic', 'width="17" height="17"')}</span>
          <div class="burbuja-chat">
            ${e ? html`<p class="mini fuerte" style="margin-bottom:6px">${e.titulo}</p>` : ''}
            ${m.aviso911 ? html`<a class="aviso peligro" href="${enlaceTel('911')}" style="margin-bottom:8px;text-decoration:none">${icono('telefono')}<span><b>Si hay alguien herido ahora, llamá al 911.</b></span></a>` : ''}
            ${formato(e ? e.respuesta : m.texto)}
            ${m.ia ? html`<p class="mini" style="margin-top:8px">Respuesta generada por IA sobre la base de MV Tránsito. Confirmala con el profesional.</p>` : ''}
            ${e?.fuentes?.length ? html`<div class="fuentes">Fuente: ${e.fuentes.map((f, n) => html`${n ? ' · ' : ''}<a href="${f.u}" target="_blank" rel="noopener">${f.t}</a>`)}</div>` : ''}
            <div class="acciones">
              <button class="btn claro chico" data-oir="${i}">${icono('sonido')} Escuchar</button>
              ${e?.acciones?.includes('llamar_911') ? html`<a class="btn rojo chico" href="${enlaceTel('911')}">${icono('telefono')} Llamar al 911</a>` : ''}
              ${e?.acciones?.includes('iniciar_guia') ? html`<button class="btn ambar chico" data-guia>${icono('alerta')} Tuve un siniestro</button>` : ''}
              ${e?.acciones?.includes('abrir_directorio') ? html`<a class="btn claro chico" href="#/directorio">${icono('telefono')} Directorio</a>` : ''}
              ${(e?.derivar ?? m.derivar) === 'abogado' ? html`<button class="btn wsp chico" data-derivar="abogado">${icono('balanza')} Hablar con el abogado</button>` : ''}
              ${(e?.derivar ?? m.derivar) === 'escribano' ? html`<button class="btn wsp chico" data-derivar="escribano">${icono('pluma')} Hablar con el escribano</button>` : ''}
              ${m.anotar && pendientes && ultimo ? html`<button class="btn ambar chico" data-anotar>${icono('ok')} Sí, anotalo</button>` : ''}
            </div>
            ${ultimo && r?.sugerencias?.length ? html`<div class="chips" style="margin-top:10px">${r.sugerencias.map((s) => html`<button class="chip" data-kb="${s.id}">${s.titulo}</button>`)}</div>` : ''}
          </div></div>`;
      }

      function pintar() {
        conv.innerHTML = html`
          ${legajo ? html`<div class="aviso info">${icono('carpeta')}<span>Consultando sobre el legajo <b>${legajo.numero}</b> (${TIPO_POR_ID[legajo.tipo].nombre}). Lo que anotes queda en ese legajo.</span></div>` : ''}
          ${mensajes.length ? '' : html`<div class="vera-cabeza"><span class="avatar ultimo">${icono('mic')}</span><div class="globo">${formato(FRASES.saludo.texto)}</div></div>
            <div class="chips" style="margin-top:6px">${ATAJOS.map((a) => html`<button class="chip" data-kb="${a.id}" data-texto="${a.texto}">${a.texto}</button>`)}</div>`}
          ${mensajes.map(burbuja)}
          <p class="mini centrado" style="margin-top:8px">Orientación general. No reemplaza el asesoramiento de un abogado o un escribano.</p>`.toString();
        conv.querySelectorAll('[data-kb]').forEach((b) => b.addEventListener('click', () => preguntarPorId(b.dataset.kb, b.dataset.texto ?? b.textContent)));
        conv.querySelectorAll('[data-oir]').forEach((b) => b.addEventListener('click', () => {
          const m = mensajes[+b.dataset.oir];
          const e = m.kb ? KB_POR_ID[m.kb] : null;
          decir(e ? `kb_${e.id}` : m.audio, e ? e.voz : m.texto, { forzar: true });
        }));
        conv.querySelectorAll('[data-guia]').forEach((b) => b.addEventListener('click', () => empezarSiniestro(ir)));
        conv.querySelectorAll('[data-derivar]').forEach((b) => b.addEventListener('click', () => {
          if (legajo) derivar(legajo, b.dataset.derivar, (l) => { legajo = l; }); else ir('#/profesionales');
        }));
        conv.querySelector('[data-anotar]')?.addEventListener('click', anotarPendientes);
        // Las respuestas que se pueden tocar en pantalla quedan listas para sonar sin espera.
        precargar([...conv.querySelectorAll('[data-kb]')].map((b) => `kb_${b.dataset.kb}`));
        requestAnimationFrame(() => { raiz.scrollTop = raiz.scrollHeight; });
      }

      async function contestar(r) {
        await persistir({ ts: new Date().toISOString(), de: 'vera', ...(r.entrada ? { kb: r.id } : { texto: r.texto, audio: r.audio }), ...(r.derivar && !r.entrada ? { derivar: r.derivar } : {}), ...(r.aviso911 ? { aviso911: true } : {}) });
        pintar();
        decir(r.audio, r.voz);
      }

      async function preguntarPorId(id, texto) {
        callar();
        await persistir({ ts: new Date().toISOString(), de: 'yo', texto });
        await contestar(porId(id));
      }

      async function anotarPendientes() {
        if (!legajo || !pendientes) return;
        const detalle = pendientes.map((d) => `${d.etiqueta}: ${d.valor}`).join(' · ');
        legajo = anotar(aplicarDatosATercero(legajo, pendientes), 'vera', 'Datos anotados desde el chat', detalle);
        await guardarLegajo(legajo);
        pendientes = null;
        await persistir({ ts: new Date().toISOString(), de: 'vera', texto: FRASES.anotado.texto, audio: 'frase_anotado' });
        pintar();
        decir('frase_anotado', FRASES.anotado.voz);
        toast('Anotado en el legajo');
      }

      async function enviar(textoCrudo) {
        const texto = textoCrudo.trim();
        if (!texto) return;
        callar();
        area.value = '';
        area.style.height = '';
        await persistir({ ts: new Date().toISOString(), de: 'yo', texto });
        pintar();

        // "sí / dale / anotalo" después de que Vera ofreció anotar
        if (pendientes && SI.test(normalizar(texto))) { await anotarPendientes(); return; }

        const datos = legajo ? extraerDatos(texto, ASEGURADORAS) : [];
        const r = responder(texto, { tipo: legajo?.tipo });

        // Si el mensaje trae datos (matrícula, póliza, teléfono…), Vera ofrece anotarlos. El ofrecimiento
        // tiene que quedar como último mensaje: si además era una pregunta, primero va la respuesta.
        if (datos.length && !r.urgente) {
          const tambienPregunta = /[?¿]/.test(texto) && r.confianza > 0;
          if (tambienPregunta) await contestar(r);
          pendientes = datos;
          const lista = datos.map((d) => `- ${d.etiqueta}: **${d.valor}**`).join('\n');
          await persistir({ ts: new Date().toISOString(), de: 'vera', texto: `Detecté estos datos:\n${lista}\n\n¿Los anoto en el legajo como datos del otro vehículo?`, anotar: true, audio: 'frase_detecte' });
          pintar();
          if (!tambienPregunta) decir('frase_detecte', FRASES.detecte.voz);
          return;
        }

        // Una pregunta con una matrícula, un teléfono, una cédula o un mail no sale del teléfono.
        const conDatosDeAlguien = extraerDatos(texto, []).some((d) => ['matricula', 'telefono', 'ci', 'email', 'poliza'].includes(d.tipo));
        if (r.confianza === 0 && estado.config.iaActiva && navigator.onLine && !conDatosDeAlguien) {
          // La consulta en línea puede tardar: mientras tanto se ve que Vera está en eso.
          const espera = document.createElement('div');
          espera.className = 'msj vera';
          espera.setAttribute('role', 'status');
          espera.innerHTML = '<div class="burbuja-chat"><p class="chico">Vera está buscando la respuesta…</p></div>';
          conv.appendChild(espera);
          raiz.scrollTop = raiz.scrollHeight;
          const ia = await consultarIA(texto, mensajes, legajo);
          espera.remove();
          if (ia) {
            await persistir({ ts: new Date().toISOString(), de: 'vera', texto: ia.texto, ia: true, derivar: ia.derivar ?? null });
            pintar();
            decir(null, ia.texto);
            return;
          }
        }
        await contestar(r);
      }

      redactor.querySelector('#btn-enviar').addEventListener('click', () => enviar(area.value));
      area.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); enviar(area.value); } });
      area.addEventListener('input', () => { area.style.height = 'auto'; area.style.height = `${Math.min(area.scrollHeight, 120)}px`; });
      const mic = redactor.querySelector('#btn-mic');
      mic?.addEventListener('click', () => {
        if (cortar) { cortar(); return; }
        mic.classList.add('oyendo');
        area.placeholder = 'Te escucho…';
        cortar = escuchar({
          alParcial: (t) => { area.value = t; },
          alFinal: (t) => enviar(t),
          alError: (e) => toast(e === 'not-allowed' ? 'Falta el permiso del micrófono.' : e === 'no-speech' ? 'No escuché nada.' : 'No pude escuchar. Probá escribirlo.'),
          alCerrar: () => { mic.classList.remove('oyendo'); area.placeholder = 'Escribí tu consulta…'; cortar = null; },
        });
      });

      pintar();
      return () => { dejarDeOir(); cortar?.(); callar(); redactor.remove(); };
    },
  };
}

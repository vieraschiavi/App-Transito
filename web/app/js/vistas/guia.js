// "Tuve un siniestro": Vera recorre los pasos con la persona, hablando, y va llenando el legajo.
// Cada respuesta se guarda en el momento: si se corta la app, se retoma donde quedó.

import { estado, leerLegajo, guardarLegajo } from '../estado.js';
import { html, icono, formato, toast, leerFormulario } from '../ui.js';
import { decir, callar, alHablar, precargar, puedeEscuchar, escuchar } from '../voz.js';
import { cargarEvidencias, borrarEvidencia, elegirArchivos, urlDe } from '../evidencias.js';
import { ubicacionActual } from '../plataforma.js';
import { derivar } from '../derivar.js';
import { pasosPara, REPLICAS, FOTOS_POR_TIPO } from '../../core/guia.js';
import { TIPOS, TIPO_POR_ID, CATEGORIA_POR_ID } from '../../core/tipos.js';
import { actualizarHecho, marcarPaso, agregarTercero, quitarTercero, agregarTestigo, quitarTestigo, anotar, cambiarEstado, completitud } from '../../core/legajo.js';
import { sellar } from '../../core/hash.js';
import { ASEGURADORAS, buscarAseguradora } from '../../core/directorio.js';
import { enlaceTel } from '../../core/enlaces.js';
import { KB_POR_ID } from '../../core/kb.js';

const paraInput = (iso) => {
  const f = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}T${p(f.getHours())}:${p(f.getMinutes())}`;
};

export async function vista({ params, ir }) {
  let legajo = await leerLegajo(params[0]);
  if (!legajo) { ir('#/legajos'); return null; }

  let pasos = pasosPara(legajo.tipo);
  let indice = Math.max(0, pasos.findIndex((p) => !legajo.pasos[p.id]));
  if (pasos.every((p) => legajo.pasos[p.id])) indice = pasos.length - 1;
  let replica = null;          // respuesta de Vera dentro del paso actual
  let cortarEscucha = null;

  const guardar = async (nuevo) => { legajo = nuevo; await guardarLegajo(legajo); };

  return {
    titulo: 'Tuve un siniestro', atras: '#/inicio', nav: false,
    html: html`<div id="guia"></div>`,
    montar(raiz) {
      const cont = raiz.querySelector('#guia');
      const dejarDeOir = alHablar((h) => cont.querySelector('.avatar')?.classList.toggle('hablando', h));

      const hablar = (clave, texto) => decir(`paso_${clave}`, texto);

      async function avanzar() {
        const paso = pasos[indice];
        await guardar(marcarPaso(legajo, paso.id));
        replica = null;
        if (indice < pasos.length - 1) { indice += 1; pintar(true); }
      }
      function retroceder() {
        replica = null;
        if (indice > 0) { indice -= 1; pintar(true); }
      }

      // ---------- cuerpo de cada paso ----------
      const cuerpos = {
        heridos: () => html`
          <div class="sino">
            <button data-heridos="si" class="${legajo.hecho.lesionados === true ? 'elegido' : ''}">Sí, hay heridos</button>
            <button data-heridos="no" class="${legajo.hecho.lesionados === false ? 'elegido' : ''}">No, nadie</button>
          </div>
          ${legajo.hecho.lesionados === true ? html`
            <a class="sos" href="${enlaceTel('911')}" style="text-decoration:none;margin-top:14px"><span class="pulso">${icono('telefono')}</span><span><b>Llamar al 911</b><span>Policía, bomberos y ambulancia</span></span></a>
            <label class="campo" style="margin-top:14px"><span>¿Quién y qué lesión? (cuando puedas)</span>
              <textarea id="lesionados-detalle" style="min-height:74px" placeholder="Ej.: acompañante con golpe en la cabeza">${legajo.hecho.lesionadosDetalle}</textarea></label>` : ''}`,

        seguridad: () => html`<div class="pila">
          ${['Luces de emergencia prendidas', 'Balizas colocadas', 'Todos fuera de la calzada'].map((t) => html`<div class="aviso bien">${icono('ok')}<span>${t}</span></div>`)}
          <p class="chico">Si es de noche o estás en ruta y tenés chaleco reflectivo, ponételo antes de bajar.</p></div>`,

        tipo: () => html`<div class="lista">${TIPOS.map((t) => html`
          <button class="item" data-tipo="${t.id}" style="${legajo.tipo === t.id && legajo.pasos.tipo ? 'outline:3px solid var(--amber)' : ''}">
            <span class="ic">${icono(t.icono)}</span><span class="cuerpo"><b>${t.nombre}</b><small>${t.resumen}</small></span></button>`)}</div>`,

        lugar: () => html`<div class="pila">
          <button class="btn claro ancho" id="btn-ubicacion">${icono('ubicacion')} ${legajo.hecho.lugar.lat != null ? 'Ubicación tomada · volver a tomar' : 'Tomar mi ubicación ahora'}</button>
          ${legajo.hecho.lugar.lat != null ? html`<p class="mini centrado mono">${legajo.hecho.lugar.lat}, ${legajo.hecho.lugar.lng}${legajo.hecho.lugar.precision ? ` · ±${legajo.hecho.lugar.precision} m` : ''}</p>` : ''}
          <label class="campo"><span>Calle y esquina, o ruta y kilómetro</span><input id="lugar-texto" value="${legajo.hecho.lugar.texto}" placeholder="Av. Italia y Comercio" autocomplete="off"></label>
          <label class="campo"><span>Fecha y hora del siniestro</span><input id="lugar-fecha" type="datetime-local" value="${paraInput(legajo.hecho.fecha)}" max="${paraInput(new Date())}"></label></div>`,

        fotos: () => html`<div class="pila">
          <p class="chico"><b>${legajo.evidencias.length}</b> foto${legajo.evidencias.length === 1 ? '' : 's'} cargada${legajo.evidencias.length === 1 ? '' : 's'}. Lo ideal son al menos 4.</p>
          ${FOTOS_POR_TIPO[legajo.tipo].map((cat) => {
    const c = CATEGORIA_POR_ID[cat];
    const mias = legajo.evidencias.filter((e) => e.categoria === cat);
    return html`<div class="slot"><div class="fila"><div class="crece"><b>${c.nombre}</b><p class="mini">${c.guia}</p></div>
              ${mias.length ? html`<span class="chip verde">${mias.length}</span>` : ''}</div>
              <div class="fotos">${mias.map((e) => html`<button class="foto" data-foto="${e.id}" aria-label="Quitar foto"><img data-src="${e.id}" alt=""><span class="sello">${(e.sha256 ?? '').slice(0, 8)}</span></button>`)}
                <button class="foto-nueva" data-sacar="${cat}"><span>${icono('camara')}Sacar</span></button>
                <button class="foto-nueva" data-galeria="${cat}"><span>${icono('subir')}Galería</span></button></div></div>`;
  })}</div>`,

        tercero: () => html`<div class="pila">
          ${legajo.terceros.map((t) => html`<div class="tarjeta"><div class="fila"><div class="crece"><h3>${t.nombre || t.matricula || 'Tercero'}</h3>
            <p class="chico">${[t.matricula, [t.marca, t.modelo].filter(Boolean).join(' '), t.aseguradora, t.poliza && `póliza ${t.poliza}`, t.telefono].filter(Boolean).join(' · ')}</p></div>
            <button class="btn fantasma chico" data-quitar-tercero="${t.id}" aria-label="Quitar">${icono('basura')}</button></div></div>`)}
          <form class="tarjeta pila" id="f-tercero">
            <h3>${legajo.terceros.length ? 'Agregar otro' : 'El otro conductor'}</h3>
            <label class="campo"><span>Nombre y apellido</span><input name="nombre" autocomplete="off"></label>
            <div class="dos"><label class="campo"><span>Cédula</span><input name="ci" inputmode="numeric" autocomplete="off"></label>
              <label class="campo"><span>Teléfono</span><input name="telefono" type="tel" inputmode="tel" autocomplete="off"></label></div>
            <div class="dos"><label class="campo"><span>Matrícula</span><input name="matricula" autocapitalize="characters" autocomplete="off"></label>
              <label class="campo"><span>Marca y modelo</span><input name="marca" autocomplete="off"></label></div>
            <div class="dos"><label class="campo"><span>Aseguradora</span><input name="aseguradora" list="lista-aseg" autocomplete="off"></label>
              <label class="campo"><span>N.º de póliza</span><input name="poliza" autocomplete="off"></label></div>
            <datalist id="lista-aseg">${ASEGURADORAS.map((a) => html`<option value="${a.nombre_corto}"></option>`)}</datalist>
            <button class="btn claro" type="submit">${icono('ok')} Guardar estos datos</button>
          </form></div>`,

        testigos: () => html`<div class="pila">
          ${legajo.testigos.map((t) => html`<div class="tarjeta"><div class="fila"><div class="crece"><h3>${t.nombre || 'Testigo'}</h3><p class="chico">${[t.telefono, t.nota].filter(Boolean).join(' · ')}</p></div>
            <button class="btn fantasma chico" data-quitar-testigo="${t.id}" aria-label="Quitar">${icono('basura')}</button></div></div>`)}
          <form class="tarjeta pila" id="f-testigo">
            <div class="dos"><label class="campo"><span>Nombre</span><input name="nombre" autocomplete="off"></label>
              <label class="campo"><span>Teléfono</span><input name="telefono" type="tel" inputmode="tel" autocomplete="off"></label></div>
            <label class="campo"><span>Qué vio / dónde estaba (opcional)</span><input name="nota" autocomplete="off"></label>
            <button class="btn claro" type="submit">${icono('ok')} Agregar testigo</button>
          </form>
          <p class="mini">Si no hubo testigos, seguí. Anotá igual si viste cámaras cerca: va en el relato.</p></div>`,

        policia: () => html`
          <div class="sino">
            <button data-policia="si" class="${legajo.hecho.policia.intervino === true ? 'elegido' : ''}">Sí, vino</button>
            <button data-policia="no" class="${legajo.hecho.policia.intervino === false ? 'elegido' : ''}">No vino</button>
          </div>
          ${legajo.hecho.policia.intervino === true ? html`<div class="pila" style="margin-top:14px">
            <label class="campo"><span>Seccional o Policía Caminera</span><input id="pol-seccional" value="${legajo.hecho.policia.seccional}" placeholder="Seccional 9.ª" autocomplete="off"></label>
            <label class="campo"><span>N.º de novedad o de parte</span><input id="pol-novedad" value="${legajo.hecho.policia.novedad}" autocomplete="off"><span class="ayuda">Si todavía no lo tenés, cargalo después desde el legajo.</span></label></div>` : ''}`,

        relato: () => html`<div class="pila">
          <label class="campo"><span>Qué pasó</span><textarea id="relato" style="min-height:170px" placeholder="Venía por… a unos … km/h. El otro vehículo…">${legajo.hecho.relato}</textarea></label>
          ${puedeEscuchar() ? html`<button class="btn claro ancho" id="btn-dictar">${icono('mic')} Dictarlo</button>`
    : html`<p class="mini">Para dictar, usá el micrófono del teclado de tu teléfono.</p>`}</div>`,

        cuidado: () => {
          const aseg = buscarAseguradora(legajo.vehiculo?.aseguradora);
          const tel = aseg?.siniestros;
          return html`<div class="pila">
          <div class="aviso peligro">${icono('alerta')}<span><b>No firmes nada en la calle</b> ni aceptes arreglos apurados. Desconfiá de quien se acerca a ofrecerte llevar el caso.</span></div>
          ${legajo.vehiculo?.aseguradora ? html`<div class="tarjeta"><h3>Avisá a ${legajo.vehiculo.aseguradora}</h3>
            <p class="chico" style="margin-top:4px">Aviso inmediato y denuncia formal dentro de 5 días corridos.</p>
            ${tel ? html`<a class="btn rojo ancho" style="margin-top:10px" href="${enlaceTel(tel.tel)}">${icono('telefono')} Siniestros: ${tel.muestra}</a>` : html`<p class="mini" style="margin-top:8px">El teléfono de siniestros está en tu póliza.</p>`}
            <label class="fila" style="margin-top:12px"><input type="checkbox" id="aviso-hecho" style="width:22px;height:22px" ${legajo.hecho.avisoAseguradora.hecho ? html`checked` : ''}><span>Ya avisé</span></label>
            <label class="campo" style="margin-top:10px"><span>N.º de siniestro que te dieron (opcional)</span><input id="aviso-numero" value="${legajo.hecho.avisoAseguradora.numero}" autocomplete="off"></label></div>`
    : html`<div class="aviso info">${icono('info')}<span>No hay un seguro cargado para este caso. Si tenés uno, avisale dentro de los 5 días corridos.</span></div>`}</div>`;
        },

        cierre: () => {
          const c = completitud(legajo);
          return html`<div class="pila">
          <div class="tarjeta"><div class="fila"><div class="crece"><h3>${legajo.numero}</h3><p class="chico">${TIPO_POR_ID[legajo.tipo].nombre}</p></div><span class="chip ${c.porcentaje >= 80 ? 'verde' : 'ambar'}">${c.porcentaje}% completo</span></div>
            <div class="progreso" style="margin-top:12px"><i style="width:${c.porcentaje}%"></i></div>
            ${c.faltan.length ? html`<p class="chico" style="margin-top:10px">Te falta: ${c.faltan.map((f) => f.nombre.toLowerCase()).join(', ')}. Lo podés completar después desde el legajo.</p>` : html`<p class="chico" style="margin-top:10px">Está todo lo necesario para que un profesional pueda trabajar.</p>`}
          </div>
          <button class="btn ambar ancho" id="btn-terminar">${icono('sello')} Sellar y abrir el legajo</button>
          <button class="btn wsp ancho" id="btn-abogado">${icono('balanza')} Enviar al abogado</button>
          <button class="btn claro ancho" id="btn-escribano">${icono('pluma')} Pedir un acta al escribano</button></div>`;
        },
      };

      // ---------- pintar y enganchar ----------
      function pintar(conVoz) {
        cortarEscucha?.();
        const paso = pasos[indice];
        const dicho = replica ? REPLICAS[replica] : paso;
        const esUltimo = indice === pasos.length - 1;
        const kb = paso.kb ? KB_POR_ID[paso.kb] : null;
        cont.innerHTML = html`
          <div class="pasos-barra" role="progressbar" aria-valuemin="1" aria-valuemax="${pasos.length}" aria-valuenow="${indice + 1}" aria-label="Paso ${indice + 1} de ${pasos.length}">
            ${pasos.map((p, i) => html`<i class="${i < indice ? 'hecho' : i === indice ? 'actual' : ''}"></i>`)}</div>
          <p class="mini">Paso ${indice + 1} de ${pasos.length} · ${legajo.numero}</p>
          <h1 class="titulo" data-paso="${paso.id}" style="margin:2px 0 14px">${paso.titulo}</h1>
          <div class="vera-cabeza">
            <button class="avatar" id="btn-repetir" aria-label="Escuchar de nuevo" style="border:0">${icono('sonido')}</button>
            <div class="globo">${formato(dicho.dice)}</div>
          </div>
          <div style="margin-top:16px">${cuerpos[paso.id]()}</div>
          ${kb ? html`<details class="acordeon" style="margin-top:14px"><summary>Más sobre esto: ${kb.titulo}</summary><div class="dentro">${formato(kb.respuesta)}
            ${kb.fuentes.length ? html`<p class="mini" style="margin-top:8px">Fuente: ${kb.fuentes.map((f, i) => html`${i ? ' · ' : ''}<a href="${f.u}" target="_blank" rel="noopener">${f.t}</a>`)}</p>` : ''}</div></details>` : ''}
          ${esUltimo ? '' : html`<div class="pie-pasos">
            ${indice > 0 ? html`<button class="btn claro" id="btn-atras">${icono('atras')} Atrás</button>` : ''}
            <button class="btn" id="btn-seguir">Seguir ${icono('flecha')}</button></div>`}
        `.toString();
        cont.querySelectorAll('img[data-src]').forEach(async (img) => { img.src = await urlDe(img.dataset.src); });
        enganchar(paso);
        if (conVoz) { hablar(replica ?? paso.id, dicho.voz); raiz.scrollTop = 0; }
        precargar([`paso_${pasos[indice + 1]?.id}`]);
      }

      function enganchar(paso) {
        const q = (s) => cont.querySelector(s);
        q('#btn-repetir').addEventListener('click', () => decir(`paso_${replica ?? paso.id}`, (replica ? REPLICAS[replica] : paso).voz, { forzar: true }));
        q('#btn-atras')?.addEventListener('click', retroceder);
        q('#btn-seguir')?.addEventListener('click', async () => { if (await alSalir(paso)) avanzar(); });

        cont.querySelectorAll('[data-heridos]').forEach((b) => b.addEventListener('click', async () => {
          const si = b.dataset.heridos === 'si';
          await guardar(anotar(actualizarHecho(legajo, { lesionados: si }), 'cliente', si ? 'Informó que hay heridos' : 'Informó que no hay heridos'));
          replica = si ? 'heridos_si' : 'heridos_no';
          pintar(true);
        }));
        cont.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', async () => {
          const tipo = b.dataset.tipo;
          await guardar(anotar({ ...legajo, tipo }, 'cliente', 'Tipo de siniestro', TIPO_POR_ID[tipo].nombre));
          pasos = pasosPara(tipo);
          indice = pasos.findIndex((p) => p.id === 'tipo');
          avanzar();
        }));
        q('#btn-ubicacion')?.addEventListener('click', async (ev) => {
          ev.currentTarget.disabled = true;
          ev.currentTarget.textContent = 'Buscando tu ubicación…';
          await alSalir(paso);
          const u = await ubicacionActual();
          if (u) { await guardar(anotar(actualizarHecho(legajo, { lugar: { ...legajo.hecho.lugar, ...u } }), 'cliente', 'Ubicación tomada', `${u.lat}, ${u.lng}`)); toast('Ubicación guardada'); } else toast('No pude tomar la ubicación. Escribí la calle y la esquina.');
          pintar(false);
        });
        const cargar = async (cat, camara) => {
          const elegidos = await elegirArchivos({ camara });
          if (!elegidos.length) return;
          toast('Guardando y sellando…');
          const antes = legajo.evidencias.length;
          legajo = await cargarEvidencias(legajo, cat, elegidos);
          const sumadas = legajo.evidencias.length - antes;
          toast(sumadas ? `${sumadas} foto${sumadas > 1 ? 's' : ''} guardada${sumadas > 1 ? 's' : ''}` : 'Esa foto ya estaba cargada');
          if (antes < 4 && legajo.evidencias.length >= 4) { replica = 'fotos_listas'; pintar(true); } else pintar(false);
        };
        cont.querySelectorAll('[data-sacar]').forEach((b) => b.addEventListener('click', () => cargar(b.dataset.sacar, true)));
        cont.querySelectorAll('[data-galeria]').forEach((b) => b.addEventListener('click', () => cargar(b.dataset.galeria, false)));
        cont.querySelectorAll('[data-foto]').forEach((b) => b.addEventListener('click', async () => {
          legajo = await borrarEvidencia(legajo, b.dataset.foto);
          toast('Foto quitada');
          pintar(false);
        }));
        q('#f-tercero')?.addEventListener('submit', async (ev) => { ev.preventDefault(); if (await guardarTercero(ev.currentTarget)) pintar(false); else toast('Cargá al menos el nombre o la matrícula.'); });
        cont.querySelectorAll('[data-quitar-tercero]').forEach((b) => b.addEventListener('click', async () => { await guardar(quitarTercero(legajo, b.dataset.quitarTercero)); pintar(false); }));
        q('#f-testigo')?.addEventListener('submit', async (ev) => { ev.preventDefault(); if (await guardarTestigo(ev.currentTarget)) pintar(false); else toast('Cargá el nombre o el teléfono.'); });
        cont.querySelectorAll('[data-quitar-testigo]').forEach((b) => b.addEventListener('click', async () => { await guardar(quitarTestigo(legajo, b.dataset.quitarTestigo)); pintar(false); }));
        cont.querySelectorAll('[data-policia]').forEach((b) => b.addEventListener('click', async () => {
          const si = b.dataset.policia === 'si';
          await guardar(actualizarHecho(legajo, { policia: { ...legajo.hecho.policia, intervino: si } }));
          replica = si ? null : 'policia_no';
          pintar(!si);
        }));
        q('#btn-dictar')?.addEventListener('click', (ev) => {
          const boton = ev.currentTarget;
          const area = q('#relato');
          const base = area.value.trim();
          boton.textContent = 'Escuchando… tocá Seguir cuando termines';
          cortarEscucha = escuchar({
            alParcial: (t) => { area.value = `${base} ${t}`.trim(); },
            alError: (e) => toast(e === 'not-allowed' ? 'Falta el permiso del micrófono.' : 'No pude escuchar. Probá escribirlo.'),
            alCerrar: () => { boton.innerHTML = `${icono('mic')} Seguir dictando`; cortarEscucha = null; },
          });
        });
        q('#btn-terminar')?.addEventListener('click', async () => { await terminar(); ir(`#/legajo/${legajo.id}`); });
        q('#btn-abogado')?.addEventListener('click', async () => { await terminar(); derivar(legajo, 'abogado', (l) => { legajo = l; ir(`#/legajo/${legajo.id}`); }); });
        q('#btn-escribano')?.addEventListener('click', async () => { await terminar(); derivar(legajo, 'escribano', (l) => { legajo = l; ir(`#/legajo/${legajo.id}`); }); });
      }

      async function guardarTercero(form) {
        const d = leerFormulario(form);
        if (!d.nombre && !d.matricula) return false;
        const [marca, ...resto] = (d.marca ?? '').split(' ');
        await guardar(agregarTercero(legajo, { nombre: d.nombre, ci: d.ci, telefono: d.telefono, matricula: d.matricula.toUpperCase(), marca: marca ?? '', modelo: resto.join(' '), aseguradora: d.aseguradora, poliza: d.poliza }));
        toast('Datos guardados');
        return true;
      }
      async function guardarTestigo(form) {
        const d = leerFormulario(form);
        if (!d.nombre && !d.telefono) return false;
        await guardar(agregarTestigo(legajo, d));
        toast('Testigo agregado');
        return true;
      }

      // Guarda lo que haya escrito en el paso antes de salir de él. Devuelve false si no se puede seguir.
      async function alSalir(paso) {
        const q = (s) => cont.querySelector(s);
        if (paso.id === 'heridos') {
          if (legajo.hecho.lesionados === null) { toast('Decime primero si hay alguien herido.'); return false; }
          const d = q('#lesionados-detalle');
          if (d) await guardar(actualizarHecho(legajo, { lesionadosDetalle: d.value.trim() }));
        }
        if (paso.id === 'lugar') {
          const texto = q('#lugar-texto').value.trim();
          const fecha = q('#lugar-fecha').value;
          const f = fecha ? new Date(fecha) : new Date(legajo.hecho.fecha);
          if (f > new Date()) { toast('La fecha del siniestro no puede ser futura.'); return false; }
          await guardar(actualizarHecho(legajo, { lugar: { ...legajo.hecho.lugar, texto }, fecha: f.toISOString() }));
        }
        if (paso.id === 'tercero') {
          const f = q('#f-tercero');
          if (f && (f.nombre.value.trim() || f.matricula.value.trim())) await guardarTercero(f);
        }
        if (paso.id === 'testigos') {
          const f = q('#f-testigo');
          if (f && (f.nombre.value.trim() || f.telefono.value.trim())) await guardarTestigo(f);
        }
        if (paso.id === 'policia' && legajo.hecho.policia.intervino === true) {
          await guardar(actualizarHecho(legajo, { policia: { intervino: true, seccional: q('#pol-seccional').value.trim(), novedad: q('#pol-novedad').value.trim() } }));
        }
        if (paso.id === 'relato') {
          cortarEscucha?.();
          const texto = q('#relato').value.trim();
          if (texto !== legajo.hecho.relato) await guardar(anotar(actualizarHecho(legajo, { relato: texto }), 'cliente', 'Relato cargado', `${texto.length} caracteres`));
        }
        if (paso.id === 'cuidado' && q('#aviso-hecho')) {
          const hecho = q('#aviso-hecho').checked;
          const numero = q('#aviso-numero').value.trim();
          const previo = legajo.hecho.avisoAseguradora;
          let l = actualizarHecho(legajo, { avisoAseguradora: { hecho, numero, fecha: hecho ? (previo.fecha ?? new Date().toISOString()) : null } });
          if (hecho && !previo.hecho) l = anotar(l, 'cliente', 'Aviso a la aseguradora', numero ? `Siniestro n.º ${numero}` : '');
          await guardar(l);
        }
        return true;
      }

      async function terminar() {
        callar();
        let l = marcarPaso(legajo, 'cierre');
        if (l.estado === 'en_calle') l = anotar(cambiarEstado(l, 'abierto', 'sistema'), 'vera', 'Guía completada', 'Todos los pasos en el lugar');
        if (l.evidencias.length && !l.sello) l = anotar(await sellar(l), 'sistema', 'Legajo sellado', `${l.evidencias.length} archivo(s)`);
        await guardar(l);
      }

      pintar(Boolean(estado.voz));
      return () => { dejarDeOir(); cortarEscucha?.(); callar(); };
    },
  };
}

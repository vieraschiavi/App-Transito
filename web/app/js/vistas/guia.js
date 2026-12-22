// "Tuve un siniestro": Vera recorre los pasos con la persona, hablando, y va llenando el legajo.
// Cada respuesta se guarda en el momento, y lo que se escribe se guarda mientras se escribe: si se
// corta la app, se toca "atrás" o entra una llamada, se retoma donde quedó sin perder nada.

import { estado, leerLegajo, guardarLegajo, actorActual } from '../estado.js';
import { html, icono, formato, toast, leerFormulario, confirmar, visorFoto } from '../ui.js';
import { decir, callar, alHablar, precargar, puedeEscuchar, escuchar } from '../voz.js';
import { cargarEvidencias, borrarEvidencia, elegirArchivos, urlDe, procedencia } from '../evidencias.js';
import { ubicacionActual } from '../plataforma.js';
import { cambiarVehiculoDelLegajo, elegirVehiculo } from '../siniestro.js';
import { derivar } from '../derivar.js';
import { pasosPara, REPLICAS, FOTOS_POR_TIPO } from '../../core/guia.js';
import { TIPOS, TIPO_POR_ID, CATEGORIA_POR_ID } from '../../core/tipos.js';
import { actualizarHecho, marcarPaso, agregarTercero, quitarTercero, agregarTestigo, quitarTestigo, anotar, cambiarEstado, cambiarVehiculo, completitud, SIN_VEHICULO_PROPIO } from '../../core/legajo.js';
import { fechaLarga } from '../../core/texto.js';
import { sellar } from '../../core/hash.js';
import { ASEGURADORAS } from '../../core/directorio.js';
import { enlaceTel } from '../../core/enlaces.js';
import { KB_POR_ID } from '../../core/kb.js';
import { botonesSeguro, hojaAviso, hojaTarjeta, montarAsistencia } from '../asistir.js';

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

  // El legajo de esta pantalla es uno solo y está en memoria: todo cambio se aplica sobre él en el
  // mismo instante (nunca sobre una copia vieja) y recién después se escribe en el equipo.
  const aplicar = async (fn) => { legajo = fn(legajo); await guardarLegajo(legajo); return legajo; };
  const guardar = (nuevo) => aplicar(() => nuevo);
  const acceso = { leer: () => legajo, aplicar };
  let relatoAnotado = legajo.hecho.relato;   // el último relato que quedó asentado en la bitácora
  let cargandoFotos = 0;
  let vehiculoQuitado = false;   // en esta guía se sacó el vehículo al elegir un tipo sin vehículo propio

  return {
    titulo: 'Tuve un siniestro', atras: '#/inicio', nav: false,
    html: html`<div id="guia"></div>`,
    montar(raiz) {
      const cont = raiz.querySelector('#guia');
      const dejarDeOir = alHablar((h) => cont.querySelector('.avatar')?.classList.toggle('hablando', h));

      const hablar = (clave, texto) => decir(`paso_${clave}`, texto);

      // Un toque a la vez: con las manos temblando se toca dos veces, y el segundo toque caería sobre
      // el paso siguiente recién pintado (lo saltearía sin haberlo visto).
      let ocupado = false;
      let libreDesde = 0;
      const unToque = (fn) => async (ev) => {
        if (ocupado || Date.now() < libreDesde) return;
        ocupado = true;
        try { await fn(ev); } finally { ocupado = false; libreDesde = Date.now() + 400; }
      };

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
              <div class="fotos">${mias.map((e) => html`<button class="foto" data-foto="${e.id}" aria-label="Ver la foto de ${c.nombre.toLowerCase()}"><img data-src="${e.id}" alt=""><span class="sello">${(e.sha256 ?? '').slice(0, 8)}</span></button>`)}
                <button class="foto-nueva" data-sacar="${cat}"><span>${icono('camara')}Sacar</span></button>
                <button class="foto-nueva" data-galeria="${cat}"><span>${icono('subir')}Galería</span></button></div></div>`;
  })}</div>`,

        tercero: () => html`<div class="pila">
          <button class="btn claro ancho" id="btn-mis-datos">${icono('tarjeta')} Mostrarle mis datos al otro conductor</button>
          ${legajo.terceros.map((t) => html`<div class="tarjeta"><div class="fila"><div class="crece"><h3>${t.nombre || t.matricula || 'Tercero'}</h3>
            <p class="chico">${[t.matricula, [t.marca, t.modelo].filter(Boolean).join(' '), t.aseguradora, t.poliza && `póliza ${t.poliza}`, t.telefono].filter(Boolean).join(' · ')}</p></div>
            <button class="btn fantasma chico" data-quitar-tercero="${t.id}" aria-label="Quitar a ${t.nombre || t.matricula || 'este tercero'}">${icono('basura')}</button></div></div>`)}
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
            <button class="btn fantasma chico" data-quitar-testigo="${t.id}" aria-label="Quitar a ${t.nombre || 'este testigo'}">${icono('basura')}</button></div></div>`)}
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

        cuidado: () => html`<div class="pila">
          <div class="aviso peligro">${icono('alerta')}<span><b>No firmes nada en la calle</b> ni aceptes arreglos apurados. Desconfiá de quien se acerca a ofrecerte llevar el caso.</span></div>
          ${legajo.vehiculo?.aseguradora && legajo.vehiculo.cobertura !== 'ninguno' ? html`<div class="tarjeta"><h3>Avisá a ${legajo.vehiculo.aseguradora}</h3>
            <p class="chico" style="margin-top:4px">Aviso inmediato y denuncia formal dentro de 5 días corridos.</p>
            <div style="margin-top:10px">${botonesSeguro(legajo.vehiculo, { cuantas: 3 })}</div>
            <button class="btn claro ancho" id="btn-aviso-redactado" style="margin-top:10px">${icono('documento')} Ver el aviso ya redactado</button>
            <label class="fila" style="margin-top:12px"><input type="checkbox" id="aviso-hecho" style="width:22px;height:22px" ${legajo.hecho.avisoAseguradora.hecho ? html`checked` : ''}><span>Ya avisé</span></label>
            <label class="campo" style="margin-top:10px"><span>N.º de siniestro que te dieron (opcional)</span><input id="aviso-numero" value="${legajo.hecho.avisoAseguradora.numero}" autocomplete="off"></label></div>`
    : html`<div class="aviso info">${icono('info')}<span>No hay un seguro cargado para este caso. Si tenés uno, avisale dentro de los 5 días corridos.</span></div>`}
          <button class="btn claro ancho" data-avisar-contacto>${icono('whatsapp')} Avisarle a mi contacto dónde estoy</button></div>`,

        cierre: () => {
          const c = completitud(legajo);
          return html`<div class="pila">
          <div class="tarjeta"><div class="fila"><div class="crece"><h3>${legajo.numero}</h3><p class="chico">${TIPO_POR_ID[legajo.tipo].nombre}</p></div><span class="chip ${c.porcentaje >= 80 ? 'verde' : 'ambar'}">${c.porcentaje}% completo</span></div>
            <div class="progreso" style="margin-top:12px"><i style="width:${c.porcentaje}%"></i></div>
            ${c.faltan.length ? html`<p class="chico" style="margin-top:10px">Te falta: ${c.faltan.map((f) => f.nombre.toLowerCase()).join(', ')}. Lo podés completar después desde el legajo.</p>` : html`<p class="chico" style="margin-top:10px">Está todo lo necesario para que un profesional pueda trabajar.</p>`}
          </div>
          <div class="tarjeta"><div class="fila"><span class="ic-redondo">${icono(legajo.vehiculo ? 'auto' : 'persona')}</span>
            <div class="crece"><h3>${legajo.vehiculo ? `${legajo.vehiculo.marca ?? ''} ${legajo.vehiculo.modelo ?? ''}`.trim() || 'Tu vehículo' : 'Sin vehículo propio'}</h3>
              <p class="mini">${legajo.vehiculo ? [legajo.vehiculo.matricula, legajo.vehiculo.aseguradora].filter(Boolean).join(' · ') : 'El legajo va sin un vehículo ni un seguro tuyos.'}</p></div>
            <button class="btn claro chico" id="btn-vehiculo">Cambiar</button></div></div>
          <button class="btn ambar ancho" id="btn-terminar">${icono('sello')} Sellar y abrir el legajo</button>
          <button class="btn wsp ancho" id="btn-abogado">${icono('balanza')} Enviar al abogado</button>
          <button class="btn claro ancho" id="btn-escribano">${icono('pluma')} Pedir un acta al escribano</button></div>`;
        },
      };

      // ---------- pintar y enganchar ----------
      function pintar(conVoz) {
        cortarEscucha?.();
        // Antes de borrar la pantalla, lo que estaba escrito en ella pasa al legajo.
        if (capturar()) guardarLegajo(legajo);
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
        // Lo que Vera puede decir enseguida queda decodificado: el paso siguiente y las respuestas de este.
        const replicasDeEste = { heridos: ['heridos_si', 'heridos_no'], fotos: ['fotos_listas'], policia: ['policia_no'] }[paso.id] ?? [];
        precargar([`paso_${pasos[indice + 1]?.id}`, ...replicasDeEste.map((r) => `paso_${r}`)]);
      }

      function enganchar(paso) {
        const q = (s) => cont.querySelector(s);
        q('#btn-repetir').addEventListener('click', () => decir(`paso_${replica ?? paso.id}`, (replica ? REPLICAS[replica] : paso).voz, { forzar: true }));
        q('#btn-atras')?.addEventListener('click', unToque(async () => { await persistir(); retroceder(); }));
        q('#btn-seguir')?.addEventListener('click', unToque(async () => { if (await alSalir(paso)) await avanzar(); }));

        cont.querySelectorAll('[data-heridos]').forEach((b) => b.addEventListener('click', async () => {
          const si = b.dataset.heridos === 'si';
          await guardar(anotar(actualizarHecho(legajo, { lesionados: si }), actorActual(), si ? 'Informó que hay heridos' : 'Informó que no hay heridos'));
          replica = si ? 'heridos_si' : 'heridos_no';
          pintar(true);
        }));
        cont.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', unToque(async () => {
          const tipo = b.dataset.tipo;
          await guardar(anotar({ ...legajo, tipo }, actorActual(), 'Tipo de siniestro', TIPO_POR_ID[tipo].nombre));
          // A pie, en bici o de pasajero puede no haber ido en su vehículo: el legajo no puede salir
          // con un auto y una póliza que no tuvieron nada que ver.
          if (SIN_VEHICULO_PROPIO.includes(tipo) && legajo.vehiculo) {
            const nombre = `${legajo.vehiculo.marca ?? ''} ${legajo.vehiculo.modelo ?? ''}`.trim() || 'tu vehículo';
            const manejaba = await confirmar(`¿Ibas manejando tu ${nombre}?`, 'Si ibas a pie, en bicicleta o como pasajero, el legajo va sin tu vehículo ni tu seguro.', { si: 'Sí, iba manejando', no: 'No iba en él' });
            if (!manejaba) { vehiculoQuitado = true; await aplicar((l) => cambiarVehiculo(l, null, actorActual())); }
          } else if (!SIN_VEHICULO_PROPIO.includes(tipo) && !legajo.vehiculo && vehiculoQuitado && estado.vehiculos.length) {
            // Se había sacado el vehículo al elegir "peatón" y después se corrigió el tipo: se vuelve a preguntar.
            const v = await elegirVehiculo();
            if (v) await aplicar((l) => cambiarVehiculo(l, v, actorActual()));
            vehiculoQuitado = false;
          }
          pasos = pasosPara(tipo);
          indice = pasos.findIndex((p) => p.id === 'tipo');
          await avanzar();
        })));
        q('#btn-ubicacion')?.addEventListener('click', async (ev) => {
          const boton = ev.currentTarget;
          boton.disabled = true;
          boton.textContent = 'Buscando tu ubicación…';
          const u = await ubicacionActual();
          if (pasos[indice].id !== 'lugar') return;   // mientras buscaba, la persona siguió de largo
          // Lo que se escribió mientras se buscaba pasa al legajo antes de volver a pintar.
          capturar();
          if (u) { await guardar(anotar(actualizarHecho(legajo, { lugar: { ...legajo.hecho.lugar, ...u } }), actorActual(), 'Ubicación tomada', `${u.lat}, ${u.lng}`)); toast('Ubicación guardada'); } else toast('No pude tomar la ubicación. Escribí la calle y la esquina.');
          pintar(false);
        });
        const cargar = async (cat, camara) => {
          const elegidos = await elegirArchivos({ camara });
          if (!elegidos.length) return;
          toast('Guardando y sellando…', 20000);
          const antes = legajo.evidencias.length;
          cargandoFotos += 1;
          let r;
          try { r = await cargarEvidencias(acceso, cat, elegidos, { camara }); } finally { cargandoFotos -= 1; }
          toast(r.fallo ? `No se pudieron guardar todas las fotos${r.sumadas ? ` (quedaron ${r.sumadas})` : ''}. Puede faltar espacio en el teléfono.`
            : r.sumadas ? `${r.sumadas} foto${r.sumadas > 1 ? 's' : ''} guardada${r.sumadas > 1 ? 's' : ''}` : 'Esa foto ya estaba cargada', r.fallo ? 5000 : undefined);
          if (pasos[indice].id !== 'fotos') return;    // ya está en otro paso: las fotos quedaron guardadas igual
          if (antes < 4 && legajo.evidencias.length >= 4) { replica = 'fotos_listas'; pintar(true); } else pintar(false);
        };
        cont.querySelectorAll('[data-sacar]').forEach((b) => b.addEventListener('click', () => cargar(b.dataset.sacar, true)));
        cont.querySelectorAll('[data-galeria]').forEach((b) => b.addEventListener('click', () => cargar(b.dataset.galeria, false)));
        // Tocar una foto la muestra. Quitarla es otra decisión, con su confirmación: es evidencia.
        cont.querySelectorAll('[data-foto]').forEach((b) => b.addEventListener('click', async () => {
          const e = legajo.evidencias.find((x) => x.id === b.dataset.foto);
          if (!e) return;
          visorFoto({
            url: await urlDe(e.id), alt: CATEGORIA_POR_ID[e.categoria].nombre,
            pie: html`<b>${CATEGORIA_POR_ID[e.categoria].nombre}</b><br>${[procedencia(e), fechaLarga(e.capturada, { hora: true })].filter(Boolean).join(' · ')}`,
            acciones: [{ rotulo: 'Quitar del legajo', icono: 'basura', clase: 'claro', alTocar: async ({ cerrar }) => {
              if (!(await confirmar('¿Quitar esta foto?', 'Se borra del teléfono y queda anotado en el legajo que se quitó.', { si: 'Quitar', peligro: true }))) return;
              cerrar();
              await borrarEvidencia(acceso, e.id);
              toast('Foto quitada');
              if (pasos[indice].id === 'fotos') pintar(false);
            } }],
          });
        }));
        montarAsistencia(cont, { vehiculo: legajo.vehiculo, lugar: legajo.hecho.lugar.texto });
        q('#btn-mis-datos')?.addEventListener('click', () => hojaTarjeta(legajo.vehiculo));
        q('#btn-aviso-redactado')?.addEventListener('click', () => hojaAviso(legajo, async (numero) => {
          q('#aviso-hecho').checked = true;
          q('#aviso-numero').value = numero;
          await persistir();
          toast('Quedó marcado como avisado.');
        }));
        q('#f-tercero')?.addEventListener('submit', unToque(async (ev) => { ev.preventDefault(); if (await guardarTercero(ev.target)) pintar(false); else toast('Escribí al menos un dato del otro conductor.'); }));
        q('#f-tercero')?.addEventListener('submit', (ev) => ev.preventDefault());
        cont.querySelectorAll('[data-quitar-tercero]').forEach((b) => b.addEventListener('click', async () => {
          const t = legajo.terceros.find((x) => x.id === b.dataset.quitarTercero);
          if (!t || !(await confirmar(`¿Quitar a ${t.nombre || t.matricula || 'este tercero'}?`, 'Se borran sus datos del legajo. Queda anotado que se quitó.', { si: 'Quitar', peligro: true }))) return;
          await aplicar((l) => quitarTercero(l, t.id, new Date(), actorActual()));
          pintar(false);
        }));
        q('#f-testigo')?.addEventListener('submit', unToque(async (ev) => { ev.preventDefault(); if (await guardarTestigo(ev.target)) pintar(false); else toast('Escribí al menos un dato del testigo.'); }));
        q('#f-testigo')?.addEventListener('submit', (ev) => ev.preventDefault());
        cont.querySelectorAll('[data-quitar-testigo]').forEach((b) => b.addEventListener('click', async () => {
          const t = legajo.testigos.find((x) => x.id === b.dataset.quitarTestigo);
          if (!t || !(await confirmar(`¿Quitar a ${t.nombre || 'este testigo'}?`, 'Se borran sus datos del legajo. Queda anotado que se quitó.', { si: 'Quitar', peligro: true }))) return;
          await aplicar((l) => quitarTestigo(l, t.id, new Date(), actorActual()));
          pintar(false);
        }));
        cont.querySelectorAll('[data-policia]').forEach((b) => b.addEventListener('click', async () => {
          const si = b.dataset.policia === 'si';
          await guardar(actualizarHecho(legajo, { policia: { ...legajo.hecho.policia, intervino: si } }));
          replica = si ? null : 'policia_no';
          pintar(!si);
        }));
        q('#btn-dictar')?.addEventListener('click', (ev) => {
          // Con el micrófono abierto, el mismo botón lo corta: no se abre un segundo.
          if (cortarEscucha) { cortarEscucha(); return; }
          const boton = ev.currentTarget;
          const area = q('#relato');
          const base = area.value.trim();
          boton.textContent = 'Escuchando… tocá acá para cortar';
          cortarEscucha = escuchar({
            alParcial: (t) => { area.value = `${base} ${t}`.trim(); programarGuardado(); },
            alError: (e) => toast(e === 'not-allowed' ? 'Falta el permiso del micrófono.' : 'No pude escuchar. Probá escribirlo.'),
            alCerrar: () => { boton.innerHTML = `${icono('mic')} Seguir dictando`; cortarEscucha = null; },
          });
        });
        q('#btn-vehiculo')?.addEventListener('click', async () => { if (await cambiarVehiculoDelLegajo(acceso, actorActual())) pintar(false); });
        q('#btn-terminar')?.addEventListener('click', unToque(async () => { if (await terminar()) ir(`#/legajo/${legajo.id}`); }));
        q('#btn-abogado')?.addEventListener('click', unToque(async () => { if (await terminar()) derivar(legajo, 'abogado', (l) => { legajo = l; ir(`#/legajo/${legajo.id}`); }); }));
        q('#btn-escribano')?.addEventListener('click', unToque(async () => { if (await terminar()) derivar(legajo, 'escribano', (l) => { legajo = l; ir(`#/legajo/${legajo.id}`); }); }));
      }

      async function guardarTercero(form) {
        const d = leerFormulario(form);
        // Cualquier dato sirve: a veces lo único que se consigue es un teléfono o el nombre del seguro.
        if (!Object.values(d).some(Boolean)) return false;
        const [marca, ...resto] = (d.marca ?? '').split(' ');
        const tercero = { nombre: d.nombre, ci: d.ci, telefono: d.telefono, matricula: d.matricula.toUpperCase(), marca: marca ?? '', modelo: resto.join(' '), aseguradora: d.aseguradora, poliza: d.poliza };
        form.reset();   // ya está tomado: si la pantalla se cierra ahora, no se guarda dos veces
        await aplicar((l) => agregarTercero(l, tercero, new Date(), actorActual()));
        toast('Datos guardados');
        return true;
      }
      async function guardarTestigo(form) {
        const d = leerFormulario(form);
        if (!Object.values(d).some(Boolean)) return false;
        form.reset();
        await aplicar((l) => agregarTestigo(l, d, new Date(), actorActual()));
        toast('Testigo agregado');
        return true;
      }

      // ---------- guardar lo escrito ----------
      // Pasa al legajo (en memoria) lo que hay escrito en el paso que está en pantalla. Es sincrónico
      // a propósito: se puede llamar justo antes de repintar o de salir. Devuelve si algo cambió.
      function capturar() {
        const q = (s) => cont.querySelector(s);
        const id = q('[data-paso]')?.dataset.paso;
        if (!id) return false;
        const antes = legajo;
        const h = legajo.hecho;
        if (id === 'heridos' && q('#lesionados-detalle')) {
          const detalle = q('#lesionados-detalle').value.trim();
          if (detalle !== h.lesionadosDetalle) legajo = actualizarHecho(legajo, { lesionadosDetalle: detalle });
        }
        if (id === 'lugar' && q('#lugar-texto')) {
          const texto = q('#lugar-texto').value.trim();
          const valor = q('#lugar-fecha').value;
          const f = valor ? new Date(valor) : null;
          // Una fecha futura o a medio escribir no se guarda: queda la que estaba.
          const fecha = f && !Number.isNaN(f.getTime()) && f <= new Date() ? f.toISOString() : h.fecha;
          if (texto !== h.lugar.texto || fecha.slice(0, 16) !== h.fecha.slice(0, 16)) legajo = actualizarHecho(legajo, { lugar: { ...h.lugar, texto }, fecha });
        }
        if (id === 'policia' && h.policia.intervino === true && q('#pol-seccional')) {
          const seccional = q('#pol-seccional').value.trim();
          const novedad = q('#pol-novedad').value.trim();
          if (seccional !== h.policia.seccional || novedad !== h.policia.novedad) legajo = actualizarHecho(legajo, { policia: { intervino: true, seccional, novedad } });
        }
        if (id === 'relato' && q('#relato')) {
          const relato = q('#relato').value.trim();
          if (relato !== h.relato) legajo = actualizarHecho(legajo, { relato });
        }
        if (id === 'cuidado' && q('#aviso-hecho')) {
          const hecho = q('#aviso-hecho').checked;
          const numero = q('#aviso-numero').value.trim();
          const previo = h.avisoAseguradora;
          if (hecho !== previo.hecho || numero !== previo.numero) {
            legajo = actualizarHecho(legajo, { avisoAseguradora: { hecho, numero, fecha: hecho ? (previo.fecha ?? new Date().toISOString()) : null } });
            if (hecho && !previo.hecho) legajo = anotar(legajo, actorActual(), 'Aviso a la aseguradora', numero ? `Siniestro n.º ${numero}` : '');
          }
        }
        return legajo !== antes;
      }
      async function persistir() { if (capturar()) await guardarLegajo(legajo); }
      let reloj = null;
      function programarGuardado() { clearTimeout(reloj); reloj = setTimeout(persistir, 600); }
      cont.addEventListener('input', programarGuardado);
      cont.addEventListener('change', programarGuardado);
      const alOcultar = () => { if (document.visibilityState === 'hidden') persistir(); };
      document.addEventListener('visibilitychange', alOcultar);
      window.addEventListener('pagehide', persistir);

      // El relato se asienta en la bitácora una vez por versión, no en cada tecla.
      function asentarRelato() {
        const texto = legajo.hecho.relato;
        if (texto === relatoAnotado) return;
        relatoAnotado = texto;
        legajo = anotar(legajo, actorActual(), 'Relato cargado', `${texto.length} caracteres`);
      }

      // Guarda lo que haya escrito en el paso antes de salir de él. Devuelve false si no se puede seguir.
      async function alSalir(paso) {
        const q = (s) => cont.querySelector(s);
        if (paso.id === 'heridos' && legajo.hecho.lesionados === null) { toast('Decime primero si hay alguien herido.'); return false; }
        if (paso.id === 'lugar') {
          const valor = q('#lugar-fecha')?.value;
          if (valor && new Date(valor) > new Date()) { toast('La fecha del siniestro no puede ser futura.'); return false; }
        }
        if (paso.id === 'relato') cortarEscucha?.();
        capturar();
        if (paso.id === 'relato') asentarRelato();
        await guardarLegajo(legajo);
        // Lo que quedó escrito en el formulario sin tocar "Guardar" también cuenta.
        if (paso.id === 'tercero' && q('#f-tercero')) await guardarTercero(q('#f-tercero'));
        if (paso.id === 'testigos' && q('#f-testigo')) await guardarTestigo(q('#f-testigo'));
        return true;
      }

      async function terminar() {
        if (cargandoFotos > 0) { toast('Esperá un momento: todavía se están guardando fotos.'); return false; }
        callar();
        await aplicar((l) => {
          const conPaso = marcarPaso(l, 'cierre');
          return conPaso.estado === 'en_calle' ? anotar(cambiarEstado(conPaso, 'abierto', 'sistema'), 'vera', 'Guía completada', 'Todos los pasos en el lugar') : conPaso;
        });
        if (legajo.evidencias.length && !legajo.sello) {
          // El sello se calcula sobre lo que hay ahora y solo se aplica si las fotos siguen siendo las mismas.
          const base = legajo;
          const { sello } = await sellar(base);
          await aplicar((l) => (l.evidencias.length === base.evidencias.length && !l.sello
            ? anotar({ ...l, sello }, 'sistema', 'Legajo sellado', `${l.evidencias.length} archivo(s)`) : l));
        }
        return true;
      }

      pintar(Boolean(estado.voz));
      return () => {
        // Al salir de la pantalla (flecha, botón atrás de Android, otra sección) se guarda lo escrito,
        // incluido un tercero o un testigo a medio cargar.
        clearTimeout(reloj);
        document.removeEventListener('visibilitychange', alOcultar);
        window.removeEventListener('pagehide', persistir);
        capturar();
        asentarRelato();
        const guardado = guardarLegajo(legajo);
        const fTercero = cont.querySelector('#f-tercero');
        const fTestigo = cont.querySelector('#f-testigo');
        if (fTercero) guardado.then(() => guardarTercero(fTercero)).catch(() => {});
        if (fTestigo) guardado.then(() => guardarTestigo(fTestigo)).catch(() => {});
        dejarDeOir(); cortarEscucha?.(); callar();
      };
    },
  };
}

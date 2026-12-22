import { estado, guardarVehiculos } from '../estado.js';
import { html, icono, hoja, toast, leerFormulario, confirmar } from '../ui.js';
import { COBERTURAS } from '../../core/tipos.js';
import { ASEGURADORAS } from '../../core/directorio.js';
import { nuevoId } from '../../core/legajo.js';
import { fechaCorta } from '../../core/texto.js';
import { vencimientos } from '../../core/asistencia.js';
import { eventoDeDia } from '../../core/calendario.js';
import { botonesSeguro, montarAsistencia, alCalendario, hojaTarjeta } from '../asistir.js';

const anioActual = new Date().getFullYear();

function formulario(v = {}) {
  const otra = v.aseguradora && !ASEGURADORAS.some((a) => a.nombre_corto === v.aseguradora);
  return html`<h2>${v.id ? 'Editar vehículo' : 'Nuevo vehículo'}</h2>
  <form class="pila" id="f-veh">
    <div class="dos">
      <label class="campo"><span>Marca</span><input name="marca" required value="${v.marca ?? ''}" placeholder="Volkswagen" autocomplete="off"></label>
      <label class="campo"><span>Modelo</span><input name="modelo" required value="${v.modelo ?? ''}" placeholder="Gol" autocomplete="off"></label>
    </div>
    <div class="dos">
      <label class="campo"><span>Año</span><input name="anio" type="number" inputmode="numeric" min="1950" max="${anioActual + 1}" required value="${v.anio ?? ''}" placeholder="${anioActual}"></label>
      <label class="campo"><span>Matrícula</span><input name="matricula" required value="${v.matricula ?? ''}" placeholder="SBX 1234" autocapitalize="characters" autocomplete="off"></label>
    </div>
    <label class="campo"><span>Aseguradora</span>
      <select name="aseguradora">
        <option value="">Elegí…</option>
        ${ASEGURADORAS.map((a) => html`<option value="${a.nombre_corto}" ${v.aseguradora === a.nombre_corto ? html`selected` : ''}>${a.nombre_corto}</option>`)}
        <option value="__otra" ${otra ? html`selected` : ''}>Otra</option>
        <option value="__ninguna" ${v.cobertura === 'ninguno' ? html`selected` : ''}>No tengo seguro</option>
      </select></label>
    <label class="campo" id="c-otra" ${otra ? '' : html`hidden`}><span>Nombre de la aseguradora</span><input name="aseguradoraOtra" value="${otra ? v.aseguradora : ''}"></label>
    <div class="dos">
      <label class="campo"><span>N.º de póliza</span><input name="poliza" value="${v.poliza ?? ''}" autocomplete="off"></label>
      <label class="campo"><span>Vence</span><input name="vencimiento" type="date" value="${v.vencimiento ?? ''}"></label>
    </div>
    <label class="campo"><span>Cobertura</span>
      <select name="cobertura">${COBERTURAS.map((c) => html`<option value="${c.id}" ${(v.cobertura ?? 'nose') === c.id ? html`selected` : ''}>${c.nombre}</option>`)}</select></label>
    <details class="acordeon" ${v.telSiniestros || v.telAuxilio || otra ? html`open` : ''}><summary>Teléfonos de tu póliza (opcional)</summary><div class="dentro pila">
      <p class="mini">Si tu aseguradora no está en la lista, o tu póliza trae otros números, cargalos acá y quedan a un toque.</p>
      <div class="dos"><label class="campo"><span>Siniestros</span><input name="telSiniestros" type="tel" inputmode="tel" value="${v.telSiniestros ?? ''}" autocomplete="off"></label>
        <label class="campo"><span>Auxilio / grúa</span><input name="telAuxilio" type="tel" inputmode="tel" value="${v.telAuxilio ?? ''}" autocomplete="off"></label></div></div></details>
    <button class="btn ancho" type="submit">Guardar</button>
    ${v.id ? html`<button class="btn fantasma ancho" type="button" id="btn-borrar" style="color:var(--rojo)">${icono('basura')} Quitar este vehículo</button>` : ''}
  </form>`;
}

export async function vista({ repintar }) {
  const lista = estado.vehiculos;
  const porVencer = vencimientos({ vehiculos: lista });
  return {
    titulo: 'Mis vehículos', atras: '#/inicio',
    html: html`
    <p class="subtitulo" style="margin-top:0">Cargalos ahora, con tiempo. En un siniestro, tu vehículo y tu seguro ya quedan anotados en el legajo.</p>
    <div class="seccion">
      ${lista.length ? lista.map((v) => {
    const vence = porVencer.find((x) => x.id === `seguro:${v.id}`);
    return html`<div class="tarjeta vehiculo" data-vehiculo="${v.id}">
          <div class="fila"><span class="ic-redondo azul">${icono('auto')}</span>
            <div class="crece"><h3>${v.marca} ${v.modelo} ${v.anio}</h3>
              <p class="chico"><span class="junto">${v.matricula}</span> · ${v.cobertura === 'ninguno' ? 'Sin seguro' : (v.aseguradora || 'Seguro sin cargar')}</p></div>
            <button class="btn fantasma chico" data-editar="${v.id}" aria-label="Editar ${v.marca} ${v.modelo}">${icono('lapiz')}</button></div>
          ${v.cobertura === 'ninguno' ? html`<div class="aviso cuidado" style="margin-top:10px">${icono('alerta')}<span>Figura sin seguro. El SOA es obligatorio para circular.</span></div>` : html`
          <div class="chips" style="margin-top:10px">
            ${v.poliza ? html`<button class="chip gris" data-copiar="${v.poliza}" data-que="Póliza" aria-label="Copiar el número de póliza ${v.poliza}">${icono('copiar', 'width="14" height="14"')} Póliza ${v.poliza}</button>` : html`<span class="chip ambar">Falta el n.º de póliza</span>`}
            ${vence ? html`<span class="chip ${vence.estado === 'vencido' ? 'rojo' : vence.estado === 'pronto' ? 'ambar' : 'verde'}">${vence.estado === 'vencido' ? 'Venció el' : 'Vence el'} ${fechaCorta(`${vence.vence}T12:00:00`)}</span>` : html`<span class="chip gris">Sin fecha de vencimiento</span>`}
          </div>
          <div style="margin-top:12px">${botonesSeguro(v, { cuantas: 3 })}</div>`}
          <div class="btn-fila" style="margin-top:10px">
            ${vence ? html`<button class="btn claro chico" data-calendario="${v.id}">${icono('calendario')} Recordarme el vencimiento</button>` : ''}
            <button class="btn claro chico" data-tarjeta-de="${v.id}">${icono('tarjeta')} Datos para el otro conductor</button>
          </div></div>`;
  }) : html`<div class="vacio">${icono('auto')}<p class="fuerte">Todavía no cargaste ningún vehículo</p><p class="chico">Marca, modelo, año, matrícula y seguro.</p></div>`}
    </div>
    <div class="seccion"><button class="btn ambar ancho" id="btn-nuevo">${icono('auto')} Agregar vehículo</button></div>`,
    montar(raiz) {
      const abrir = (v) => {
        const h = hoja(formulario(v ?? {}));
        const f = h.raiz.querySelector('#f-veh');
        f.aseguradora.addEventListener('change', () => { h.raiz.querySelector('#c-otra').hidden = f.aseguradora.value !== '__otra'; });
        f.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const d = leerFormulario(f);
          const sinSeguro = d.aseguradora === '__ninguna';
          const nuevo = {
            id: v?.id ?? nuevoId('veh'), marca: d.marca, modelo: d.modelo, anio: Number(d.anio), matricula: d.matricula.toUpperCase(),
            aseguradora: sinSeguro ? '' : d.aseguradora === '__otra' ? d.aseguradoraOtra : d.aseguradora,
            poliza: sinSeguro ? '' : d.poliza, vencimiento: sinSeguro ? '' : d.vencimiento, cobertura: sinSeguro ? 'ninguno' : d.cobertura,
            telSiniestros: sinSeguro ? '' : d.telSiniestros, telAuxilio: sinSeguro ? '' : d.telAuxilio,
          };
          await guardarVehiculos(v?.id ? lista.map((x) => (x.id === v.id ? nuevo : x)) : [...lista, nuevo]);
          h.cerrar();
          toast('Vehículo guardado');
          repintar();
        });
        h.raiz.querySelector('#btn-borrar')?.addEventListener('click', async () => {
          h.cerrar();
          if (await confirmar('¿Quitar este vehículo?', 'Los legajos que ya lo tienen anotado no cambian.', { si: 'Quitar', peligro: true })) {
            await guardarVehiculos(lista.filter((x) => x.id !== v.id));
            toast('Vehículo quitado');
            repintar();
          }
        });
      };
      montarAsistencia(raiz);
      raiz.querySelectorAll('[data-tarjeta-de]').forEach((b) => b.addEventListener('click', () => hojaTarjeta(lista.find((x) => x.id === b.dataset.tarjetaDe))));
      raiz.querySelectorAll('[data-calendario]').forEach((b) => b.addEventListener('click', () => {
        const v = lista.find((x) => x.id === b.dataset.calendario);
        alCalendario(`seguro-${v.matricula.replace(/\W+/g, '').toLowerCase()}`, [eventoDeDia({
          uid: `seguro-${v.id}`, titulo: `Vence el seguro de ${v.marca} ${v.modelo} (${v.matricula})`, dia: v.vencimiento,
          descripcion: `${v.aseguradora || 'Aseguradora'}${v.poliza ? ` · póliza ${v.poliza}` : ''}. Recordatorio de MV Tránsito.`, avisarDiasAntes: [15, 3],
        })]);
      }));
      raiz.querySelector('#btn-nuevo').addEventListener('click', () => abrir(null));
      raiz.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => abrir(lista.find((x) => x.id === b.dataset.editar))));
    },
  };
}

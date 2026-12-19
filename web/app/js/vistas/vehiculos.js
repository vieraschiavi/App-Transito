import { estado, guardarVehiculos } from '../estado.js';
import { html, icono, hoja, toast, leerFormulario, confirmar } from '../ui.js';
import { COBERTURAS } from '../../core/tipos.js';
import { ASEGURADORAS } from '../../core/directorio.js';
import { nuevoId } from '../../core/legajo.js';
import { fechaCorta } from '../../core/texto.js';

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
    <button class="btn ancho" type="submit">Guardar</button>
    ${v.id ? html`<button class="btn fantasma ancho" type="button" id="btn-borrar" style="color:var(--rojo)">${icono('basura')} Quitar este vehículo</button>` : ''}
  </form>`;
}

export async function vista({ repintar }) {
  const lista = estado.vehiculos;
  return {
    titulo: 'Mis vehículos', atras: '#/inicio',
    html: html`
    <p class="subtitulo" style="margin-top:0">Cargalos ahora, con tiempo. En un siniestro, tu vehículo y tu seguro ya quedan anotados en el legajo.</p>
    <div class="seccion lista">
      ${lista.length ? lista.map((v) => {
    const vence = v.vencimiento ? new Date(`${v.vencimiento}T12:00:00`) : null;
    const vencido = vence && vence < new Date();
    return html`<button class="item" data-editar="${v.id}">
          <span class="ic">${icono('auto')}</span>
          <span class="cuerpo"><b>${v.marca} ${v.modelo} ${v.anio}</b>
            <small>${v.matricula} · ${v.cobertura === 'ninguno' ? 'Sin seguro' : (v.aseguradora || 'Seguro sin cargar')}${v.poliza ? ` · ${v.poliza}` : ''}</small>
            ${vence ? html`<small style="color:${vencido ? 'var(--rojo)' : 'var(--tenue)'}">${vencido ? 'Seguro vencido el' : 'Seguro vigente hasta el'} ${fechaCorta(vence)}</small>` : ''}</span>
          <span class="flecha">${icono('lapiz')}</span></button>`;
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
      raiz.querySelector('#btn-nuevo').addEventListener('click', () => abrir(null));
      raiz.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => abrir(lista.find((x) => x.id === b.dataset.editar))));
    },
  };
}

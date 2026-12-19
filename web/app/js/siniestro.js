// Empezar un siniestro: lo que pasa al tocar "Tuve un siniestro" desde cualquier pantalla.
// Un solo lugar para que Inicio, el centro de emergencia y Vera hagan exactamente lo mismo.

import { estado, listarLegajos, nuevoLegajo, guardarLegajo } from './estado.js';
import { html, icono, hoja } from './ui.js';
import { cambiarEstado, cambiarVehiculo } from '../core/legajo.js';
import { fechaLarga } from '../core/texto.js';

/** Un legajo "en el lugar" más viejo que esto ya no es el siniestro de ahora: se pregunta. */
export const HORAS_SIGUE_EN_EL_LUGAR = 12;

/** Hoja con opciones; resuelve con el valor elegido o null si se cerró sin elegir. */
function elegir(titulo, detalle, opciones) {
  return new Promise((resolver) => {
    let elegido = false;
    const h = hoja(html`<h2>${titulo}</h2>${detalle ? html`<p class="chico" style="margin-bottom:12px">${detalle}</p>` : ''}
      <div class="lista">${opciones.map((o, i) => html`<button class="item" data-opcion="${i}"><span class="ic" style="${o.gris ? 'background:#edf1f6;color:var(--gris)' : ''}">${icono(o.icono ?? 'auto')}</span>
        <span class="cuerpo"><b>${o.titulo}</b>${o.detalle ? html`<small>${o.detalle}</small>` : ''}</span></button>`)}</div>`,
    { alCerrar: () => { if (!elegido) resolver(null); } });
    h.raiz.querySelectorAll('[data-opcion]').forEach((b) => b.addEventListener('click', () => {
      elegido = true;
      h.cerrar();
      resolver(opciones[+b.dataset.opcion].valor);
    }));
  });
}

/** Pregunta en qué vehículo iba la persona. Resuelve con el vehículo, con null ("en ninguno") o con undefined si canceló. */
export async function elegirVehiculo({ titulo = '¿En qué vehículo ibas?', conNinguno = true } = {}) {
  const opciones = estado.vehiculos.map((v) => ({ valor: v, titulo: `${v.marca} ${v.modelo}`.trim() || 'Vehículo', detalle: v.matricula, icono: 'auto' }));
  if (conNinguno) opciones.push({ valor: 'ninguno', titulo: 'En ninguno de estos', detalle: 'Iba a pie, en bici, de pasajero o en otro vehículo', icono: 'persona', gris: true });
  const r = await elegir(titulo, '', opciones);
  if (r === null) return undefined;
  return r === 'ninguno' ? null : r;
}

let empezando = false;

/**
 * Abre la guía del siniestro: retoma el legajo que quedó "en el lugar" si es de recién, y si es
 * viejo pregunta, porque mezclar las fotos de un choque de hace meses con uno nuevo arruina los dos.
 */
export async function empezarSiniestro(ir) {
  if (empezando) return;
  empezando = true;
  try {
    const enCalle = (await listarLegajos()).filter((l) => l.estado === 'en_calle' && !l.importado)
      .sort((a, b) => (a.creado < b.creado ? 1 : -1))[0];
    if (enCalle) {
      const horas = (Date.now() - new Date(enCalle.creado).getTime()) / 3600000;
      let seguir = horas < HORAS_SIGUE_EN_EL_LUGAR;
      if (!seguir) {
        const r = await elegir('Tenés un legajo sin terminar', `El ${enCalle.numero}, del ${fechaLarga(enCalle.hecho.fecha)}. ¿Es el mismo siniestro?`, [
          { valor: 'seguir', titulo: 'Sí, sigo con ese', detalle: 'Retomo la guía donde la dejé', icono: 'carpeta' },
          { valor: 'nuevo', titulo: 'No, es un siniestro nuevo', detalle: 'El anterior queda guardado en Legajos', icono: 'alerta' },
        ]);
        if (r === null) return;
        seguir = r === 'seguir';
        // El viejo deja de estar "en el lugar": queda abierto, con todo lo que tenía.
        if (!seguir) await guardarLegajo(cambiarEstado(enCalle, 'abierto', 'sistema'));
      }
      if (seguir) { ir(`#/siniestro/${enCalle.id}`); return; }
    }
    let vehiculo = estado.vehiculos[0] ?? null;
    if (estado.vehiculos.length > 1) {
      vehiculo = await elegirVehiculo();
      if (vehiculo === undefined) return;
    }
    const l = await nuevoLegajo('choque', vehiculo);
    ir(`#/siniestro/${l.id}`);
  } finally {
    empezando = false;
  }
}

/**
 * Cambia el vehículo propio de un legajo ya creado (o lo quita). `aplicar(fn)` guarda el cambio.
 * Resuelve con el legajo nuevo, o con null si no se cambió nada.
 */
export async function cambiarVehiculoDelLegajo({ aplicar }, actor) {
  if (!estado.vehiculos.length) {
    const r = await elegir('Este legajo no tiene un vehículo tuyo', 'Cargá tu vehículo y su seguro, y después elegilo acá.', [
      { valor: 'cargar', titulo: 'Cargar mi vehículo', detalle: 'Marca, matrícula, aseguradora y póliza', icono: 'auto' },
      { valor: 'ninguno', titulo: 'Iba sin vehículo propio', detalle: 'A pie, en bici o de pasajero', icono: 'persona', gris: true },
    ]);
    if (r === 'cargar') { location.hash = '#/vehiculos'; return null; }
    if (r !== 'ninguno') return null;
    return aplicar((l) => cambiarVehiculo(l, null, actor));
  }
  const v = await elegirVehiculo({ titulo: '¿En qué vehículo ibas en este siniestro?' });
  if (v === undefined) return null;
  return aplicar((l) => cambiarVehiculo(l, v, actor));
}

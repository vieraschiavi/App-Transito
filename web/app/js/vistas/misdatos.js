// Mis datos: lo que conviene dejar cargado antes de necesitarlo. Todo queda en este dispositivo.

import { estado, guardarPerfil } from '../estado.js';
import { html, icono, toast, leerFormulario } from '../ui.js';
import { alCalendario } from '../asistir.js';
import { vencimientos, preparacion } from '../../core/asistencia.js';
import { eventoDeDia } from '../../core/calendario.js';
import { numeroWhatsApp } from '../../core/enlaces.js';
import { fechaCorta } from '../../core/texto.js';

export async function vista({ repintar }) {
  const u = estado.usuario;
  const demo = Boolean(u.demo);
  const prep = preparacion({ usuario: u, vehiculos: estado.vehiculos });
  const libreta = vencimientos({ usuario: u }).find((v) => v.id === 'libreta');
  return {
    titulo: 'Mis datos', atras: '#/mas',
    html: html`
    <p class="subtitulo" style="margin-top:0">Cargalos ahora, con tiempo. En un siniestro ya están listos para usar.</p>
    ${prep.completa ? '' : html`<div class="aviso info" style="margin-top:12px">${icono('lista')}<span>Llevás ${prep.hechos} de ${prep.pasos.length} cosas listas. Falta: ${prep.pasos.filter((p) => !p.hecho).map((p) => p.titulo.toLowerCase()).join(', ')}.</span></div>`}
    <form class="pila seccion" id="f-datos">
      <div class="tarjeta pila"><h3>Vos</h3>
        <label class="campo"><span>Nombre y apellido</span><input name="nombre" value="${u.nombre ?? ''}" required minlength="3" autocomplete="name"></label>
        <label class="campo"><span>Celular</span><input name="telefono" type="tel" inputmode="tel" value="${u.telefono ?? ''}" placeholder="099 123 456" autocomplete="tel">
          <span class="ayuda">Va en la tarjeta de datos que le mostrás al otro conductor.</span></label>
        <label class="campo"><span>Mail de la cuenta</span><input value="${u.email ?? ''}" disabled></label>
      </div>
      <div class="tarjeta pila"><h3>Contacto de confianza</h3>
        <p class="chico">A quién avisarle dónde estás si tenés un siniestro.</p>
        <label class="campo"><span>Nombre</span><input name="contactoNombre" value="${u.contacto?.nombre ?? ''}" placeholder="Familiar o amigo" autocomplete="off"></label>
        <label class="campo"><span>WhatsApp</span><input name="contactoWhatsapp" type="tel" inputmode="tel" value="${u.contacto?.whatsapp ?? ''}" placeholder="098 123 456" autocomplete="off"></label>
      </div>
      <div class="tarjeta pila"><h3>Libreta de conducir</h3>
        <label class="campo"><span>Vence</span><input name="libretaVence" type="date" value="${u.libretaVence ?? ''}">
          <span class="ayuda">Te avisamos en el inicio 30 días antes.</span></label>
        ${libreta ? html`<div class="fila envuelve"><span class="chip ${libreta.estado === 'vencido' ? 'rojo' : libreta.estado === 'pronto' ? 'ambar' : 'verde'}">${libreta.estado === 'vencido' ? 'Vencida' : 'Vigente'} · ${fechaCorta(`${libreta.vence}T12:00:00`)}</span>
          <button class="btn claro chico" type="button" id="btn-cal-libreta">${icono('calendario')} Al calendario</button></div>` : ''}
      </div>
      <div class="tarjeta pila"><h3>Tu emergencia médica</h3>
        <p class="chico">Si tenés un servicio de emergencia móvil, dejá su teléfono a mano.</p>
        <div class="dos"><label class="campo"><span>Servicio</span><input name="emergenciaNombre" value="${u.emergencia?.nombre ?? ''}" placeholder="Nombre" autocomplete="off"></label>
          <label class="campo"><span>Teléfono</span><input name="emergenciaTelefono" type="tel" inputmode="tel" value="${u.emergencia?.telefono ?? ''}" autocomplete="off"></label></div>
      </div>
      <button class="btn ancho" type="submit">${icono('ok')} Guardar</button>
      <p class="mini centrado">${demo ? 'En la demo los cambios se borran al salir.' : 'Estos datos quedan solo en este dispositivo.'}</p>
    </form>`,
    montar(raiz) {
      raiz.querySelector('#f-datos').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const d = leerFormulario(ev.currentTarget);
        if (d.contactoWhatsapp && numeroWhatsApp(d.contactoWhatsapp).length < 10) { toast('Revisá el WhatsApp del contacto: tiene que ser un celular, por ejemplo 098 123 456.', 4000); return; }
        await guardarPerfil({
          nombre: d.nombre, telefono: d.telefono,
          contacto: { nombre: d.contactoNombre, whatsapp: d.contactoWhatsapp },
          libretaVence: d.libretaVence,
          emergencia: { nombre: d.emergenciaNombre, telefono: d.emergenciaTelefono },
        });
        toast('Datos guardados');
        repintar();
      });
      raiz.querySelector('#btn-cal-libreta')?.addEventListener('click', () => alCalendario('libreta-de-conducir', [eventoDeDia({
        uid: 'libreta', titulo: 'Vence tu libreta de conducir', dia: libreta.vence,
        descripcion: 'Recordatorio de MV Tránsito. La renovación se hace en la intendencia.', avisarDiasAntes: [30, 7],
      })]));
    },
  };
}

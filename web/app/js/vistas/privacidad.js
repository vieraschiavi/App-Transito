import { estado } from '../estado.js';
import { html, icono } from '../ui.js';
import { creditosDeFotos } from '../../core/fotos_demo.js';

export async function vista() {
  return {
    titulo: 'Privacidad y avisos', atras: estado.usuario ? '#/mas' : '#/bienvenida', nav: false,
    html: html`
    <div class="aviso info">${icono('escudo')}<span>Resumen: <b>tus datos quedan en tu dispositivo</b> y solo salen cuando vos los enviás.</span></div>

    <div class="seccion"><h2>Qué guarda la app</h2><div class="tarjeta"><ul class="chico" style="margin:0;padding-left:20px">
      <li>Tu nombre y tu Gmail, para identificar tus legajos.</li>
      <li>Tu celular, tu contacto de confianza, el vencimiento de tu libreta y el teléfono de tu emergencia médica, si los cargás en Mis datos.</li>
      <li>Tus vehículos y sus seguros.</li>
      <li>Cada legajo: fecha, lugar y ubicación, relato, fotos, datos del otro conductor y de testigos, y la bitácora.</li>
    </ul></div></div>

    <div class="seccion"><h2>Dónde se guarda</h2><div class="tarjeta"><p class="chico">En el almacenamiento de este dispositivo, separado por cuenta: quien entre con otro mail en este mismo equipo no ve tus legajos, y la demo usa un espacio aparte. Esta versión no sube tus legajos a ningún servidor. Si desinstalás la app o borrás los datos del navegador, se pierden: exportá lo que quieras conservar.</p></div></div>

    <div class="seccion"><h2>Cuándo salen de tu dispositivo</h2><div class="tarjeta"><ul class="chico" style="margin:0;padding-left:20px">
      <li>Cuando enviás un legajo al abogado o al escribano por WhatsApp o mail: viaja por esos servicios, con sus propias condiciones.</li>
      <li>Cuando exportás un legajo: el archivo queda donde vos lo guardes.</li>
      <li>Cuando avisás a tu contacto de confianza o compartís tu ubicación: el mensaje con el enlace al mapa viaja por WhatsApp o por la app que elijas. La ubicación se lee solo en ese momento y no se guarda fuera del legajo.</li>
      <li>Cuando mostrás o enviás tu tarjeta de datos al otro conductor: lleva tu nombre, tu celular, el vehículo y el seguro. No lleva tu cédula ni tu mail.</li>
      <li>Cuando abrís “Cerca tuyo”: se abre el mapa de tu teléfono con una búsqueda; la app no le pasa ningún dato tuyo.</li>
      <li>Si se activa la IA en línea: viajan al servidor tu pregunta, el tipo de caso y lo que Vera ya te había contestado de su base. No viajan tus mensajes anteriores ni las fotos, y una pregunta en la que la app detecta una matrícula, un teléfono, una cédula o un mail no se envía: se contesta con la base del teléfono.</li>
    </ul></div></div>

    <div class="seccion"><h2>Datos de otras personas</h2><div class="tarjeta"><p class="chico">En un legajo cargás datos del otro conductor, de testigos y a veces de lesiones. Son datos personales —y los de salud, sensibles— protegidos por la Ley 18.331. Usalos solo para el reclamo y compartilos solo con tu aseguradora y tus profesionales.</p></div></div>

    <div class="seccion"><h2>Tus derechos</h2><div class="tarjeta"><p class="chico">Podés ver, corregir y borrar todo desde la app (Más → Borrar todos mis datos). Lo que ya le enviaste a un profesional lo gestionás directamente con él.</p></div></div>

    <div class="seccion"><h2>Alcance del servicio</h2><div class="tarjeta"><ul class="chico" style="margin:0;padding-left:20px">
      <li>Vera es un programa. Da orientación general sobre normativa uruguaya, con la fuente de cada dato.</li>
      <li>No es asesoramiento legal ni crea una relación abogado-cliente. Las decisiones de tu caso las tomás con el profesional.</li>
      <li>Los plazos que calcula son los generales de la ley: tu caso puede tener particularidades.</li>
      <li>El sello de integridad prueba que un archivo no cambió desde que se cargó; no da fecha cierta frente a terceros.</li>
      <li>En una emergencia, primero el 911.</li>
    </ul></div></div>

    ${creditosDeFotos().length ? html`<div class="seccion"><h2>Fotos de la demo</h2><div class="tarjeta"><p class="chico">Las fotos de los casos de demostración son fotografías de archivo de siniestros reales, publicadas con licencia libre en Wikimedia Commons. No son de clientes ni corresponden a los casos de ejemplo. Se redujo su tamaño y, donde hacía falta, se difuminaron matrículas y rostros.</p>
      <ul class="mini" style="margin:10px 0 0;padding-left:18px">${creditosDeFotos().map((c) => html`<li><a href="${c.fuente}" target="_blank" rel="noopener">${c.titulo}</a> · ${c.autor} · ${c.licencia}</li>`)}</ul></div></div>` : ''}`,
  };
}

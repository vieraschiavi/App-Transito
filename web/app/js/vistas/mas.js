import { estado, guardarConfigLocal, salir, borrarMisDatos, guardarVoz } from '../estado.js';
import { html, icono, hoja, toast, leerFormulario, confirmar, iniciales } from '../ui.js';
import { entregarArchivo } from '../plataforma.js';
import { callar } from '../voz.js';
import { VERSION, erroresDeContacto } from '../../core/config.js';

function hojaConfig(repintar) {
  const c = estado.config;
  const bloque = (clave, titulo) => html`<div class="tarjeta pila"><h3>${titulo}</h3>
    <label class="campo"><span>Nombre</span><input name="${clave}.nombre" value="${c[clave].nombre}" required autocomplete="off"></label>
    <label class="campo"><span>WhatsApp</span><input name="${clave}.whatsapp" type="tel" inputmode="tel" value="${c[clave].whatsapp}" placeholder="099 123 456" autocomplete="off"></label>
    <label class="campo"><span>Mail</span><input name="${clave}.mail" type="email" inputmode="email" value="${c[clave].mail}" autocomplete="off"></label>
    <div class="dos"><label class="campo"><span>Matrícula</span><input name="${clave}.matricula" value="${c[clave].matricula}" autocomplete="off"></label>
      <label class="campo"><span>Horario</span><input name="${clave}.horario" value="${c[clave].horario}" placeholder="L a V 9–18" autocomplete="off"></label></div></div>`;
  const h = hoja(html`<h2>Configuración</h2>
    <form class="pila" id="f-config">
      ${bloque('abogado', 'Abogado')}
      ${bloque('escribano', 'Escribano')}
      <div class="tarjeta pila"><h3>Inicio de sesión con Google</h3>
        <label class="campo"><span>ID de cliente de OAuth (web)</span><input name="googleClientId" value="${c.googleClientId}" placeholder="xxxxxxxx.apps.googleusercontent.com" autocomplete="off">
          <span class="ayuda">Se crea en Google Cloud → Credenciales. Sin este dato, el ingreso pide el Gmail sin verificarlo.</span></label></div>
      <div class="tarjeta pila"><h3>Vera con IA en línea</h3>
        <label class="fila"><input type="checkbox" name="iaActiva" style="width:22px;height:22px" ${c.iaActiva ? html`checked` : ''}><span class="crece">Consultar a la IA cuando la base no tiene la respuesta</span></label>
        <label class="campo"><span>Dirección del servicio</span><input name="iaEndpoint" value="${c.iaEndpoint}" placeholder="https://tu-sitio.uy/api/chat" autocomplete="off" inputmode="url">
          <span class="ayuda">En la web alcanza con <span class="mono">/api/chat</span>. En la app de Android hace falta la dirección completa, con https.</span></label>
        <p class="mini">Requiere el servidor publicado con su clave. Sin esto, Vera responde igual con la base verificada y deriva lo que no sabe.</p></div>
      <button class="btn ancho" type="submit">Guardar en este dispositivo</button>
      <button class="btn claro ancho" type="button" id="btn-json">${icono('documento')} Descargar config.json para publicar</button>
      <p class="mini">Lo que guardás acá vale para este dispositivo. Para que les llegue a todos los usuarios, reemplazá <span class="mono">web/app/config.json</span> por el archivo descargado y volvé a publicar.</p>
    </form>`);
  const leer = () => {
    const d = leerFormulario(h.raiz.querySelector('#f-config'));
    const p = (clave) => ({ nombre: d[`${clave}.nombre`], titulo: c[clave].titulo, whatsapp: d[`${clave}.whatsapp`], mail: d[`${clave}.mail`], matricula: d[`${clave}.matricula`], horario: d[`${clave}.horario`] });
    return { abogado: p('abogado'), escribano: p('escribano'), googleClientId: d.googleClientId, iaActiva: d.iaActiva === 'on', iaEndpoint: d.iaEndpoint || '/api/chat' };
  };
  // Un WhatsApp o un mail mal escritos dejarían los botones de envío apagados sin que se sepa por qué.
  const revisar = (datos) => {
    for (const [clave, quien] of [['abogado', 'el abogado'], ['escribano', 'el escribano']]) {
      const errores = erroresDeContacto(datos[clave]);
      if (errores.length) { toast(`Revisá los datos de ${quien}: ${errores[0]}`, 5000); h.raiz.querySelector(`[name="${clave}.whatsapp"]`)?.focus(); return false; }
    }
    if (!/^(\/|https:\/\/)/.test(datos.iaEndpoint)) { toast('La dirección de la IA tiene que empezar con https:// (o ser /api/chat).', 5000); return false; }
    return true;
  };
  h.raiz.querySelector('#f-config').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const datos = leer();
    if (!revisar(datos)) return;
    await guardarConfigLocal(datos);
    h.cerrar();
    toast('Configuración guardada');
    repintar();
  });
  h.raiz.querySelector('#btn-json').addEventListener('click', async () => {
    const datos = leer();
    if (!revisar(datos)) return;
    await entregarArchivo('config.json', new Blob([`${JSON.stringify(datos, null, 2)}\n`], { type: 'application/json' }), 'Configuración de MV Tránsito');
  });
}

export async function vista({ ir, repintar }) {
  const u = estado.usuario;
  const fila = (href, ic, titulo, detalle, color = '') => html`<a class="item" href="${href}"><span class="ic" style="${color}">${icono(ic)}</span>
    <span class="cuerpo"><b>${titulo}</b><small>${detalle}</small></span><span class="flecha">${icono('flecha')}</span></a>`;
  return {
    titulo: 'Más',
    html: html`
    <div class="tarjeta"><div class="fila"><span class="avatar">${iniciales(u.nombre)}</span><div class="crece"><h3>${u.nombre}</h3><p class="chico">${u.email}</p>
      <p class="mini">${u.demo ? 'Cuenta de demostración' : u.verificado ? 'Cuenta de Google verificada' : 'Cuenta local, sin verificar con Google'}</p></div></div></div>

    <div class="seccion"><h2>Lo mío</h2><div class="lista">
      ${fila('#/mis-datos', 'persona', 'Mis datos', 'Celular, contacto de confianza y libreta', 'background:var(--azul-suave);color:var(--azul)')}
      ${fila('#/vehiculos', 'auto', 'Mis vehículos y seguros', estado.vehiculos.length ? `${estado.vehiculos.length} cargado${estado.vehiculos.length > 1 ? 's' : ''}` : 'Marca, matrícula y seguro')}
      ${fila('#/sos', 'cruz', 'Centro de emergencia', '911, tu seguro, grúa y mapa cercano', 'background:var(--rojo-suave);color:var(--rojo)')}
    </div></div>

    <div class="seccion"><h2>Profesionales</h2><div class="lista">
      ${fila('#/profesionales', 'balanza', 'Abogado y escribano', `${estado.config.abogado.nombre} · ${estado.config.escribano.nombre}`, 'background:var(--violeta-suave);color:var(--violeta)')}
      ${fila('#/experto', 'candado', 'Panel del profesional', 'Seguimiento de todos los legajos', 'background:#edf1f6;color:var(--gris)')}
    </div></div>

    <div class="seccion"><h2>Aprender</h2><div class="lista">
      ${fila('#/aprender', 'brujula', 'Casos 360° y guías', 'Cómo se atiende cada tipo de siniestro', 'background:var(--verde-suave);color:var(--verde)')}
    </div></div>

    <div class="seccion"><h2>Preferencias</h2><div class="lista">
      <button class="item" id="btn-voz"><span class="ic" style="background:var(--amber-suave);color:#8a5800">${icono(estado.voz ? 'sonido' : 'mudo')}</span>
        <span class="cuerpo"><b>Voz de Vera</b><small>${estado.voz ? 'Activada: habla sola en cada paso' : 'Apagada: solo cuando tocás “Escuchar”'}</small></span></button>
      <button class="item" id="btn-config"><span class="ic" style="background:#edf1f6;color:var(--gris)">${icono('ajustes')}</span>
        <span class="cuerpo"><b>Configuración</b><small>Contactos de los profesionales, Google, IA</small></span><span class="flecha">${icono('flecha')}</span></button>
      ${fila('#/privacidad', 'escudo', 'Privacidad y avisos legales', 'Qué se guarda y dónde', 'background:#edf1f6;color:var(--gris)')}
    </div></div>

    <div class="seccion"><h2>Mi cuenta</h2><div class="lista">
      <button class="item" id="btn-salir"><span class="ic" style="background:#edf1f6;color:var(--gris)">${icono('salir')}</span>
        <span class="cuerpo"><b>${u.demo ? 'Salir de la demo' : 'Cerrar sesión'}</b><small>${u.demo ? 'Borra los datos sintéticos de este dispositivo' : 'Tus legajos quedan guardados en este dispositivo'}</small></span></button>
      ${u.demo ? '' : html`<button class="item" id="btn-borrar"><span class="ic" style="background:var(--rojo-suave);color:var(--rojo)">${icono('basura')}</span>
        <span class="cuerpo"><b>Borrar todos mis datos</b><small>Legajos, fotos, vehículos y cuenta</small></span></button>`}
    </div></div>
    <p class="mini centrado" style="margin-top:18px">MV Tránsito ${VERSION} · Orientación general, no asesoramiento legal.</p>`,
    montar(raiz) {
      raiz.querySelector('#btn-voz').addEventListener('click', async () => { await guardarVoz(!estado.voz); if (!estado.voz) callar(); repintar(); });
      raiz.querySelector('#btn-config').addEventListener('click', () => {
        if (estado.config.pinExperto && !estado.experto) { toast('La configuración se edita con el panel del profesional abierto.'); ir('#/experto'); return; }
        hojaConfig(repintar);
      });
      raiz.querySelector('#btn-salir').addEventListener('click', async () => {
        if (u.demo || await confirmar('¿Cerrar sesión?', 'Tus legajos, tus vehículos y tus datos quedan guardados en este dispositivo y vuelven a aparecer cuando entres con el mismo mail. Quien entre con otro mail no los ve.', { si: 'Cerrar sesión' })) { await salir(); ir('#/bienvenida'); }
      });
      raiz.querySelector('#btn-borrar')?.addEventListener('click', async () => {
        if (await confirmar('¿Borrar todos tus datos?', 'Se borran de este dispositivo todos los legajos, las fotos, los vehículos y tu cuenta. No se puede deshacer.', { si: 'Borrar todo', peligro: true })) {
          await borrarMisDatos(); toast('Datos borrados'); ir('#/bienvenida');
        }
      });
    },
  };
}

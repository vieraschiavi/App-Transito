import { estado, entrar, entrarDemo } from '../estado.js';
import { html, icono, LOGO, hoja, toast, leerFormulario } from '../ui.js';
import { esNativa } from '../plataforma.js';
import { decir } from '../voz.js';
import { trasEntrar } from '../main.js';
import { FRASES } from '../../core/kb.js';

const G = html`<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.600 0-12-5.400-12-12s5.400-12 12-12c3.100 0 5.800 1.200 8 3l5.700-5.700C34 6.100 29.300 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.300-.1-2.400-.4-3.500z"/><path fill="#FF3D00" d="m6.300 14.700 6.600 4.800C14.700 15.100 19 12 24 12c3.100 0 5.800 1.200 8 3l5.700-5.700C34 6.100 29.300 4 24 4 16.300 4 9.700 8.300 6.300 14.700z"/><path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200C29.200 35.100 26.700 36 24 36c-5.200 0-9.600-3.300-11.300-8l-6.500 5C9.500 39.600 16.200 44 24 44z"/><path fill="#1976D2" d="M43.600 20.500H42V20H24v8h11.300c-.8 2.200-2.200 4.200-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.1-2.400-.4-3.500z"/></svg>`;

function decodificarJWT(token) {
  const medio = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(medio), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function cargarGoogle() {
  return new Promise((ok, mal) => {
    if (globalThis.google?.accounts?.id) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = ok;
    s.onerror = () => mal(new Error('No se pudo cargar el inicio de sesión de Google.'));
    document.head.appendChild(s);
  });
}

const ESPERA_GOOGLE_MS = 6000;

function formularioLocal(listo, motivo) {
  const h = hoja(html`<h2>Tu cuenta</h2>
    <div class="aviso info" style="margin-bottom:14px">${icono('info')}<span>${motivo} Tu cuenta se crea con tu mail <b>solo en este dispositivo</b> y sin verificación: sirve para guardar tus legajos acá.</span></div>
    <form class="pila" id="f-cuenta" novalidate>
      <label class="campo"><span>Nombre y apellido</span><input name="nombre" autocomplete="name" required minlength="3"></label>
      <label class="campo"><span>Mail</span><input name="email" type="email" inputmode="email" autocomplete="email" required placeholder="tunombre@gmail.com"></label>
      <label class="campo"><span>Celular (opcional)</span><input name="telefono" type="tel" inputmode="tel" autocomplete="tel" placeholder="099 123 456"></label>
      <button class="btn ancho" type="submit">Crear mi cuenta</button>
    </form>`);
  h.raiz.querySelector('#f-cuenta').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const d = leerFormulario(ev.currentTarget);
    if (d.nombre.trim().length < 3) { toast('Escribí tu nombre y apellido.'); return; }
    if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(d.email.trim())) { toast('Revisá el mail: tiene que ser una dirección completa, como tunombre@gmail.com.'); return; }
    h.cerrar();
    listo({ nombre: d.nombre.trim(), email: d.email.trim().toLowerCase(), telefono: d.telefono, verificado: false, proveedor: 'local' });
  });
}

export async function vista({ ir }) {
  const conGoogle = Boolean(estado.config.googleClientId) && !esNativa();
  return {
    titulo: 'Bienvenida', nav: false,
    html: html`
    <div class="bienvenida">
      <div class="pila" style="gap:18px">
        <div class="heroe">
          ${LOGO}
          <h1>Si chocás, <em>no estás solo.</em></h1>
          <p>Vera te guía por voz en el momento, arma tu legajo con fotos y plazos, y te conecta con el abogado y el escribano.</p>
        </div>
        <div class="ventajas">
          <div><span class="ic">${icono('mic')}</span><p><b>Paso a paso, hablado.</b><br><span class="chico">Qué hacer y qué no, en el orden correcto.</span></p></div>
          <div><span class="ic">${icono('sello')}</span><p><b>Legajo sellado.</b><br><span class="chico">Fotos, datos y testigos con fecha, ubicación y huella de integridad.</span></p></div>
          <div><span class="ic">${icono('balanza')}</span><p><b>Abogado y escribano.</b><br><span class="chico">Llegás con el caso ordenado, no con un audio de WhatsApp.</span></p></div>
        </div>
      </div>
      <div class="pila">
        ${conGoogle ? html`<div id="g-boton" style="display:flex;justify-content:center;min-height:44px"></div>
          <button class="btn google ancho" id="btn-google" hidden>${G} Continuar con mi mail</button>`
    : html`<button class="btn google ancho" id="btn-google">${G} Continuar con Google</button>`}
        <button class="btn ambar ancho" id="btn-demo">${icono('play')} Probar la demo 360°</button>
        <p class="mini centrado">Al continuar aceptás el <a href="#/privacidad">aviso de privacidad</a>. MV Tránsito da orientación general y no reemplaza el asesoramiento de un profesional.</p>
      </div>
    </div>`,
    montar(raiz) {
      const listo = async (usuario) => {
        await entrar(usuario);
        ir(trasEntrar());
        setTimeout(() => decir('frase_saludo', FRASES.saludo.voz), 350);
      };

      raiz.querySelector('#btn-demo').addEventListener('click', async (ev) => {
        const boton = ev.currentTarget;
        const original = boton.innerHTML;
        boton.disabled = true;
        boton.textContent = 'Preparando la demo…';
        try {
          await entrarDemo();
        } catch (error) {
          console.error(error);
          boton.disabled = false;
          boton.innerHTML = original;
          toast('No se pudo preparar la demo en este dispositivo. Probá de nuevo.');
          return;
        }
        ir('#/inicio');
        setTimeout(() => decir('frase_saludo', FRASES.saludo.voz), 350);
      });

      const botonMail = raiz.querySelector('#btn-google');
      const sinGoogle = `Esta instalación todavía no tiene conectado el inicio de sesión de Google${esNativa() ? ' para la app de Android' : ''}.`;
      botonMail.addEventListener('click', () => formularioLocal(listo, conGoogle ? 'No se pudo cargar el inicio de sesión de Google.' : sinGoogle));

      if (conGoogle) {
        // Sin red o con un bloqueador, el botón de Google no llega: a los segundos aparece el camino con mail.
        const mostrarMail = () => { botonMail.hidden = false; };
        const tope = setTimeout(mostrarMail, ESPERA_GOOGLE_MS);
        cargarGoogle().then(() => {
          clearTimeout(tope);
          globalThis.google.accounts.id.initialize({
            client_id: estado.config.googleClientId,
            callback: (resp) => {
              try {
                const p = decodificarJWT(resp.credential);
                listo({ nombre: p.name || p.email, email: p.email, foto: p.picture ?? '', verificado: Boolean(p.email_verified), proveedor: 'google' });
              } catch { toast('No se pudo leer la respuesta de Google.'); }
            },
          });
          globalThis.google.accounts.id.renderButton(raiz.querySelector('#g-boton'), { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: 'es-419', width: 320 });
        }).catch(() => { clearTimeout(tope); mostrarMail(); });
        return () => clearTimeout(tope);
      }
      return null;
    },
  };
}

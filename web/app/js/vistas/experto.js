// Panel del profesional: todos los legajos del dispositivo (propios e importados), con su estado,
// sus plazos y sus pendientes. Se entra con un PIN que se define en este dispositivo.

import { estado, listarLegajos, guardarLegajo, guardarConfigLocal, leerLegajo } from '../estado.js';
import { archivos } from '../db.js';
import { html, icono, hoja, toast, leerFormulario } from '../ui.js';
import { tarjetaLegajo } from './legajos.js';
import { ESTADOS } from '../../core/tipos.js';
import { importar, anotar, conIdNuevo, nuevoId } from '../../core/legajo.js';
import { plazoMasProximo } from '../../core/plazos.js';
import { sha256 } from '../../core/hash.js';

async function huellaPin(pin) { return sha256(`mv-transito:pin:${pin}`); }

function pedirPin({ crear }) {
  return new Promise((ok) => {
    let resuelto = false;
    const h = hoja(html`<h2>${crear ? 'Creá el PIN del panel' : 'PIN del panel'}</h2>
      <p class="chico">${crear ? 'El panel del profesional permite ver todos los legajos de este dispositivo, cambiar su estado y dejar notas. Definí un PIN de 4 a 8 dígitos.' : 'Ingresá el PIN para abrir el panel del profesional.'}</p>
      <form class="pila" id="f-pin" style="margin-top:12px"><label class="campo"><span>PIN</span><input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" required autocomplete="off"></label>
      <button class="btn ancho" type="submit">${crear ? 'Guardar y entrar' : 'Entrar'}</button></form>`, { alCerrar: () => { if (!resuelto) ok(null); } });
    h.raiz.querySelector('#f-pin').addEventListener('submit', (ev) => { ev.preventDefault(); resuelto = true; const { pin } = leerFormulario(ev.currentTarget); h.cerrar(); ok(pin); });
  });
}

const dataURLaBlob = async (dataUrl) => (await fetch(dataUrl)).blob();

export async function vista({ ir, repintar }) {
  if (!estado.experto) {
    // En la demo el panel se abre sin PIN: es parte del recorrido.
    if (estado.usuario?.demo && !estado.config.pinExperto) estado.experto = true;
    else {
      return {
        titulo: 'Panel del profesional', atras: '#/mas',
        html: html`<div class="vacio">${icono('candado')}<p class="fuerte">Panel protegido</p><p class="chico">Acá el abogado y el escribano siguen todos los casos.</p>
          <p style="margin-top:14px"><button class="btn" id="btn-pin">${icono('candado')} ${estado.config.pinExperto ? 'Ingresar el PIN' : 'Crear el PIN'}</button></p></div>`,
        montar(raiz) {
          raiz.querySelector('#btn-pin').addEventListener('click', async () => {
            const crear = !estado.config.pinExperto;
            const pin = await pedirPin({ crear });
            if (!pin) return;
            const h = await huellaPin(pin);
            if (crear) { await guardarConfigLocal({ pinExperto: h }); estado.experto = true; toast('PIN creado'); repintar(); return; }
            if (h === estado.config.pinExperto) { estado.experto = true; repintar(); } else toast('PIN incorrecto');
          });
        },
      };
    }
  }

  const legajos = await listarLegajos();
  let filtro = 'todos';
  const conAlerta = legajos.filter((l) => l.estado !== 'cerrado' && plazoMasProximo(l)?.estado === 'pronto');
  const sinTomar = legajos.filter((l) => l.estado === 'abierto' && l.derivaciones.length);
  const activos = legajos.filter((l) => !['cerrado', 'en_calle'].includes(l.estado));

  return {
    titulo: 'Panel del profesional', atras: '#/mas',
    html: html`
    <div class="tres">
      <div class="tarjeta centrado" style="padding:12px 6px"><p class="titulo">${activos.length}</p><p class="mini">Casos activos</p></div>
      <div class="tarjeta centrado" style="padding:12px 6px;margin-top:0"><p class="titulo" style="color:${sinTomar.length ? 'var(--amber2)' : 'inherit'}">${sinTomar.length}</p><p class="mini">Enviados sin tomar</p></div>
      <div class="tarjeta centrado" style="padding:12px 6px;margin-top:0"><p class="titulo" style="color:${conAlerta.length ? 'var(--rojo)' : 'inherit'}">${conAlerta.length}</p><p class="mini">Plazos cerca</p></div>
    </div>
    <div class="btn-fila" style="margin-top:12px"><button class="btn claro" id="btn-importar">${icono('subir')} Importar legajo</button>
      <button class="btn claro" id="btn-salir-panel">${icono('candado')} Cerrar panel</button></div>
    <div class="chips rueda" style="margin-top:14px" id="filtros">
      <button class="chip elegido" data-f="todos">Todos · ${legajos.length}</button>
      <button class="chip" data-f="alerta">Plazos cerca · ${conAlerta.length}</button>
      ${ESTADOS.map((e) => html`<button class="chip" data-f="${e.id}">${e.nombre} · ${legajos.filter((l) => l.estado === e.id).length}</button>`)}
    </div>
    <div class="seccion" id="lista" style="margin-top:14px">${legajos.length ? legajos.map((l) => html`<div data-fila="${l.id}">${tarjetaLegajo(l, `#/legajo/${l.id}/profesional`)}</div>`) : html`<div class="vacio">${icono('carpeta')}<p class="fuerte">No hay legajos en este dispositivo</p><p class="chico">Importá el archivo .mvt.json que te envió el cliente.</p></div>`}</div>
    <p class="vacio" id="sin-filas" hidden>No hay legajos en ese estado.</p>
    <p class="mini centrado" style="margin-top:14px">En esta versión el panel trabaja con los legajos guardados o importados en este dispositivo. La sincronización automática entre el teléfono del cliente y el del profesional requiere conectar un servidor.</p>`,
    montar(raiz) {
      const alerta = new Set(conAlerta.map((l) => l.id));
      const porId = Object.fromEntries(legajos.map((l) => [l.id, l]));
      const aplicar = () => {
        let visibles = 0;
        raiz.querySelectorAll('[data-fila]').forEach((f) => {
          const l = porId[f.dataset.fila];
          const ve = filtro === 'todos' || (filtro === 'alerta' ? alerta.has(l.id) : l.estado === filtro);
          f.hidden = !ve; if (ve) visibles += 1;
        });
        raiz.querySelector('#sin-filas').hidden = visibles > 0 || !legajos.length;
      };
      raiz.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => {
        filtro = b.dataset.f;
        raiz.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('elegido', x === b));
        aplicar();
      }));
      raiz.querySelector('#btn-salir-panel').addEventListener('click', () => { estado.experto = false; ir('#/mas'); });
      raiz.querySelector('#btn-importar').addEventListener('click', () => {
        const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
        input.dataset.selector = 'importar';
        input.style.display = 'none';
        input.addEventListener('change', async () => {
          const archivo = input.files[0];
          input.remove();
          if (!archivo) return;
          try {
            const objeto = JSON.parse(await archivo.text());
            let l = importar(objeto);
            // Si en el equipo ya hay un legajo con ese identificador, el importado entra como copia: no lo pisa.
            const yaEstaba = Boolean(await leerLegajo(l.id));
            if (yaEstaba) l = conIdNuevo(l);
            const evidencias = [];
            for (const e of l.evidencias) {
              // Cada evidencia importada recibe un identificador propio: así no puede caer sobre la foto de otro legajo.
              const id = nuevoId('ev');
              const dato = objeto.binarios?.[e.id];
              evidencias.push({ ...e, id });
              if (!dato) continue;
              // Solo contenido embebido: un archivo ajeno no puede hacer que el panel salga a buscar una dirección.
              if (typeof dato !== 'string' || !dato.startsWith('data:')) throw new Error(`La evidencia “${e.nombre ?? e.id}” no viene dentro del archivo.`);
              const blob = await dataURLaBlob(dato);
              // La huella se vuelve a calcular: si el archivo fue tocado en el camino, se nota.
              if (e.sha256 && (await sha256(blob)) !== e.sha256) throw new Error(`La evidencia “${e.nombre}” no coincide con su huella: el archivo fue modificado.`);
              await archivos.set(id, blob);
            }
            l = { ...l, evidencias };
            l = anotar(l, 'experto', 'Legajo importado al panel', archivo.name);
            await guardarLegajo(l);
            toast(yaEstaba ? `Legajo ${l.numero} importado como copia: ya había uno igual en este equipo` : `Legajo ${l.numero} importado`, yaEstaba ? 5000 : undefined);
            repintar();
          } catch (error) { toast(error.message || 'No se pudo leer el archivo.', 5000); }
        });
        document.body.appendChild(input);
        input.click();
      });
    },
  };
}

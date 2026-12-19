// Landing: los casos y el directorio salen del mismo motor que usa la app,
// así lo que se muestra acá no se desfasa de lo que la app tiene adentro.

import { TIPOS } from '../app/core/tipos.js';
import { EMERGENCIAS, ASEGURADORAS, FECHA_DIRECTORIO } from '../app/core/directorio.js';
import { FOTOS_DEMO, creditosDeFotos } from '../app/core/fotos_demo.js';
import { html, icono } from '../app/js/ui.js';
import { fechaLarga } from '../app/core/texto.js';

const casos = document.getElementById('lista-casos');
if (casos) {
  casos.innerHTML = TIPOS.map((t) => {
    const foto = FOTOS_DEMO[t.id]?.[0];
    return html`<a class="caso" href="app/#/aprender/${t.id}">
      ${foto ? html`<img src="app/img/casos/${foto.archivo}" alt="" loading="lazy" width="640" height="427">` : ''}
      <span class="ic">${icono(t.icono)}</span>
      <span class="cuerpo"><b>${t.nombre}</b><small>${t.resumen}</small></span></a>`.toString();
  }).join('');
  const creditos = creditosDeFotos();
  if (creditos.length) {
    casos.insertAdjacentHTML('afterend', html`<details class="creditos"><summary>Fotos de archivo: créditos y licencias</summary>
      <p>Las imágenes son fotografías de archivo de siniestros reales, publicadas con licencia libre. No corresponden a clientes ni a los casos de la demo.</p>
      <ul>${creditos.map((c) => html`<li><a href="${c.fuente}" target="_blank" rel="noopener">${c.titulo}</a> · ${c.autor} · ${c.licencia}</li>`)}</ul></details>`.toString());
  }
}

const lista = document.getElementById('lista-aseguradoras');
if (lista) {
  const principal = EMERGENCIAS.find((e) => e.principal);
  lista.innerHTML = [
    principal ? html`<a class="aseg emergencia" href="tel:${principal.telefono}"><b>${principal.nombre}</b><span>${principal.telefono}</span></a>` : '',
    ...ASEGURADORAS.map((a) => html`<a class="aseg" href="app/#/directorio"><b>${a.nombre_corto}</b><span>${a.siniestros?.muestra ?? 'ver en la app'}</span></a>`),
  ].join('');
  const fecha = document.getElementById('fecha-directorio');
  if (fecha) fecha.textContent = `Teléfonos de siniestros verificados el ${fechaLarga(`${FECHA_DIRECTORIO}T12:00:00`)}. Antes de llamar por un tema que no sea urgente, confirmá el número en tu póliza.`;
}

// Ficha del APK publicado (la escribe scripts/android.sh): versión y tamaño reales, no un texto fijo.
const nota = document.getElementById('nota-apk');
if (nota) {
  fetch('descargas/mv-transito.json').then((r) => (r.ok ? r.json() : null)).then((apk) => {
    if (!apk) return;
    nota.textContent = `APK de prueba ${apk.version} · ${(apk.tamano / 1048576).toFixed(1)} MB · fuera de Google Play: al instalarlo, Android te pide permitir «orígenes desconocidos».`;
  }).catch(() => {});
}

// En un iPhone no se ofrece el APK (no se puede instalar): el botón principal pasa a ser el de iPhone.
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  for (const a of document.querySelectorAll('[data-android]')) a.hidden = true;
  document.getElementById('nota-apk')?.setAttribute('hidden', '');
}

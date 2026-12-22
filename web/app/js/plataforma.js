// Puente con el teléfono. En el navegador usa las API web; dentro del APK (Capacitor) usa los plugins
// nativos por `Capacitor.nativePromise`, sin empaquetador. Cada función degrada sola si algo no está.

const cap = () => globalThis.Capacitor;
export const esNativa = () => Boolean(cap()?.isNativePlatform?.());

function aBase64(blob) {
  return new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => mal(r.error);
    r.readAsDataURL(blob);
  });
}

/** Abre un enlace externo (WhatsApp, teléfono, mail, mapa) fuera de la app. */
export function abrirExterno(url) {
  if (!url) return false;
  if (/^(tel:|mailto:)/.test(url)) { window.location.href = url; return true; }
  window.open(url, '_blank', 'noopener');
  return true;
}

/** Nombre de archivo sin barras ni puntos de más: lo que llega acá puede venir de un legajo importado. */
function nombreDeArchivo(nombre) {
  const limpio = String(nombre ?? '').replace(/[^\w.\- ]+/g, '-').replace(/\.{2,}/g, '.').replace(/^[.\- ]+/, '').slice(0, 80);
  return limpio || 'archivo';
}

/** Entrega un archivo a la persona: compartir nativo si se puede; si no, descarga. */
export async function entregarArchivo(nombre, blob, titulo = 'MV Tránsito') {
  if (esNativa()) {
    const datos = await aBase64(blob);
    const escrito = await cap().nativePromise('Filesystem', 'writeFile', { path: nombreDeArchivo(nombre), data: datos, directory: 'CACHE' });
    // Cerrar la hoja de compartir sin elegir nada no es un error: el archivo quedó armado.
    try { await cap().nativePromise('Share', 'share', { title: titulo, files: [escrito.uri] }); return 'compartido'; } catch { return 'cancelado'; }
  }
  nombre = nombreDeArchivo(nombre);
  const archivo = new File([blob], nombre, { type: blob.type });
  if (navigator.canShare?.({ files: [archivo] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ title: titulo, files: [archivo] }); return 'compartido'; } catch (e) { if (e?.name === 'AbortError') return 'cancelado'; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'descargado';
}

/** Comparte un texto (ubicación, datos) con la app que la persona elija. Si no se puede, lo copia. */
export async function compartirTexto(texto, titulo = 'MV Tránsito') {
  if (esNativa()) {
    try { await cap().nativePromise('Share', 'share', { title: titulo, text: texto }); return 'compartido'; } catch { return 'cancelado'; }
  }
  if (navigator.share) {
    try { await navigator.share({ title: titulo, text: texto }); return 'compartido'; } catch (e) { if (e?.name === 'AbortError') return 'cancelado'; }
  }
  try { await navigator.clipboard.writeText(texto); return 'copiado'; } catch { return 'sin_soporte'; }
}

/** Ubicación actual, o null si la persona no da permiso o el equipo no la tiene. No inventa nada. */
export function ubicacionActual(ms = 12000) {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    // Tope propio: mientras el aviso de permiso del navegador está sin contestar, el `timeout` de la
    // geolocalización no corre, y lo que espera la ubicación (guardar una foto) quedaría colgado.
    const tope = setTimeout(() => ok(null), ms + 1500);
    const listo = (valor) => { clearTimeout(tope); ok(valor); };
    navigator.geolocation.getCurrentPosition(
      (p) => listo({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), precision: Math.round(p.coords.accuracy) }),
      () => listo(null),
      { enableHighAccuracy: true, timeout: ms, maximumAge: 15000 },
    );
  });
}

const VALE_UBICACION_MS = 120000;
const VALE_SIN_UBICACION_MS = 45000;
let ultima = { valor: null, cuando: 0, pedida: false };
/**
 * La ubicación, sin volver a pedirla si se tomó hace un momento. Que no se pudo también se recuerda
 * un rato: con el permiso negado no tiene sentido hacer esperar de nuevo en cada foto.
 */
export async function ubicacionReciente(ms = 6000) {
  const edad = Date.now() - ultima.cuando;
  if (ultima.pedida && edad < (ultima.valor ? VALE_UBICACION_MS : VALE_SIN_UBICACION_MS)) return ultima.valor;
  const valor = await ubicacionActual(ms);
  ultima = { valor, cuando: Date.now(), pedida: true };
  return valor;
}

/** Achica una foto a un tamaño razonable para guardar y mandar. Devuelve un Blob JPEG. */
export async function achicarFoto(archivo, lado = 1600, calidad = 0.82) {
  if (!/^image\//.test(archivo.type)) return archivo;
  try {
    const bmp = await createImageBitmap(archivo);
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(bmp.width * k);
    lienzo.height = Math.round(bmp.height * k);
    lienzo.getContext('2d').drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
    bmp.close?.();
    const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', calidad));
    return blob ?? archivo;
  } catch {
    return archivo;
  }
}

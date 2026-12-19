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

/** Entrega un archivo a la persona: compartir nativo si se puede; si no, descarga. */
export async function entregarArchivo(nombre, blob, titulo = 'MV Tránsito') {
  if (esNativa()) {
    const datos = await aBase64(blob);
    const escrito = await cap().nativePromise('Filesystem', 'writeFile', { path: nombre, data: datos, directory: 'CACHE' });
    await cap().nativePromise('Share', 'share', { title: titulo, files: [escrito.uri] });
    return 'compartido';
  }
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

/** Ubicación actual, o null si la persona no da permiso o el equipo no la tiene. No inventa nada. */
export function ubicacionActual(ms = 12000) {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), precision: Math.round(p.coords.accuracy) }),
      () => ok(null),
      { enableHighAccuracy: true, timeout: ms, maximumAge: 15000 },
    );
  });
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
    const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', calidad));
    return blob ?? archivo;
  } catch {
    return archivo;
  }
}

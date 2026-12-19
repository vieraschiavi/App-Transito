// Sello de integridad de la evidencia: SHA-256 de cada archivo y de la lista completa.
// Lo que prueba y lo que no: el hash demuestra que el archivo no cambió DESDE que se cargó.
// No prueba quién lo sacó ni que lo que muestra sea cierto, y la hora es la del teléfono.
// Para darle fecha cierta hace falta un tercero: el acta del escribano sobre estos hashes.

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(datos) {
  const bytes = typeof datos === 'string' ? new TextEncoder().encode(datos)
    : datos instanceof ArrayBuffer ? datos
      : datos?.arrayBuffer ? await datos.arrayBuffer() : new Uint8Array(datos);
  return hex(await globalThis.crypto.subtle.digest('SHA-256', bytes));
}

/** Texto canónico del manifiesto: una línea por evidencia, ordenadas, siempre igual para los mismos archivos. */
export function manifiestoCanonico(legajo) {
  const lineas = [...(legajo.evidencias ?? [])]
    .filter((e) => e.sha256)
    .sort((a, b) => (a.sha256 < b.sha256 ? -1 : a.sha256 > b.sha256 ? 1 : 0))
    .map((e) => `${e.sha256}  ${e.categoria}  ${e.capturada ?? ''}  ${e.nombre ?? ''}`);
  return [`legajo ${legajo.numero}`, ...lineas].join('\n');
}

export async function sellar(legajo, ahora = new Date()) {
  const hash = await sha256(manifiestoCanonico(legajo));
  return { ...legajo, sello: { hash, ts: ahora.toISOString(), archivos: (legajo.evidencias ?? []).filter((e) => e.sha256).length } };
}

/** true si el sello guardado sigue correspondiendo a las evidencias actuales. */
export async function selloVigente(legajo) {
  if (!legajo.sello?.hash) return false;
  return (await sha256(manifiestoCanonico(legajo))) === legajo.sello.hash;
}

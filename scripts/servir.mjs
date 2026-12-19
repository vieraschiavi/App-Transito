// Servidor local mínimo: sirve web/ (landing en /, app en /app/). Sin dependencias.
// Uso: node scripts/servir.mjs [puerto]

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'web');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon', '.vtt': 'text/vtt; charset=utf-8' };

export function crearServidor() {
  return createServer(async (req, res) => {
    try {
      let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (ruta.endsWith('/')) ruta += 'index.html';
      const archivo = normalize(join(RAIZ, ruta));
      if (!archivo.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
      const info = await stat(archivo);
      if (info.isDirectory()) { res.writeHead(302, { location: `${ruta}/` }).end(); return; }
      const cabeceras = { 'content-type': TIPOS[extname(archivo)] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
      const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      const datos = await readFile(archivo);
      if (rango) {
        const ini = rango[1] ? Number(rango[1]) : 0;
        const fin = rango[2] ? Math.min(Number(rango[2]), datos.length - 1) : datos.length - 1;
        res.writeHead(206, { ...cabeceras, 'content-range': `bytes ${ini}-${fin}/${datos.length}`, 'content-length': fin - ini + 1 }).end(datos.subarray(ini, fin + 1));
        return;
      }
      res.writeHead(200, { ...cabeceras, 'content-length': datos.length }).end(datos);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado');
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.argv[2] ?? process.env.PORT ?? 8787);
  crearServidor().listen(puerto, () => console.log(`MV Tránsito en http://localhost:${puerto}/  (app: /app/)`));
}

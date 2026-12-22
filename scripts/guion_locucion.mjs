// Arma docs/guion-locucion.html: el guion para que una persona grabe la voz de Vera. Cada frase con
// el nombre exacto del archivo, el texto tal cual (lo que se dice es lo que está escrito: es la regla
// de la voz) y cuánto dura hoy la versión sintética, como referencia de ritmo.
// Uso: npm run voz:guion   (después de `node scripts/exportar_guion_voz.mjs`)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO = process.env.MVT_AUDIO_DIR ?? join(raiz, 'web', 'app', 'audio');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const GRUPOS = [
  ['paso_', 'Guía en el lugar del siniestro', 'Es lo que oye alguien que acaba de chocar. Calma, firmeza y calidez: como una amiga que sabe qué hacer.'],
  ['frase_', 'Frases de la conversación', 'Cortas y cercanas.'],
  ['kb_', 'Respuestas de Vera', 'Explicar sin apuro, como a un vecino. Las cifras y los plazos, claros.'],
  ['video_', 'Narración del video de presentación', 'Tono de presentación, con energía pero sin locución de publicidad.'],
];

export function armarGuionLocucion(guion, manifiesto, manifiestoVideo = {}) {
  const todos = { ...manifiesto, ...manifiestoVideo };
  const grabadas = guion.filter((i) => todos[i.id]?.fuente === 'locucion').length;
  const minutos = guion.reduce((s, i) => s + (todos[i.id]?.seg ?? 0), 0) / 60;
  const secciones = GRUPOS.map(([prefijo, titulo, tono]) => {
    const items = guion.filter((i) => i.id.startsWith(prefijo));
    if (!items.length) return '';
    return `<h2>${esc(titulo)} <small>${items.length} frases</small></h2><p class="tono">${esc(tono)}</p>
<table><thead><tr><th>Archivo</th><th>Texto (decilo tal cual)</th><th>Hoy dura</th></tr></thead><tbody>
${items.map((i) => `<tr class="${todos[i.id]?.fuente === 'locucion' ? 'hecha' : ''}"><td class="id">${esc(i.id)}.wav${todos[i.id]?.fuente === 'locucion' ? '<br><span>ya grabada</span>' : ''}</td><td>${esc(i.texto)}</td><td class="seg">${todos[i.id]?.seg ? `${todos[i.id].seg.toFixed(1)} s` : '—'}</td></tr>`).join('\n')}
</tbody></table>`;
  }).join('\n');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Guion de locución · Vera · MV Tránsito</title><style>
body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f2038;max-width:980px;margin:0 auto;padding:28px;line-height:1.5}
h1{margin:0 0 4px}h2{margin:34px 0 4px;border-bottom:2px solid #f5b83d;padding-bottom:4px}h2 small{font-weight:500;color:#5f6d83;font-size:14px}
.tono{color:#5f6d83;margin:4px 0 10px}table{width:100%;border-collapse:collapse;font-size:15px}
th,td{border-bottom:1px solid #e1e7f0;padding:8px;vertical-align:top;text-align:left}th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#5f6d83}
td.id{font-family:ui-monospace,Consolas,monospace;font-size:12.5px;white-space:nowrap}td.id span{color:#0a6f56;font-family:system-ui}td.seg{white-space:nowrap;color:#5f6d83}
tr.hecha td{color:#8a97aa}.caja{background:#fff6e0;border-radius:10px;padding:14px 18px;margin:16px 0}.caja li{margin:4px 0}
@media print{body{padding:0}tr{break-inside:avoid}}
</style></head><body>
<h1>Guion de locución · Vera</h1>
<p>${guion.length} frases · unos ${Math.round(minutos)} minutos de audio · ${grabadas} ya grabadas por una persona.</p>
<div class="caja"><b>Cómo grabar</b><ul>
<li>Voz rioplatense, natural, de conversación. Vera le habla a alguien que acaba de tener un choque: tranquila, clara y cercana, sin tono de locución comercial.</li>
<li>Un archivo por frase, con el nombre exacto de la columna «Archivo». WAV o M4A, en una habitación sin eco; con el celular a un palmo de la boca alcanza.</li>
<li>Decí el texto <b>tal cual está escrito</b>: la app muestra lo mismo que la voz dice. Si algo no suena natural, se cambia el texto del guion antes de grabar, no al grabar.</li>
<li>Pronunciación: «nueve once» (911), «soa» (SOA, como una palabra), «unasev» (UNASEV), «eme ve» (MV).</li>
<li>No hace falta cortar los silencios ni nivelar el volumen: lo hace el importador.</li>
</ul><b>Después</b>: poné todos los archivos en una carpeta y corré <code>npm run voz:importar -- &lt;carpeta&gt;</code>.</div>
${secciones}
</body></html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const leer = (ruta, porDefecto) => { try { return JSON.parse(readFileSync(ruta, 'utf8')); } catch { return porDefecto; } };
  const guion = leer(join(AUDIO, 'guion.json'), []);
  const html = armarGuionLocucion(guion, leer(join(AUDIO, 'manifest.json'), {}), leer(join(raiz, 'scripts', '.video_audio', 'manifest.json'), {}));
  mkdirSync(join(raiz, 'docs'), { recursive: true });
  writeFileSync(join(raiz, 'docs', 'guion-locucion.html'), html);
  console.log(`docs/guion-locucion.html: ${guion.length} frases`);
}

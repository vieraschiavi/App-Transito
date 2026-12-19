// Junta todo lo que Vera dice con texto fijo (respuestas de la base, pasos de la guía, frases) en
// web/app/audio/guion.json. Es la ÚNICA fuente del audio: lo que se oye es lo que está escrito ahí.
// Uso: node scripts/exportar_guion_voz.mjs   (lo llama `npm run voz`)

import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { KB, FRASES } from '../web/app/core/kb.js';
import { PASOS, REPLICAS } from '../web/app/core/guia.js';
import { GUION_VIDEO } from '../web/app/core/demo_guion.js';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'web', 'app', 'audio');
mkdirSync(destino, { recursive: true });

export function huella(texto) {
  return createHash('sha256').update(texto, 'utf8').digest('hex').slice(0, 16);
}

export function armarGuion() {
  const items = [];
  for (const e of KB) items.push({ id: `kb_${e.id}`, texto: e.voz });
  for (const p of PASOS) items.push({ id: `paso_${p.id}`, texto: p.voz });
  for (const [k, r] of Object.entries(REPLICAS)) items.push({ id: `paso_${k}`, texto: r.voz });
  for (const [k, f] of Object.entries(FRASES)) items.push({ id: `frase_${k}`, texto: f.voz });
  for (const g of GUION_VIDEO) items.push({ id: `video_${g.id}`, texto: g.voz, soloVideo: true });
  return items.map((i) => ({ ...i, hash: huella(i.texto) }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const guion = armarGuion();
  writeFileSync(join(destino, 'guion.json'), `${JSON.stringify(guion, null, 1)}\n`);
  console.log(`guion.json: ${guion.length} frases`);
}

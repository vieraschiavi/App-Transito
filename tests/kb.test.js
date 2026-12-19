import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { KB, KB_POR_ID, TEMAS, FRASES, FECHA_VERIFICACION } from '../web/app/core/kb.js';
import { PASOS, REPLICAS, RUTAS, FOTOS_POR_TIPO, pasosPara } from '../web/app/core/guia.js';
import { TIPOS, CATEGORIA_POR_ID } from '../web/app/core/tipos.js';
import { armarGuion, huella } from '../scripts/exportar_guion_voz.mjs';

const leerJSON = async (ruta) => JSON.parse(await readFile(new URL(ruta, import.meta.url), 'utf8'));

test('cada entrada de la base tiene lo mínimo para responder por texto y por voz', () => {
  const ids = new Set();
  for (const e of KB) {
    assert.ok(!ids.has(e.id), `id repetido: ${e.id}`);
    ids.add(e.id);
    assert.ok(TEMAS[e.tema], `${e.id}: tema desconocido ${e.tema}`);
    assert.ok(e.titulo && e.respuesta.length > 60 && e.voz.length > 40, `${e.id}: falta texto`);
    assert.ok(e.claves.length >= 3, `${e.id}: pocas claves`);
    assert.ok(!/\*\*|https?:|\n- /.test(e.voz), `${e.id}: la versión hablada tiene marcas o enlaces`);
    assert.ok(e.voz.length <= 900, `${e.id}: la versión hablada es demasiado larga (${e.voz.length})`);
    for (const s of e.sugerir ?? []) assert.ok(KB_POR_ID[s] || KB.some((x) => x.id === s), `${e.id} sugiere ${s}`);
    if (e.derivar) assert.ok(['abogado', 'escribano'].includes(e.derivar), `${e.id}: deriva a ${e.derivar}`);
  }
});

test('las fuentes son enlaces https a sitios oficiales o de los colegios profesionales', () => {
  // cvu.com.uy: Corporación Vial del Uruguay, la concesionaria estatal de las rutas nacionales (fuente del auxilio *288).
  const OFICIALES = /^https:\/\/([\w-]+\.)*(impo\.com\.uy|gub\.uy|colegiodeabogados\.org|cvu\.com\.uy)\//;
  let conFuente = 0;
  for (const e of KB) {
    for (const f of e.fuentes) {
      assert.ok(f.t && OFICIALES.test(f.u), `${e.id}: fuente no oficial ${f.u}`);
    }
    if (e.fuentes.length) conFuente += 1;
  }
  assert.ok(conFuente >= 15, `solo ${conFuente} entradas citan su fuente`);
  assert.match(FECHA_VERIFICACION, /^\d{4}-\d{2}-\d{2}$/);
});

test('los plazos que el usuario pidió están en la base con su número', () => {
  const plazos = KB_POR_ID.plazos.respuesta;
  assert.match(plazos, /2 años/);
  assert.match(plazos, /4 años/);
  assert.match(KB_POR_ID.soa_reclamo.respuesta, /30 días hábiles/);
  assert.match(KB_POR_ID.no_firmar.respuesta, /firm/i);
});

test('la guía cubre los once tipos, con sus fotos y su ruta 360°', () => {
  assert.equal(TIPOS.length, 11);
  for (const t of TIPOS) {
    const pasos = pasosPara(t.id);
    assert.equal(pasos[0].id, 'heridos', `${t.id}: lo primero son las personas`);
    assert.equal(pasos.at(-1).id, 'cierre');
    assert.ok(FOTOS_POR_TIPO[t.id].length >= 4, `${t.id}: pocas categorías de foto`);
    for (const c of FOTOS_POR_TIPO[t.id]) assert.ok(CATEGORIA_POR_ID[c], `${t.id}: categoría ${c}`);
    const r = RUTAS[t.id];
    assert.ok(r && r.enElLugar.length >= 3 && r.reclamo && r.abogado && r.escribano, `${t.id}: ruta incompleta`);
    for (const id of r.kb ?? []) assert.ok(KB_POR_ID[id], `${t.id}: ruta → ${id}`);
  }
  assert.ok(!pasosPara('fuga').some((p) => p.id === 'tercero'), 'en una fuga no se piden los datos del otro');
  for (const p of PASOS) if (p.kb) assert.ok(KB_POR_ID[p.kb], `paso ${p.id} → ${p.kb}`);
});

test('todo lo que Vera dice de memoria tiene su audio grabado y al día', async () => {
  const guion = armarGuion();
  const manifiesto = await leerJSON('../web/app/audio/manifest.json');
  const esperados = [...KB.map((e) => `kb_${e.id}`), ...Object.keys(FRASES).map((f) => `frase_${f}`), ...PASOS.map((p) => `paso_${p.id}`), ...Object.keys(REPLICAS).map((r) => `paso_${r}`)];
  const enGuion = new Set(guion.map((g) => g.id));
  for (const id of esperados) assert.ok(enGuion.has(id), `falta en el guion de voz: ${id}`);
  for (const g of guion.filter((x) => !x.soloVideo)) {
    const m = manifiesto[g.id];
    assert.ok(m, `sin grabar: ${g.id} (corré npm run voz)`);
    assert.equal(m.hash, huella(g.texto), `el audio de ${g.id} no coincide con el texto actual (corré npm run voz)`);
    assert.ok(m.seg > 0.3, `${g.id}: audio vacío`);
    const mp3 = await readFile(new URL(`../web/app/audio/${g.id}.mp3`, import.meta.url));
    assert.ok(mp3.length > 2000, `${g.id}.mp3 pesa demasiado poco`);
  }
  // Y no quedan audios huérfanos de frases que ya no existen.
  const vivos = new Set(guion.filter((x) => !x.soloVideo).map((g) => g.id));
  for (const id of Object.keys(manifiesto)) assert.ok(vivos.has(id), `audio huérfano en el manifiesto: ${id}`);
});

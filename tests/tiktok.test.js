import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIDEOS } from '../marketing/tiktok/guiones.mjs';
import { KB_POR_ID } from '../web/app/core/kb.js';
import { responder } from '../web/app/core/motor.js';
import { bloques } from '../scripts/tiktok.mjs';

test('cada video de TikTok se apoya solo en respuestas verificadas de la base de Vera', () => {
  for (const v of VIDEOS) {
    assert.ok(v.fuentes.length, `${v.id}: sin fuentes`);
    for (const id of v.fuentes) assert.ok(KB_POR_ID[id], `${v.id}: «${id}» no está en la base de Vera`);
  }
});

test('lo que se le pregunta a Vera en pantalla cae en una respuesta que el video declara', () => {
  for (const v of VIDEOS) {
    for (const e of v.escenas) {
      for (const paso of e.pasos.filter((p) => p.escribir)) {
        const r = responder(paso.escribir[1], {});
        const id = r.kb ?? r.id;
        assert.ok(v.fuentes.includes(id), `${v.id}: «${paso.escribir[1]}» responde «${id}», que el video no declara`);
      }
    }
  }
});

test('voz y subtítulo dicen lo mismo: los números del subtítulo están dichos en la voz', () => {
  const enPalabras = { 5: 'cinco', 15: 'quince', 50: 'cincuenta', 911: 'nueve once', 4: 'cuatro', 288: 'dos ocho ocho' };
  for (const v of VIDEOS) {
    for (const e of v.escenas) {
      for (const n of (e.sub.match(/\b\d+\b/g) ?? []).map(Number).filter((n) => n in enPalabras)) {
        assert.match(e.voz, new RegExp(enPalabras[n], 'i'), `${v.id}: el subtítulo dice ${n} y la voz no`);
      }
      assert.ok(!/\d/.test(e.voz), `${v.id}: la voz lleva números en cifras («${e.voz.slice(0, 40)}…»); van en palabras`);
    }
  }
});

test('cada video abre con gancho, cierra con el link y trae su texto para publicar', () => {
  for (const v of VIDEOS) {
    assert.ok(v.gancho.length >= 1 && v.gancho.length <= 2 && v.gancho.every((l) => l.replace(/[{}]/g, '').length <= 26), `${v.id}: el gancho son dos renglones cortos, para leerse en un vistazo`);
    assert.ok(v.escenas.at(-1).cierre, `${v.id}: la última escena no es el cierre`);
    assert.match(v.escenas.at(-1).voz, /link en el perfil/i);
    assert.ok(v.publicar.texto.length <= 150, `${v.id}: el texto de la publicación pasa de 150 caracteres`);
    assert.ok(v.publicar.hashtags.every((h) => /^#\p{L}[\p{L}\d]*$/u.test(h)), `${v.id}: un hashtag no es válido`);
    assert.ok(v.publicar.fijado.length > 0);
  }
});

test('los subtítulos se parten en bloques cortos sin perder palabras', () => {
  const texto = 'Si chocaste y no avisaste a tu seguro en 5 días, podés perder la indemnización.';
  const partes = bloques(texto, 26);
  assert.equal(partes.join(' '), texto);
  assert.ok(partes.every((p) => p.length <= 26 || !p.includes(' ')));
});

// La voz grabada por una persona: el importador la limpia y la anota, y el generador sintético no la
// pisa. Se prueba con "grabaciones" armadas con ffmpeg (un tono con silencio adelante y atrás).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { armarGuionLocucion } from '../scripts/guion_locucion.mjs';
import { armarGuion } from '../scripts/exportar_guion_voz.mjs';

const hay = (cmd) => spawnSync(cmd, ['-version'], { encoding: 'utf8' }).status === 0;
const conHerramientas = hay('ffmpeg') && hay('ffprobe') && spawnSync('python3', ['--version']).status === 0;
const RAIZ = new URL('..', import.meta.url).pathname;

async function grabacion(ruta, { silencioAntes = 0.6, tono = 1.2, silencioDespues = 0.5 } = {}) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'lavfi', '-i', `anullsrc=r=44100:cl=mono:d=${silencioAntes}`,
    '-f', 'lavfi', '-i', `sine=frequency=220:sample_rate=44100:duration=${tono}`,
    '-f', 'lavfi', '-i', `anullsrc=r=44100:cl=mono:d=${silencioDespues}`,
    '-filter_complex', '[0][1][2]concat=n=3:v=0:a=1', ruta]);
  assert.equal(r.status, 0, r.stderr?.toString());
}

const silencioInicial = (ruta) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', ruta, '-af', 'silencedetect=noise=-45dB:d=0.05', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /silence_start: 0(?:\.0+)?\s[\s\S]*?silence_end: ([\d.]+)/.exec(r.stderr);
  return m ? Number(m[1]) : 0;
};

test('locución: el importador saca los silencios, nivela, anota la fuente y deja la huella del archivo', { skip: !conHerramientas && 'falta ffmpeg o python3' }, async () => {
  const base = await mkdtemp(join(tmpdir(), 'mvt-loc-'));
  const audio = join(base, 'audio');
  const video = join(base, 'video');
  const grabaciones = join(base, 'grabaciones');
  await mkdir(audio); await mkdir(grabaciones);
  const guion = [
    { id: 'paso_heridos', texto: 'Primero lo primero.', hash: 'aaaa000011112222' },
    { id: 'frase_gracias', texto: 'De nada.', hash: 'bbbb000011112222' },
    { id: 'video_portada', texto: 'Esto es MV Tránsito.', hash: 'cccc000011112222', soloVideo: true },
  ];
  await writeFile(join(audio, 'guion.json'), JSON.stringify(guion));
  await writeFile(join(audio, 'manifest.json'), JSON.stringify({ frase_gracias: { hash: 'bbbb000011112222', seg: 1, fuente: 'sintetica' } }));
  await grabacion(join(grabaciones, 'paso_heridos.wav'));
  await grabacion(join(grabaciones, 'video_portada.wav'), { tono: 0.8 });
  await grabacion(join(grabaciones, 'frase_gracias.wav'), { tono: 0.1 });       // casi nada: se rechaza
  await grabacion(join(grabaciones, 'no_existe.wav'));                            // no está en el guion
  await writeFile(join(grabaciones, 'notas.txt'), 'se ignora');

  const r = spawnSync('python3', [join(RAIZ, 'scripts', 'importar_locucion.py'), grabaciones], {
    encoding: 'utf8', env: { ...process.env, MVT_AUDIO_DIR: audio, MVT_VIDEO_AUDIO_DIR: video } });
  assert.equal(r.status, 1, 'con archivos rechazados sale con error, para que se note');
  assert.match(r.stdout, /no_existe\.wav: no hay ninguna frase con ese nombre/);
  assert.match(r.stdout, /frase_gracias\.wav: quedó en/);

  const man = JSON.parse(await readFile(join(audio, 'manifest.json'), 'utf8'));
  assert.equal(man.paso_heridos.fuente, 'locucion');
  assert.equal(man.paso_heridos.hash, 'aaaa000011112222', 'conserva la huella del texto: así se sabe si el texto cambió después');
  assert.match(man.paso_heridos.archivo, /^[0-9a-f]{16}$/);
  assert.ok(man.paso_heridos.seg > 1.1 && man.paso_heridos.seg < 1.5, `sin los silencios dura ~1,3 s (dio ${man.paso_heridos.seg})`);
  assert.equal(man.frase_gracias.fuente, 'sintetica', 'una grabación rechazada no reemplaza la que había');
  assert.ok(silencioInicial(join(audio, 'paso_heridos.mp3')) < 0.06, 'la frase arranca sin silencio');
  const manVideo = JSON.parse(await readFile(join(video, 'manifest.json'), 'utf8'));
  assert.equal(manVideo.video_portada.fuente, 'locucion', 'la narración del video va a su carpeta');
  assert.ok(!(await readdir(audio)).includes('video_portada.mp3'), 'la narración del video no viaja dentro de la app');
});

test('locución: la voz sintética no pisa una frase grabada por una persona mientras su texto no cambie', { skip: !conHerramientas && 'falta ffmpeg o python3' }, async () => {
  const base = await mkdtemp(join(tmpdir(), 'mvt-loc2-'));
  const audio = join(base, 'audio');
  await mkdir(audio);
  const guion = [{ id: 'paso_heridos', texto: 'Primero lo primero.', hash: 'aaaa000011112222' }];
  await writeFile(join(audio, 'guion.json'), JSON.stringify(guion));
  await writeFile(join(audio, 'paso_heridos.mp3'), 'grabación de la locutora');
  const entrada = { hash: 'aaaa000011112222', seg: 1.3, archivo: '0123456789abcdef', fuente: 'locucion' };
  await writeFile(join(audio, 'manifest.json'), JSON.stringify({ paso_heridos: entrada }));
  // Sin la voz sintética instalada: si intentara regrabar, fallaría.
  const r = spawnSync('python3', [join(RAIZ, 'scripts', 'generar_voz.py')], {
    encoding: 'utf8', env: { ...process.env, MVT_AUDIO_DIR: audio, MVT_VIDEO_AUDIO_DIR: join(base, 'video'), PIPER_VOICES_DIR: join(base, 'sin-voces') } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /0 frase\(s\) grabada\(s\)/);
  assert.deepEqual(JSON.parse(await readFile(join(audio, 'manifest.json'), 'utf8')).paso_heridos, entrada);
  assert.equal(await readFile(join(audio, 'paso_heridos.mp3'), 'utf8'), 'grabación de la locutora');
});

test('locución: el guion para grabar tiene cada frase, su archivo y el texto exacto', () => {
  const guion = armarGuion().filter((i) => !i.soloVideo).slice(0, 5);
  const manifiesto = { [guion[0].id]: { seg: 4.2, fuente: 'locucion' }, [guion[1].id]: { seg: 3, fuente: 'sintetica' } };
  const html = armarGuionLocucion([...guion, { id: 'kb_x', texto: 'Dijo "<b>"', hash: 'x' }], manifiesto);
  for (const i of guion) {
    assert.ok(html.includes(`${i.id}.wav`), i.id);
    assert.ok(html.includes(i.texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')), `texto de ${i.id}`);
  }
  assert.match(html, /1 ya grabadas por una persona/);
  assert.ok(html.includes('&lt;b&gt;') && !html.includes('"<b>"'), 'el texto se escapa');
  assert.match(html, /nueve once/);
});

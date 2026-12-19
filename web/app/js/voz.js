// La voz de Vera. Las frases fijas suenan desde un MP3 ya grabado (voz rioplatense).
// Lo que no está grabado (por ejemplo una respuesta de la IA en línea) cae a la voz del teléfono.
//
// Para que arranque sin espera, las frases que vienen enseguida se dejan DECODIFICADAS en memoria
// (Web Audio): al tocar, suenan en milisegundos. Si una frase todavía no está lista, suena con el
// reproductor común (unos cientos de milisegundos más), y queda lista para la próxima vez.

import { estado } from './estado.js';

const reproductor = typeof Audio !== 'undefined' ? new Audio() : null;
const oyentes = new Set();
let hablando = false;

function avisar(valor) {
  if (hablando === valor) return;
  hablando = valor;
  for (const fn of oyentes) fn(valor);
}

// Si el audio grabado no se puede reproducir (no bajó, quedó dañado), la frase se dice igual con la
// voz del teléfono: Vera no se queda muda en el momento en que más se la necesita.
let respaldo = '';

if (reproductor) {
  reproductor.preload = 'auto';
  reproductor.addEventListener('error', () => { const texto = respaldo; respaldo = ''; if (texto) conVozDelSistema(texto); else avisar(false); });
  reproductor.addEventListener('ended', () => avisar(false));
  reproductor.addEventListener('pause', () => avisar(false));
  reproductor.addEventListener('playing', () => avisar(true));
}

/** Se llama con true/false cuando Vera empieza o deja de hablar. Devuelve la función para desuscribir. */
export function alHablar(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export const estaHablando = () => hablando;
export const tieneAudio = (id) => Boolean(id && estado.audio[id]);

/** Dirección del audio de una frase. Lleva la huella de la grabación: si se regraba, es otra dirección. */
export const rutaAudio = (id) => `audio/${id}.mp3?v=${estado.audio[id]?.archivo ?? estado.audio[id]?.hash ?? ''}`;

// ---------- audio decodificado (sin espera) ----------
const SEGUNDOS_EN_MEMORIA = 240;   // ~20 MB de audio decodificado como máximo
let contexto = null;
const listos = new Map();          // id → AudioBuffer, en orden de uso (el primero es el más viejo)
const preparando = new Map();      // id → promesa de decodificación
let fuente = null;                 // la frase que está sonando por Web Audio
let turnoVoz = 0;

function crearContexto() {
  if (contexto) return contexto;
  const C = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!C) return null;
  try {
    contexto = new C({ latencyHint: 'interactive' });
    // En iPhone, sin esto el botón de silencio del costado apaga la voz: en un siniestro tiene que sonar.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch { contexto = null; }
  return contexto;
}

/**
 * Los navegadores solo dejan sonar audio después de un toque de la persona. Con el primer toque se
 * habilita el contexto de audio; desde ahí, las frases decodificadas suenan al instante.
 */
function habilitar() {
  const c = crearContexto();
  if (c?.state === 'suspended') c.resume().catch(() => {});
}
if (typeof document !== 'undefined') {
  for (const evento of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(evento, habilitar, { capture: true, passive: true });
}

function recordar(id, buffer) {
  listos.delete(id);
  listos.set(id, buffer);
  let total = [...listos.values()].reduce((s, b) => s + b.duration, 0);
  for (const [clave, b] of listos) {
    if (total <= SEGUNDOS_EN_MEMORIA || listos.size <= 1) break;
    listos.delete(clave);
    total -= b.duration;
  }
}

/** Deja una frase decodificada en memoria. No falla: si no se puede, suena después con el reproductor común. */
function preparar(id) {
  if (!tieneAudio(id)) return Promise.resolve(null);
  if (listos.has(id)) return Promise.resolve(listos.get(id));
  if (preparando.has(id)) return preparando.get(id);
  const c = crearContexto();
  if (!c) return Promise.resolve(null);
  const p = fetch(rutaAudio(id))
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((datos) => new Promise((ok, mal) => c.decodeAudioData(datos, ok, mal)))
    .then((buffer) => { recordar(id, buffer); return buffer; })
    .catch(() => null)
    .finally(() => preparando.delete(id));
  preparando.set(id, p);
  return p;
}

/** Cuánto tarda en empezar a sonar la última frase y por dónde salió (para las pruebas y el diagnóstico). */
export const medicion = { ultimaMs: null, via: null };

function sonarDecodificada(buffer, inicio) {
  const c = contexto;
  const s = c.createBufferSource();
  s.buffer = buffer;
  s.connect(c.destination);
  const mio = turnoVoz;
  s.onended = () => { if (fuente === s) { fuente = null; if (mio === turnoVoz) avisar(false); } };
  s.start();
  fuente = s;
  medicion.ultimaMs = Math.round(performance.now() - inicio);
  medicion.via = 'decodificada';
  avisar(true);
}

function vozDelSistema() {
  const voces = globalThis.speechSynthesis?.getVoices?.() ?? [];
  const orden = ['es-UY', 'es-AR', 'es-419', 'es-US', 'es-MX', 'es-ES', 'es'];
  for (const pref of orden) {
    const v = voces.find((x) => x.lang?.replace('_', '-').startsWith(pref));
    if (v) return v;
  }
  return null;
}

function limpiarParaVoz(texto) {
  return String(texto ?? '').replace(/\*\*/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\n+/g, '. ').replace(/\s+/g, ' ').trim();
}

function conVozDelSistema(texto) {
  const limpio = limpiarParaVoz(texto);
  if (!limpio || !globalThis.speechSynthesis) { avisar(false); return false; }
  const u = new SpeechSynthesisUtterance(limpio);
  const v = vozDelSistema();
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-UY';
  u.rate = 1.03;
  u.onstart = () => avisar(true);
  u.onend = () => avisar(false);
  u.onerror = () => avisar(false);
  globalThis.speechSynthesis.speak(u);
  return true;
}

export function callar() {
  turnoVoz += 1;
  respaldo = '';
  if (fuente) { const s = fuente; fuente = null; try { s.stop(); } catch { /* ya había terminado */ } }
  if (reproductor && !reproductor.paused) reproductor.pause();
  globalThis.speechSynthesis?.cancel?.();
  avisar(false);
}

/**
 * Dice una frase. `id` es la clave del audio grabado; `texto` es el respaldo para la voz del sistema.
 * `forzar` la dice aunque la voz esté apagada (cuando la persona toca "Escuchar").
 */
export function decir(id, texto = '', { forzar = false } = {}) {
  if (!estado.voz && !forzar) return false;
  callar();
  const inicio = performance.now();
  if (tieneAudio(id)) {
    const buffer = listos.get(id);
    if (buffer && contexto?.state === 'running') {
      recordar(id, buffer);
      sonarDecodificada(buffer, inicio);
      return true;
    }
    if (reproductor) {
      respaldo = texto;
      const mio = turnoVoz;
      const alEmpezar = () => { if (mio === turnoVoz) { medicion.ultimaMs = Math.round(performance.now() - inicio); medicion.via = 'reproductor'; } };
      reproductor.addEventListener('playing', alEmpezar, { once: true });
      reproductor.src = rutaAudio(id);
      reproductor.currentTime = 0;
      // Si el archivo no se puede leer, el evento `error` del reproductor pasa a la voz del teléfono.
      // `play()` también rechaza cuando otra frase la interrumpe o el navegador todavía no deja sonar.
      reproductor.play().catch((e) => { if (e?.name === 'NotAllowedError') avisar(false); });
      preparar(id);   // la próxima vez, sin espera
      return true;
    }
  }
  return conVozDelSistema(texto);
}

/** Deja listas, decodificadas, las frases que casi seguro se van a usar enseguida. */
export function precargar(ids) {
  for (const id of ids) if (tieneAudio(id)) preparar(id);
}

// ---------- escuchar ----------
const Reconocedor = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const puedeEscuchar = () => Boolean(Reconocedor);

/** Empieza a escuchar. Devuelve una función para cortar. */
export function escuchar({ alParcial, alFinal, alCerrar, alError }) {
  if (!Reconocedor) { alError?.('sin_soporte'); return () => {}; }
  callar();
  const r = new Reconocedor();
  r.lang = 'es-UY';
  r.interimResults = true;
  r.continuous = false;
  let final = '';
  r.onresult = (ev) => {
    let parcial = '';
    for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
      const t = ev.results[i][0].transcript;
      if (ev.results[i].isFinal) final += t; else parcial += t;
    }
    alParcial?.((final + parcial).trim());
  };
  r.onerror = (ev) => alError?.(ev.error);
  r.onend = () => { if (final.trim()) alFinal?.(final.trim()); alCerrar?.(); };
  try { r.start(); } catch { alError?.('no_inicia'); alCerrar?.(); }
  return () => { try { r.stop(); } catch { /* ya estaba cortado */ } };
}

// La voz de Vera. Las frases fijas suenan desde un MP3 ya grabado (voz rioplatense, sin espera).
// Lo que no está grabado (por ejemplo una respuesta de la IA en línea) cae a la voz del teléfono.

import { estado } from './estado.js';

const reproductor = typeof Audio !== 'undefined' ? new Audio() : null;
const oyentes = new Set();
let hablando = false;

function avisar(valor) {
  if (hablando === valor) return;
  hablando = valor;
  for (const fn of oyentes) fn(valor);
}

if (reproductor) {
  reproductor.preload = 'auto';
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

export function callar() {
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
  if (tieneAudio(id) && reproductor) {
    reproductor.src = `audio/${id}.mp3`;
    reproductor.currentTime = 0;
    reproductor.play().catch(() => avisar(false));
    return true;
  }
  const limpio = limpiarParaVoz(texto);
  if (!limpio || !globalThis.speechSynthesis) return false;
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

/** Deja en caché los audios que casi seguro se van a usar enseguida. */
export function precargar(ids) {
  for (const id of ids) if (tieneAudio(id)) fetch(`audio/${id}.mp3`).catch(() => {});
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

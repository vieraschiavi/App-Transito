# CLAUDE.md — MV Tránsito

Guía para Claude Code al trabajar en este repo. Leela antes de tocar código.

## Qué es

Web + app Android para siniestros de tránsito en Uruguay. Vera (la asistente) guía por voz en el lugar,
arma un legajo con evidencia sellada y plazos, y deriva al abogado y al escribano. Detalle en `README.md`.

## Stack

- **JavaScript puro, ES modules, sin framework ni bundler.** `web/app/core/` es el motor (sin DOM, se
  testea con Node); `web/app/js/` es la interfaz. El mismo `web/app/` corre en la web y dentro del APK.
- **Capacitor 9** en `android/` (appId `uy.mv.transito`). La herramienta de Capacitor pide Node 24; la
  app y los tests, Node 22.
- **`api/chat.js`**: función serverless opcional (SDK de Anthropic). Sin clave responde 503 y la app
  sigue con su base local.
- **Tests:** `node --test`. **E2E:** Playwright + Chromium (`scripts/e2e.mjs`).

## Comandos

| Objetivo | Comando |
|---|---|
| Tests | `npm test` |
| E2E (landing, demo completa, cliente real, profesional) | `npm run e2e` |
| **Verificar como CI antes de pushear** | `npm run verificar` |
| App en el navegador | `npm run servir` → `/app/` |
| Voz / video | `npm run voz` · `npm run video` (Piper + ffmpeg + Playwright) |
| APK | `npm run android` (Java 21, SDK de Android, Node 24) |

## Reglas

- **Lo legal, solo verificado.** Cada entrada de `core/kb.js` lleva su fuente (IMPO u organismo) y los
  teléfonos de `core/directorio.js` salen de la fuente oficial. Si no se pudo verificar, no entra. Al
  tocar una norma o un teléfono se actualiza la fecha de verificación.
- **Vera orienta, no asesora.** Ninguna respuesta decide el caso: deriva al profesional. Ante riesgo
  de vida, primero 911.
- **Los contactos de los profesionales no van en el código.** Se cargan en `web/app/config.json` o en
  Configuración; sin ellos los botones quedan apagados, no apuntan a un número inventado.
- **La voz es la del guion.** Lo que Vera dice con audio grabado sale de los campos `voz`; si cambia un
  texto, `npm run voz` regraba solo esa frase. No hay audio que diga otra cosa que lo escrito.
- **Datos de la demo: sintéticos.** Personas, matrículas y pólizas inventadas. Las fotos son de archivo
  con licencia libre: toda foto nueva entra en `core/fotos_demo.js` con autor, licencia y enlace, sin
  metadatos, y con matrículas y rostros difuminados.
- **Los datos de la persona quedan en su teléfono.** No se agrega un envío a un servidor sin que se
  pida. A la IA en línea no le llegan fotos ni datos de terceros.
- **El motor no toca el DOM**: `core/` no usa `document` ni `window`.
- **El APK publicado corresponde al código.** Si cambia `web/app/`, se corre `npm run android`; el test
  de `tests/entrega.test.js` falla si la landing ofrece una versión vieja.
- Español rioplatense en textos, comentarios y commits.

## Do / Don't

- ✅ `npm run verificar` antes de pushear · ✅ mirar la pantalla que se tocó (el E2E guarda capturas con
  `--capturas`).
- ❌ `git push --force` ni `rm -rf` · ❌ claves o `.env` en el repo · ❌ CDNs externos en la app (tiene
  que andar sin red y el APK no los puede cargar) · ❌ compilar el APK de publicación sin correr los tests.

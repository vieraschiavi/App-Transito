# CLAUDE.md — MV Tránsito

Guía para Claude Code al trabajar en este repo. Leela antes de tocar código.

## Qué es

Web, app Android y app de iPhone para siniestros de tránsito en Uruguay. Vera (la asistente) guía por voz en el lugar,
arma un legajo con evidencia sellada y plazos, y deriva al abogado y al escribano. Detalle en `README.md`.

## Stack

- **JavaScript puro, ES modules, sin framework ni bundler.** `web/app/core/` es el motor (sin DOM, se
  testea con Node); `web/app/js/` es la interfaz. El mismo `web/app/` corre en la web, dentro del APK y dentro de la app de iPhone.
- **Capacitor 9** en `android/` y en `ios/` (appId `uy.mv.transito`). La herramienta de Capacitor pide Node 24;
  la app y los tests, Node 22. iOS se compila solo en macOS (job `ios` del CI, a pedido); ver `docs/IOS.md`.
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
| Voz / video | `npm run voz` · `npm run video` (voz de Azure, o Piper sin red, + ffmpeg + Playwright) |
| APK | `npm run android` (Java 21, SDK de Android, Node 24) |
| Proyecto de iPhone al día | `npm run ios` (Node 24; compilar, en una Mac) |
| Lista de lo que anda sin señal | `npm run precache` (la corren `voz` y `android`) |

## Reglas

- **Lo legal, solo verificado.** Cada entrada de `core/kb.js` lleva su fuente (IMPO u organismo) y los
  teléfonos de `core/directorio.js` salen de la fuente oficial. Si no se pudo verificar, no entra. Al
  tocar una norma o un teléfono se actualiza la fecha de verificación.
- **Ningún teléfono inventado, tampoco en la demo.** Las aseguradoras de la demo son ficticias: sus botones se
  muestran pero no llaman (`simulada`). Con una aseguradora real, el número sale del directorio o de lo que la
  persona cargó de su póliza.
- **Vera orienta, no asesora.** Ninguna respuesta decide el caso: deriva al profesional. Ante riesgo
  de vida, primero 911.
- **Los contactos de los profesionales no van en el código.** Se cargan en `web/app/config.json` o en
  Configuración; sin ellos los botones quedan apagados, no apuntan a un número inventado.
- **La voz es la del guion.** Lo que Vera dice con audio grabado sale de los campos `voz`; si cambia un
  texto, `npm run voz` regraba solo esa frase. No hay audio que diga otra cosa que lo escrito. Una frase
  grabada por una persona (`fuente: locucion`, entra con `npm run voz:importar`) no se pisa con la sintética
  mientras su texto no cambie. Los textos de `voz` van en oraciones cortas, como se habla.
- **Datos de la demo: sintéticos.** Personas, matrículas y pólizas inventadas. Las fotos son de archivo
  con licencia libre: toda foto nueva entra en `core/fotos_demo.js` con autor, licencia y enlace, sin
  metadatos, y con matrículas y rostros difuminados.
- **Los datos de la persona quedan en su teléfono.** No se agrega un envío a un servidor sin que se
  pida. A la IA en línea no le llegan fotos ni datos de terceros.
- **El motor no toca el DOM**: `core/` no usa `document` ni `window`.
- **El APK publicado corresponde al código.** Si cambia `web/app/`, se corre `npm run android`; el test
  de `tests/entrega.test.js` falla si la landing ofrece una versión vieja.
- **Toda pantalla nueva entra al E2E**: al barrido de rutas de la demo y al de 320 px (desborde, nombres
  accesibles, tamaño de lo que se toca).
- **La versión es una sola**: `VERSION` en `core/config.js`, `package.json`, `android/app/build.gradle` y el
  proyecto de iOS (`MARKETING_VERSION`; `CURRENT_PROJECT_VERSION` = `versionCode`).
- **Cada cuenta, su almacenamiento; la demo, el suyo** (se borra al salir). Nada de la demo puede tocar los
  datos de una cuenta: el E2E lo controla.
- Español rioplatense en textos, comentarios y commits.

## Do / Don't

- ✅ `npm run verificar` antes de pushear · ✅ mirar la pantalla que se tocó (el E2E guarda capturas con
  `--capturas`).
- ❌ `git push --force` ni `rm -rf` · ❌ claves o `.env` en el repo · ❌ CDNs externos en la app (tiene
  que andar sin red y el APK no los puede cargar) · ❌ compilar el APK de publicación sin correr los tests.

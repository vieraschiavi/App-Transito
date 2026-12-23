# MV Tránsito

Asistente para siniestros de tránsito en Uruguay: **web, app Android y iPhone**. Vera, la asistente, guía por voz
en el momento del choque, arma un **legajo** con fotos, datos y plazos, y deriva al **abogado**
(Dr. Mateo Pacheco) y al **escribano** (Esc. Maximiliano Piñero) con el caso ordenado.

> Orientación general. No reemplaza el asesoramiento de un profesional: el encuadre de cada caso se
> confirma con el abogado.

## Qué hace

| | |
|---|---|
| **Guía en el lugar** | 11 pasos hablados, adaptados a 11 tipos de siniestro: seguridad, 911, fotos, datos del tercero, testigos, policía, relato. |
| **Legajo** | Cada foto queda con fecha, ubicación y huella SHA-256; el legajo se sella con una huella del conjunto. Se exporta en HTML (para leer o imprimir) y en `.mvt.json` (para que lo abra el profesional). |
| **Vera** | Chat por texto o voz sobre una base de 43 respuestas con su fuente (leyes en IMPO, organismos). Responde sin red y al instante; anota en el legajo los datos que detecta (matrícula, póliza, aseguradora), solo si la persona dice que sí. Ante una urgencia, primero el 911. |
| **Voz** | 64 frases grabadas, en voz rioplatense: suenan sin red y arrancan al instante (vienen decodificadas antes de tocar). Se pueden reemplazar por una locutora (ver «La voz de Vera»). |
| **Plazos** | Denuncia a la aseguradora, respuesta del SOA (30 días hábiles, Ley 18.412), prescripción del SOA (2 años) y de la acción civil (4 años), con fecha límite por legajo. |
| **Profesionales** | Derivación por WhatsApp o mail con el resumen del legajo. Panel del profesional con PIN: importa legajos verificando huellas, cambia estados y deja notas. |
| **Emergencia** | 911, la central de siniestros y el auxilio de la aseguradora del vehículo cargado, aviso con ubicación al contacto de confianza, tarjeta de datos para el otro conductor, mapa de lo que hay cerca y auxilio en ruta (*288). |
| **Vencimientos** | Seguro de cada vehículo y libreta de conducir, con aviso 30 días antes. Plazos y vencimientos se pasan al calendario del teléfono (.ics con recordatorio). |
| **Aviso a la aseguradora** | Redactado con los hechos del legajo, para copiar o enviar. No opina sobre responsabilidades. |
| **Directorio** | Emergencias, organismos y teléfono de siniestros de 12 aseguradoras. |
| **Demo 360°** | 11 legajos de ejemplo, uno por tipo de caso, en distintos estados. Personas y pólizas sintéticas; fotos de archivo reales con su crédito. |

## Estructura

```
web/                    lo que se publica (Vercel sirve esta carpeta)
  index.html            landing
  app/                  la app (PWA) — es también lo que Capacitor empaqueta en el APK
    core/               motor sin DOM: base de conocimiento, guía, legajo, plazos, directorio, demo
    js/                 interfaz: vistas, voz, evidencias, almacenamiento local (IndexedDB)
    audio/              voz de Vera ya grabada (64 frases) + guion y manifiesto
    sw.js, sw-lista.js  copia para usar sin señal (la lista la arma scripts/precache.mjs)
    img/casos/          fotos de archivo de la demo + CREDITOS.md
    video/              video de la landing
  descargas/            APK publicado + su ficha
api/chat.js             Vera en línea (opcional, función serverless)
android/                proyecto Android (Capacitor)
ios/                    proyecto iPhone (Capacitor) — ver docs/IOS.md
docs/                   guía de iPhone y guion para grabar la voz
scripts/                servidor local, E2E, voz, video, íconos, APK
tests/                  tests del motor, de la API y de lo que se publica
```

## Comandos

| Objetivo | Comando |
|---|---|
| Instalar | `npm ci` |
| Abrir en el navegador | `npm run servir` → <http://localhost:8787/> (app en `/app/`) |
| Tests | `npm test` |
| Recorrido de punta a punta en Chromium | `npm run e2e` (`-- --capturas` guarda capturas) |
| **Todo, como el CI** | `npm run verificar` |
| Regrabar la voz que cambió | `npm run voz` |
| Guion para que una persona grabe la voz | `npm run voz:guion` → `docs/guion-locucion.html` |
| Importar esa grabación | `npm run voz:importar -- <carpeta> [--limpiar]` |
| Rearmar la lista de lo que anda sin señal | `npm run precache` |
| Regrabar el video | `npm run video` |
| Armar el APK y publicarlo en la landing | `npm run android` |
| Pasar la app al proyecto de iPhone | `npm run ios` (después, `npx cap open ios` en una Mac) |

El E2E y el video usan Playwright; la voz usa ffmpeg y la voz neural uruguaya de Azure
(`es-UY-ValentinaNeural`: la clave del recurso de Voz en `AZURE_SPEECH_KEY` y su región en
`AZURE_SPEECH_REGION`, `eastus` si no se indica; el plan gratis F0 alcanza de sobra). Sin red ni clave,
`MVT_VOZ_MOTOR=piper` usa Piper (`pip install piper-tts`, voz `es_AR-daniela-high`, `PIPER_VOICES_DIR`
apuntando a su carpeta). Son herramientas de generación: la app no depende de ninguna.

**Si cambiás algo en `web/app/`, corré `npm run android`**: un test compara la huella de la app con
la del APK publicado y falla si la landing quedó ofreciendo una versión vieja. `npm run android` y
`npm run voz` ya rearman la lista de lo que se guarda para usar sin señal; si tocás otra cosa de la app,
`npm run precache` (otro test avisa si quedó vieja).

## La voz de Vera

Lo que Vera dice con audio sale de los campos `voz` del guion (`web/app/core/`): **no hay audio que diga otra
cosa que lo escrito**. `npm run voz` regraba solo las frases cuyo texto cambió.

- **Voz sintética** (la de hoy): la voz neural uruguaya de Azure, Valentina, apenas más pausada que una charla
  (la escucha alguien que acaba de chocar), sin silencio al principio y con el volumen parejo. Reemplazó a
  Piper (`es_AR-daniela-high`) porque se notaba que era IA; cambiar de motor regraba todas las frases
  sintéticas. Los textos están escritos en oraciones cortas, como se habla.
- **Sin espera**: las frases que vienen después (el paso siguiente de la guía, las respuestas sugeridas) se
  bajan y se decodifican antes de que la persona toque. Si el navegador no deja, suena el archivo; si no hay
  archivo, la voz del sistema.
- **Locutora**: una voz grabada por una persona suena más natural que cualquier síntesis. `npm run voz:guion`
  arma `docs/guion-locucion.html` (cada frase con su nombre de archivo, cómo pronunciar las siglas y
  consejos de grabación); se graba cada frase como `<nombre>.wav` (o m4a, mp3) y `npm run voz:importar --
  <carpeta>` la recorta, la empareja de volumen y la anota como `locucion`. **`npm run voz` no pisa una frase
  grabada por una persona** mientras su texto no cambie; si el texto cambia, avisa que hay que regrabarla.

## Configuración

Todo lo que es de cada instalación vive en `web/app/config.json` (y se puede cambiar por dispositivo en
**Más → Configuración**):

| Clave | Para qué |
|---|---|
| `abogado`, `escribano` | Nombre, WhatsApp, mail, matrícula y horario. **Sin WhatsApp ni mail, los botones de derivación quedan apagados** y la app avisa qué falta. |
| `googleClientId` | ID de cliente OAuth de Google. Con él, el ingreso usa el botón oficial de Google; sin él, la cuenta se crea con un Gmail que no se verifica. |
| `iaActiva` | `true` para que Vera consulte la IA en línea cuando su base no tiene la respuesta. |
| `iaEndpoint` | Dirección de `api/chat.js`. En el APK tiene que ser absoluta (`https://tu-dominio/api/chat`). |

Los datos de cada persona (celular, contacto de confianza, vencimiento de la libreta, emergencia médica) y los teléfonos
propios de una póliza se cargan en **Mis datos** y **Mis vehículos**, y quedan en el dispositivo.

Variables de entorno del servidor (solo para la IA en línea): `ANTHROPIC_API_KEY` y, opcionales,
`MVT_ORIGENES` (orígenes extra permitidos, separados por coma) y `MVT_IA_TOPE_DIARIO` (consultas por día,
600 si no se indica). La clave nunca viaja a la app.

## Dónde quedan los datos

En el teléfono de cada persona (IndexedDB). No hay servidor de datos en esta versión: el legajo llega
al profesional cuando la persona lo envía o lo exporta, y el profesional lo importa en su panel.

Cada cuenta del mismo teléfono tiene su propio almacenamiento, y la demo usa uno aparte que se borra al
salir: probar la demo no toca los legajos de nadie. La configuración del equipo (contactos de los
profesionales, IA) es una sola para todas las cuentas.

Lo único que puede salir a un servidor es una consulta a la IA en línea, si está activada: viaja la
pregunta, el tipo de caso y hasta cuatro respuestas anteriores de la base de Vera. Si la pregunta trae una
matrícula, un teléfono, una cédula, un mail o un número de póliza, no se consulta. Nunca viajan fotos ni
datos de terceros. El servidor acepta solo pedidos de los orígenes permitidos, con un tope por persona y
un tope diario (`MVT_IA_TOPE_DIARIO`).

## Publicar

- **Web**: Vercel, con `vercel.json` (publica `web/`, función en `api/`, cabeceras de seguridad).
- **Android**: `npm run android` deja `web/descargas/mv-transito.apk`. Sale firmado con la clave de
  depuración de la máquina que lo compila: sirve para instalar y probar. Para Google Play, o para
  actualizar sin desinstalar, hace falta una clave de firma propia.
- **iPhone**: hoy, desde Safari con «Agregar a pantalla de inicio» (la landing lo explica y en un iPhone no
  ofrece el APK). La app nativa está en `ios/`; compilarla y firmarla necesita una Mac y una cuenta de
  Apple: los pasos, en [`docs/IOS.md`](docs/IOS.md). El CI la compila para el simulador a pedido.

La versión es una sola: `VERSION` en `web/app/core/config.js`, `package.json`, `android/app/build.gradle`
y el proyecto de iOS. Un test falla si se desfasan.

## Fuentes y vigencia

La base de conocimiento cita su fuente en cada respuesta y lleva la fecha de la última verificación
(`FECHA_VERIFICACION` en `web/app/core/kb.js`); el directorio, la suya (`FECHA_DIRECTORIO`). Las normas
y los teléfonos cambian: antes de cada publicación se revisan y se actualiza la fecha.

Las fotos de la demo son de Wikimedia Commons, con licencia libre; autor, licencia y enlace al original
están en `web/app/img/casos/CREDITOS.md` y se muestran en la app y en la landing.

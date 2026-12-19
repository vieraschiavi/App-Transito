# MV Tránsito

Asistente para siniestros de tránsito en Uruguay: **web + app Android**. Vera, la asistente, guía por voz
en el momento del choque, arma un **legajo** con fotos, datos y plazos, y deriva al **abogado**
(Dr. Mateo Pacheco) y al **escribano** (Esc. Maximiliano Piñero) con el caso ordenado.

> Orientación general. No reemplaza el asesoramiento de un profesional: el encuadre de cada caso se
> confirma con el abogado.

## Qué hace

| | |
|---|---|
| **Guía en el lugar** | 11 pasos hablados, adaptados a 11 tipos de siniestro: seguridad, 911, fotos, datos del tercero, testigos, policía, relato. |
| **Legajo** | Cada foto queda con fecha, ubicación y huella SHA-256; el legajo se sella con una huella del conjunto. Se exporta en HTML (para leer o imprimir) y en `.mvt.json` (para que lo abra el profesional). |
| **Vera** | Chat por texto o voz sobre una base de 42 respuestas con su fuente (leyes en IMPO, organismos). Responde sin red y al instante; anota en el legajo los datos que detecta (matrícula, póliza, aseguradora). |
| **Plazos** | Denuncia a la aseguradora, respuesta del SOA (30 días hábiles, Ley 18.412), prescripción del SOA (2 años) y de la acción civil (4 años), con fecha límite por legajo. |
| **Profesionales** | Derivación por WhatsApp o mail con el resumen del legajo. Panel del profesional con PIN: importa legajos verificando huellas, cambia estados y deja notas. |
| **Directorio** | Emergencias, organismos y teléfono de siniestros de 12 aseguradoras. |
| **Demo 360°** | 11 legajos de ejemplo, uno por tipo de caso, en distintos estados. Personas y pólizas sintéticas; fotos de archivo reales con su crédito. |

## Estructura

```
web/                    lo que se publica (Vercel sirve esta carpeta)
  index.html            landing
  app/                  la app (PWA) — es también lo que Capacitor empaqueta en el APK
    core/               motor sin DOM: base de conocimiento, guía, legajo, plazos, directorio, demo
    js/                 interfaz: vistas, voz, evidencias, almacenamiento local (IndexedDB)
    audio/              voz de Vera ya grabada (62 frases) + guion y manifiesto
    img/casos/          fotos de archivo de la demo + CREDITOS.md
    video/              video de la landing
  descargas/            APK publicado + su ficha
api/chat.js             Vera en línea (opcional, función serverless)
android/                proyecto Android (Capacitor)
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
| Regrabar el video | `npm run video` |
| Armar el APK y publicarlo en la landing | `npm run android` |

El E2E y el video usan Playwright; la voz usa Piper (`pip install piper-tts`, voz `es_AR-daniela-high`,
`PIPER_VOICES_DIR` apuntando a su carpeta) y ffmpeg. Son herramientas de generación: la app no depende
de ninguna.

**Si cambiás algo en `web/app/`, corré `npm run android`**: un test compara la huella de la app con
la del APK publicado y falla si la landing quedó ofreciendo una versión vieja.

## Configuración

Todo lo que es de cada instalación vive en `web/app/config.json` (y se puede cambiar por dispositivo en
**Más → Configuración**):

| Clave | Para qué |
|---|---|
| `abogado`, `escribano` | Nombre, WhatsApp, mail, matrícula y horario. **Sin WhatsApp ni mail, los botones de derivación quedan apagados** y la app avisa qué falta. |
| `googleClientId` | ID de cliente OAuth de Google. Con él, el ingreso usa el botón oficial de Google; sin él, la cuenta se crea con un Gmail que no se verifica. |
| `iaActiva` | `true` para que Vera consulte la IA en línea cuando su base no tiene la respuesta. |
| `iaEndpoint` | Dirección de `api/chat.js`. En el APK tiene que ser absoluta (`https://tu-dominio/api/chat`). |

Variables de entorno del servidor (solo para la IA en línea): `ANTHROPIC_API_KEY` y, opcional,
`MVT_ORIGENES` (orígenes extra permitidos, separados por coma). La clave nunca viaja a la app.

## Dónde quedan los datos

En el teléfono de cada persona (IndexedDB). No hay servidor de datos en esta versión: el legajo llega
al profesional cuando la persona lo envía o lo exporta, y el profesional lo importa en su panel. Lo
único que puede salir a un servidor es una consulta a la IA en línea, si está activada: viaja la
pregunta, el tipo de caso y hasta seis mensajes anteriores; nunca fotos ni datos de terceros.

## Publicar

- **Web**: Vercel, con `vercel.json` (publica `web/`, función en `api/`, cabeceras de seguridad).
- **Android**: `npm run android` deja `web/descargas/mv-transito.apk`. Sale firmado con la clave de
  depuración de la máquina que lo compila: sirve para instalar y probar. Para Google Play, o para
  actualizar sin desinstalar, hace falta una clave de firma propia.

## Fuentes y vigencia

La base de conocimiento cita su fuente en cada respuesta y lleva la fecha de la última verificación
(`FECHA_VERIFICACION` en `web/app/core/kb.js`); el directorio, la suya (`FECHA_DIRECTORIO`). Las normas
y los teléfonos cambian: antes de cada publicación se revisan y se actualiza la fecha.

Las fotos de la demo son de Wikimedia Commons, con licencia libre; autor, licencia y enlace al original
están en `web/app/img/casos/CREDITOS.md` y se muestran en la app y en la landing.

# MV Tránsito en iPhone

Hay dos caminos. El primero ya funciona; el segundo es la app nativa para la App Store y necesita una Mac y una
cuenta de Apple.

## 1. Hoy: agregarla a la pantalla de inicio desde Safari

No hace falta compilar nada. Es la misma app que corre en la web y dentro del APK.

1. Abrir `https://<tu-dominio>/app/` **en Safari** (Chrome en iPhone no ofrece «Agregar a pantalla de inicio»
   con pantalla completa).
2. Tocar **Compartir** (el cuadrado con la flecha hacia arriba).
3. Elegir **Agregar a pantalla de inicio**.

Queda el escudo de MV Tránsito entre las apps. Abre a pantalla completa, respeta la muesca y la barra de inicio
(`viewport-fit=cover` y `env(safe-area-inset-*)` en el CSS) y funciona sin señal después de la primera vez: el
service worker guarda la app y las 64 frases de Vera.

Qué cambia contra la app nativa:

| | Desde Safari | App nativa |
|---|---|---|
| Guía, legajo, plazos, Vera, demo | Sí | Sí |
| Voz de Vera grabada | Sí (suena aunque el iPhone esté en silencio: `navigator.audioSession = 'playback'`) | Sí |
| Fotos con la cámara y ubicación | Sí, con el permiso de Safari | Sí, con los textos de permiso propios |
| Dictado en Vera y en el relato | Si Safari ofrece reconocimiento de voz; si no, el botón del micrófono no aparece y se usa el dictado del teclado | Igual |
| Acceso rápido «Llamar al 911» al mantener apretado el ícono | No | Sí |
| Datos | En Safari, separados de los de otra app | En la app |

**Ojo con los datos:** si alguien usó la app en Safari y después la agrega a la pantalla de inicio (o instala la
nativa), iOS guarda los datos por separado. El legajo se pasa con **Exportar** (`.mvt.json`) e **Importar**.

## 2. La app nativa (Capacitor)

El proyecto está en `ios/` (Capacitor 9, Swift Package Manager, sin CocoaPods).

Lo que ya trae:

- Identificador `uy.mv.transito`, nombre «MV Tránsito», solo iPhone, solo vertical, iOS 16 o más nuevo.
- Versión `0.2.0` (`MARKETING_VERSION`) y número de compilación igual al `versionCode` de Android
  (`CURRENT_PROJECT_VERSION`). Un test (`tests/entrega.test.js`) falla si se desfasan.
- Textos de permiso en `ios/App/App/Info.plist`: cámara, fotos (leer y guardar), ubicación mientras se usa,
  micrófono y reconocimiento de voz. Apple rechaza una app que pide un permiso sin explicar para qué.
- Acceso rápido **Llamar al 911** (mantener apretado el ícono): `UIApplicationShortcutItems` en `Info.plist`
  y `AccesoRapido` en `SceneDelegate.swift`. iOS pide confirmar antes de llamar.
- Ícono de 1024 × 1024 sin transparencia y pantalla de inicio con la marca (`npm run iconos:ios`, que también
  deja el ícono de la web en `web/app/img/apple-touch-icon.png`).

### Lo que no se pudo hacer desde acá

El proyecto se generó y se sincronizó en Linux, pero **no se compiló**: Xcode solo corre en macOS. El CI tiene
un job que lo compila para el simulador (ver abajo). Tampoco está firmado: firmar requiere una cuenta del
Apple Developer Program.

### Compilar y probar en una Mac

Requisitos: macOS con **Xcode 15 o más nuevo** (el paquete usa Swift tools 5.9), Node 22 para la app y
**Node 24 para la herramienta de Capacitor**.

```bash
npm ci
npm run ios                    # lista de lo que se guarda sin señal + copia web/app/ al proyecto (con Node 24)
npx cap open ios               # abre Xcode
```

En Xcode:

1. Proyecto **App** → target **App** → **Signing & Capabilities** → elegir el **Team**.
   Con un Apple ID gratis alcanza para instalarla en un iPhone propio (el permiso vence a los 7 días).
2. Enchufar el iPhone, elegirlo arriba y tocar **Run** (▶).
3. La primera vez el iPhone pide confiar en el desarrollador: **Ajustes → General → VPN y gestión de dispositivos**.

Cada vez que cambia `web/app/`, repetir `npm run ios` antes de compilar.

### Compilarla en el CI sin Mac

**Actions → CI → Run workflow**, con la casilla **ios** marcada. Corre en `macos-15`, compila para el simulador
sin firmar y deja `mv-transito-ios-simulador` (la `App.app`) como artefacto. Sirve para saber que compila y para
abrirla en un simulador; **no se puede instalar en un iPhone** (no está firmada).

### Publicar en la App Store

1. Inscribirse en el **Apple Developer Program** (pago anual de Apple; confirmar el precio al inscribirse).
2. En **App Store Connect**, crear la app con el identificador `uy.mv.transito`.
3. En Xcode: **Product → Archive** y **Distribute App → App Store Connect**. Primero va a **TestFlight**, donde
   se prueba con hasta 10.000 personas por invitación.
4. Completar la ficha:
   - **Privacidad**: los datos quedan en el teléfono; no hay servidor de datos. Si se activa la IA en línea, sale
     la pregunta y el tipo de caso (nunca fotos ni datos de terceros). La política de privacidad tiene que estar
     en una URL pública: se puede publicar el texto de **Más → Privacidad**.
   - **Notas para la revisión**: explicar el **modo demo** (botón «Probar la demo», sin cuenta) para que el
     revisor recorra todo sin datos reales.
   - Capturas de iPhone de 6,9" y 6,5" (el E2E las saca con `npm run e2e -- --capturas`, a otro tamaño).
5. Enviar a revisión.

**Riesgo a tener en cuenta:** Apple rechaza apps que son «un sitio web en un envoltorio» (pauta 4.2,
funcionalidad mínima). Esta app funciona sin señal, usa cámara, ubicación, compartir archivos y el acceso rápido
al 911, y no depende de ningún sitio; aun así, la decisión es del revisor.

### Versión

Es una sola en todo el repo: `VERSION` en `web/app/core/config.js`, `package.json`, `android/app/build.gradle`
(`versionName` y `versionCode`) y el proyecto de iOS (`MARKETING_VERSION` y `CURRENT_PROJECT_VERSION`). Al subir
de versión se cambian todos juntos; el test de entrega lo controla.

# 🚀 Publicar BailaNow en Google Play — Checklist

> Marca cada casilla. Lo que lleva ✅ ya está hecho en el proyecto.

## Cómo funciona esta app en Android (léelo antes que nada)

La web **se empaqueta dentro del APK**. `capacitor.config.ts` no tiene `server.url`:
los ficheros de `dist/` viajan en el paquete y la app los sirve en local. Supabase es el
único backend externo.

**Consecuencia que hay que tener clara: subir cambios a bailanow.com NO actualiza la app.**
Cada cambio que quieras ver en el móvil exige un AAB nuevo, con el `versionCode` subido, y
pasar otra vez por la revisión de Play. Si algún día quieres que se actualice sola, hay que
restaurar el bloque `server.url` en `capacitor.config.ts` — y entonces la app deja de
funcionar sin conexión.

## 0) Antes de empezar
- [ ] Cuenta de **Google Play Console** → https://play.google.com/console (pago único 25 USD + verificación de identidad).
- [ ] Decidir tipo de cuenta: **Personal** (obliga a una prueba cerrada con 12+ testers durante 14 días antes de poder ir a producción) o **Organización/Empresa** (sin ese requisito; recomendado si puedes).
- [ ] **Google Play Billing: hoy NO hace falta integrarlo.** Desde el 29/12/2026 la app
      nativa **no ofrece ninguna forma de pago** (`src/lib/plataforma.ts`): los seis
      botones de compra se sustituyen por un aviso que dice que el plan se gestiona en
      la web. Google permite dar acceso a lo comprado **fuera** de la app; lo que regula
      es **enlazar al pago desde dentro**, que es lo que se ha quitado.
      **Cuidado con la cifra**: aquí se decía «15% de comisión» y eso ya no se puede
      afirmar. Las reglas cambiaron el 30/06/2026 para EEUU, Reino Unido y el EEE
      —España incluida— y las fuentes de terceros se contradicen entre sí sobre tarifas,
      programas de inscripción y obligaciones de informar. **Si algún día se quiere
      vender dentro de la app, hay que mirar las páginas oficiales de Play Console
      antes, no un blog ni esta línea.**

## 1) Nivel de API — requisito que rechaza la subida ✅ resuelto
Google Play exige **API 36 (Android 16)** para apps nuevas y actualizaciones desde el
31/08/2026. El proyecto está en **Capacitor 8**, que fija `compileSdk`/`targetSdk` **36**,
`minSdk` **24** (Android 7+), **Java 21**, AGP 8.13.0 y Gradle 8.14.3.

No cambies estos números a mano: Capacitor sólo soporta el SDK de su versión. Para subir de
SDK se sube de versión de Capacitor (`npx cap migrate`).

## 2) La clave de firma, de principio a fin (una sola vez en la vida de la app)

Esta es la parte que no puede hacer Claude y la única que bloquea todo lo demás.

### Por qué no te la genero yo

Esa clave **es la identidad de tu app en Play para siempre**. Quien la tenga
puede publicar actualizaciones en tu nombre. Este repositorio es **público** y
los artefactos de una ejecución de GitHub Actions son descargables, así que la
clave no debe nacer aquí, ni pasar por un chat, ni quedar en un registro.
Nace en tu ordenador y de ahí no sale más que cifrada.

### Atajo: un solo comando en vez de los ocho pasos

```powershell
powershell -ExecutionPolicy Bypass -File scripts\crear-keystore.ps1
```

`scripts/crear-keystore.ps1` hace todo lo de abajo: comprueba Java, **se niega a
pisar un keystore que ya exista** (el único error aquí que no tiene arreglo),
genera una contraseña de 28 caracteres, crea el keystore sin las siete preguntas
interactivas, lo verifica, deja el base64 en el portapapeles y abre la página de
GitHub donde se pega.

Los pasos manuales se mantienen abajo como referencia, y porque conviene
entender qué hace el script antes de ejecutarlo.

> **Ojo con un detalle de los pasos manuales**: aquí abajo el fichero se llama
> `bailanow-upload.keystore` y el workflow lo restaura como
> `bailanow-release.keystore`, que es lo que lee `android/app/build.gradle`. No
> rompe nada —lo único que viaja a GitHub es el base64, y el workflow le pone su
> propio nombre al escribirlo— pero el script usa ya el nombre definitivo para
> no tener dos nombres rondando.

### Paso 1 — Comprobar que tienes Java

`keytool` viene con Java. En PowerShell:

```powershell
keytool -help
```

Si dice que no se reconoce el comando, instala **Temurin JDK** desde
https://adoptium.net, cierra PowerShell y vuelve a abrirlo.

### Paso 2 — Generar el keystore

Colócate en una carpeta que **no sea** la del repositorio (por ejemplo
`Documentos\BailaNow-claves`) y ejecuta:

```powershell
keytool -genkeypair -v `
  -keystore bailanow-upload.keystore -storetype PKCS12 `
  -alias bailanow -keyalg RSA -keysize 4096 -validity 10000 `
  -dname "CN=BailaNow, OU=BailaNow, O=BailaNow, L=Madrid, C=ES"
```

- **El alias tiene que ser exactamente `bailanow`.** Está fijado en
  `android-release.yml` y en `android/app/build.gradle`. Si pones otro, la firma
  falla y el error no dirá que el alias es el problema.
- **`-validity 10000`** son unos 27 años. Play exige que la clave caduque
  después del 22 de octubre de 2033; con 10000 días vas sobrado.
- **PKCS12 pide la contraseña una sola vez** porque usa la misma para el almacén
  y para la clave. Eso es lo correcto aquí: el workflow pasa el mismo secreto a
  `KEYSTORE_PASSWORD` y a `KEY_PASSWORD`.

### Paso 3 — La contraseña

- Larga y generada, no inventada de cabeza.
- **Va a tu gestor de contraseñas**, en la misma entrada que el fichero.
- **No la escribas** en el repositorio, en un issue, en un chat ni en un correo.
- Si la pierdes **no hay forma de recuperarla**: el fichero es inútil sin ella.

### Paso 4 — Custodia, que es donde falla la gente

Haz **dos copias** del fichero `bailanow-upload.keystore`, en sitios distintos:

1. Tu gestor de contraseñas, si admite adjuntos (1Password, Bitwarden sí).
2. Un disco externo o un almacenamiento cifrado que no sea el portátil.

**Nunca** en el repositorio. Ya pasó una vez: hubo un `android/keystore.enc`
subido junto a una contraseña en claro en la documentación, y encima la
contraseña ni siquiera descifraba el fichero.

Comprueba que la copia sirve antes de fiarte de ella:

```powershell
keytool -list -v -keystore bailanow-upload.keystore -alias bailanow
```

Tiene que imprimir el certificado y sus huellas SHA-1 y SHA-256.

### Paso 5 — Convertirla a base64 y ponerla en GitHub

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("bailanow-upload.keystore")) | Set-Clipboard
```

Queda en el portapapeles, en una sola línea. (En Linux sería `base64 -w0`, que
**no existe** en PowerShell; en macOS, `base64 -i fichero | tr -d '\n'`.)

GitHub → repositorio → **Settings → Secrets and variables → Actions → New
repository secret**, dos veces:

| Nombre del secreto | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | lo que acabas de copiar, una sola línea |
| `ANDROID_KEYSTORE_PASSWORD` | la contraseña del paso 3 |

Los `VITE_*` **no hacen falta**: `src/lib/supabase.ts` trae la configuración
pública de respaldo y la app compila y conecta sin ellos.

### Paso 6 — Generar el AAB

**Actions → «Android Release (AAB + APK firmados)» → Run workflow**:

- `versionCode`: **1** la primera vez. Después, siempre mayor que el último
  subido — Play rechaza un AAB con un `versionCode` repetido.
- `versionName`: **1.0**

Descarga `app-release.aab` de *Artifacts*.

> **Lo que ya está probado y lo que no.** `android-release.yml` tiene **0
> ejecuciones**: sin los secretos aborta en el primer paso. Pero su camino
> completo sí está probado por `android-firma-prueba.yml`, que lo recorre con
> una clave desechable creada dentro del runner y borrada al acabar: 4
> ejecuciones, la última en verde. Quedó demostrado que `bundleRelease`
> funciona, que `build.gradle` lee las variables de firma, que `-PversionCode` y
> `-PversionName` llegan de verdad (salieron 99 y `0.0.0-prueba`) y que el AAB
> sale firmado, comprobado por dos vías distintas: `unzip | grep .RSA` y
> `jarsigner -verify`.
>
> **Lo único que cambia el día de publicar es de dónde sale el keystore.**

### Paso 7 — Play App Signing

Al subir el primer AAB, Play Console te pedirá aceptar **Play App Signing**.
**Acéptalo.** A partir de ahí:

- **Google guarda la clave de firma de la app** (la que de verdad firma lo que
  se instala en los móviles) y la custodia él.
- **La tuya pasa a ser la clave de SUBIDA**: solo sirve para demostrarle a Play
  que el AAB lo mandas tú.
- **Si pierdes la de subida, no pierdes la app**: pides a Google un
  restablecimiento de la clave de subida y sigues publicando. Sin Play App
  Signing, perder la clave significa **no poder actualizar nunca más** y tener
  que publicar la app de cero, con otra ficha y sin tus usuarios.

Por eso la clave que acabas de crear es importante pero **no es irremplazable**:
la irremplazable la guarda Google.

### Paso 8 — Para cada actualización

Sube siempre el `versionCode`. Ejecutas el mismo workflow con el número
siguiente, descargas el AAB y lo subes. **Recuerda que la web viaja dentro del
APK**: un cambio fusionado a `master` está en bailanow.com al instante, pero no
llega a la app hasta que generas un AAB nuevo y pasa otra revisión.

## 3) Generar el AAB firmado (en la nube) ✅ preparado
- [ ] Pestaña **Actions → "Android Release (AAB + APK firmados)" → Run workflow**.
- [ ] Rellena **versionCode** con un entero **mayor que el de la última subida a Play**
      (la primera vez vale `1`) y **versionName** con lo que quieres que vea la gente (`1.0`).
- [ ] Descarga **`app-release.aab`** desde *Artifacts*.

El workflow comprueba por su cuenta que el AAB sale firmado y falla si no.

> Para instalar en tu móvil sin pasar por Play, usa el otro workflow,
> **"Build Android App"**, que deja una APK descargable.

## 4) Crear la app en Play Console
- [ ] **Crear app**: nombre `BailaNow: Baila con IA`, idioma Español, App, Gratis.
- [ ] Aceptar declaraciones.

## 5) Ficha de Play Store (textos en `PLAY-STORE-LISTING.md`) ✅
- [ ] Nombre, descripción breve y completa (copiar/pegar).
- [ ] Subir **icono** `store-assets/icon-512.png` ✅
- [ ] Subir **gráfico destacado** `store-assets/feature-1024x500.png` ✅
- [ ] Subir **capturas** (2–8): `store-assets/capturas/*.png` ✅ — son pantallas reales de la app.
      Google exige que las capturas representen la app de verdad; no uses montajes.

## 6) Contenido de la app (cuestionarios obligatorios)
- [ ] **Política de privacidad**: `https://www.bailanow.com/legal/privacidad` ✅ (con `www`,
      que es el host principal desde el 28/12/2026)
- [ ] **Seguridad de los datos** → **rellénalo con la tabla de `ENVIAR-A-PLAY.md`**, que
      está comprobada campo a campo contra el código. **No lo contestes de memoria.**
      Lo esencial, y los dos puntos donde es fácil mentir sin querer:
  - **Vídeo y audio SÍ se suben.** Esta línea decía *«cámara/micro se procesan en el
        dispositivo, NO se sube vídeo»* y **era falsa**: `MoveRecorder` graba con
        `audio: true` y sube el fichero a `choreo-moves`
        (`MoveRecorder.tsx:168`). Es cierto que `DanceStage` y `DanceSyncCamera`
        analizan en el dispositivo con `audio: false`, pero basta un camino que suba
        para que la respuesta sea «sí». **Si declaras que no subes vídeo y lo subes,
        te retiran la app.** Los vídeos son privados (bucket cerrado, solo su dueño).
  - **Ubicación: se ACCEDE, no se RECOPILA.** La app lee el GPS en `/cerca`, el
        mapa y el Home, pero la posición **nunca sale del dispositivo**: va a estado
        de React y solo se usa en el cliente para ordenar por distancia. Para Google
        «recopilar» es que el dato salga del dispositivo, así que va como **«no se
        recopila»**; lo recopilado es la **ciudad**, que es aproximada y pública.
  - Email y nombre para la cuenta y el perfil · cifrado en tránsito · no se venden
        datos · el pago no lo toca la app (Stripe/PayPal).
- [ ] **Clasificación de contenido**.
- [ ] **Público objetivo y contenido**.
- [ ] **Anuncios**: hoy **No**. Si algún día se activa AdMob, hay que cambiarlo aquí, añadir el
      SDK **UMP de consentimiento** (obligatorio en España) y excluir a los suscriptores: los
      tres planes prometen "Sin anuncios".
- [ ] **Permisos**. Son **seis**, no dos. La tabla con la justificación de cada uno está
      en `ENVIAR-A-PLAY.md`:
  - `CAMERA` y `RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`): clases interactivas y
        escáner QR de la barra (`DanceStage`, `DanceStudio`, `DanceSyncCamera`,
        `MoveRecorder`, `BarraEscanerPanel`).
  - `ACCESS_COARSE_LOCATION` y `ACCESS_FINE_LOCATION`: mostrar locales, eventos y
        artistas cerca del usuario (`/cerca`, mapa, Home). **Añadidos el 29/12/2026**:
        no estaban, y sin ellos esa función estaba **muerta en la app**, en silencio.
        La precisa está solo porque sin ella no arranca en Android 7-11; el motivo
        exacto está escrito en el `AndroidManifest.xml`.
  - `INTERNET`: todo.

## 7) Versión (release)
- [ ] **Pruebas internas** primero: subir `app-release.aab`, añadirte como tester, instalar y probar.
- [ ] Aceptar **Play App Signing** (tu keystore queda como *clave de subida*).
- [ ] (Cuenta personal) Configurar **prueba cerrada**: 12+ testers, 14 días seguidos.

## 8) Producción

> **Si tu cuenta es personal** (lo es), antes de producción hay que pasar por
> una prueba cerrada de **12 testers durante 14 días seguidos**. No es un
> trámite: tiene tres trampas que no se ven venir, una de ellas que hay que
> **resumir los comentarios** de los testers para que te den producción. El
> guion completo, con el mensaje listo para mandarles, está en
> **`PRUEBA-CERRADA.md`**.

- [ ] Promover la versión probada a **Producción**.
- [ ] **Enviar a revisión** (de horas a varios días).
- [ ] ¡Publicada! 🎉

---

## 🔐 Guarda fuera del PC
- El fichero `bailanow-upload.keystore` y su contraseña, en un gestor de contraseñas.
- **Nunca** en el repositorio, ni cifrado: este repo es público.

## 🔁 Para cada actualización
1. Fusiona los cambios a `master`.
2. Lanza **"Android Release"** con un `versionCode` **mayor** que el anterior.
3. Sube el AAB a Play y envía a revisión.

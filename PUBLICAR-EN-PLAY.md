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

## 2) Secretos de firma (una sola vez)
La clave de firma **no está en el repositorio** y no debe volver a estarlo: este repo es
público. Vive en los secretos de GitHub.

En GitHub → **Settings → Secrets and variables → Actions → New repository secret**:
- [ ] `ANDROID_KEYSTORE_BASE64` → el keystore en base64
- [ ] `ANDROID_KEYSTORE_PASSWORD` → su contraseña
- [ ] `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
- [ ] `VITE_STRIPE_PUBLISHABLE_KEY`, `VITE_PAYPAL_CLIENT_ID`, `VITE_CARTO_KEY` (opcionales; si faltan, se compila igual)

El alias de la clave es `bailanow` y está fijado en los workflows.

### Generar un keystore nuevo (si lo pierdes o quieres rotarlo)
```bash
keytool -genkeypair -v \
  -keystore bailanow-upload.keystore -storetype PKCS12 \
  -alias bailanow -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=BailaNow, OU=BailaNow, O=BailaNow, L=Madrid, C=ES"
base64 -w0 bailanow-upload.keystore   # pega esto en ANDROID_KEYSTORE_BASE64
```
Con **Play App Signing** esto es sólo la *clave de subida*: la clave final la guarda Google.
Si pierdes la de subida, puedes pedirle a Google que te la resetee — no pierdes la app.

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
- [ ] **Seguridad de los datos**: cámara/micro se procesan en el dispositivo, NO se sube vídeo; email/nombre para login y ranking; cifrado en tránsito; no se venden datos.
- [ ] **Clasificación de contenido**.
- [ ] **Público objetivo y contenido**.
- [ ] **Anuncios**: hoy **No**. Si algún día se activa AdMob, hay que cambiarlo aquí, añadir el
      SDK **UMP de consentimiento** (obligatorio en España) y excluir a los suscriptores: los
      tres planes prometen "Sin anuncios".
- [ ] **Permisos** cámara y micrófono: justificados por las clases de baile interactivas
      (`DanceStudio`, `MoveRecorder`, `DanceSyncCamera`).

## 7) Versión (release)
- [ ] **Pruebas internas** primero: subir `app-release.aab`, añadirte como tester, instalar y probar.
- [ ] Aceptar **Play App Signing** (tu keystore queda como *clave de subida*).
- [ ] (Cuenta personal) Configurar **prueba cerrada**: 12+ testers, 14 días seguidos.

## 8) Producción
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

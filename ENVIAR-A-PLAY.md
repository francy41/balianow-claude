# Enviar BailaNow a Google Play — todo lo que hace falta

Comprobado el 26/12/2026 contra el código y la base de datos reales, no de memoria.

`PUBLICAR-EN-PLAY.md` es la lista de pasos. Este documento es lo que faltaba:
las respuestas exactas de los dos cuestionarios y lo que hay que arreglar antes.

---

## Lo que solo puedes hacer tú (3 cosas)

### 1. Crear la clave de firma — en TU ordenador, no aquí

No te la genero yo a propósito. Esa clave es la identidad de tu app en Play para
siempre: si se filtra, cualquiera puede publicar actualizaciones en tu nombre.
Tiene que nacer en tu máquina y no pasar por ningún sitio intermedio.

```bash
keytool -genkeypair -v \
  -keystore bailanow-upload.keystore -storetype PKCS12 \
  -alias bailanow -keyalg RSA -keysize 4096 -validity 10000 \
  -dname "CN=BailaNow, OU=BailaNow, O=BailaNow, L=Madrid, C=ES"
```

Te pedirá una contraseña. Invéntate una larga y **guárdala en tu gestor de
contraseñas junto con el fichero**, fuera del ordenador.

El alias tiene que ser exactamente `bailanow`: está fijado en los workflows.

Luego conviértela a base64:

```bash
base64 -w0 bailanow-upload.keystore          # Linux
base64 -i bailanow-upload.keystore | tr -d '\n'   # macOS
```

En PowerShell:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("bailanow-upload.keystore")) | Set-Clipboard
```

### 2. Poner los dos secretos en GitHub

GitHub → repositorio → **Settings → Secrets and variables → Actions → New repository secret**

| Nombre | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | el texto base64 del paso anterior, de una sola línea |
| `ANDROID_KEYSTORE_PASSWORD` | la contraseña que pusiste |

Nada más. Los `VITE_*` son opcionales: `src/lib/supabase.ts` trae URL y anon key
de respaldo, así que compila sin ellos.

**No los pegues en un chat, ni aquí, ni en un issue.** Este repositorio es público.

### 3. Las capturas de catálogo

Hay **6** capturas reales en `store-assets/capturas/` (actualizado el
30/12/2026: portada, la rejilla de las 9 secciones con TV y FM, el menú lateral
desplegado, membresías, planes y únete). Play pide mínimo 2 y el listón de las
recomendaciones editoriales son 4, así que **se cumplen los dos**. Todas
1080×1920 y PNG de 24 bits sin alfa, comprobado. Si quieres más (locales,
eventos, el muro con contenido), tienen que
salir de tu móvil con la app instalada: necesitan datos reales y aquí no hay
forma de generarlas sin montar un decorado, que es justo lo que Google rechaza.

---

## Generar el AAB

Pestaña **Actions → "Android Release (AAB + APK firmados)" → Run workflow**:

- `versionCode`: **1** la primera vez. Después, siempre mayor que la última subida.
- `versionName`: **1.0**

Descarga `app-release.aab` de *Artifacts*. El workflow comprueba solo que el AAB
sale firmado y falla si no.

> **Estado real al 30/12/2026**: `android-release.yml` sigue con **0
> ejecuciones** —no se ha lanzado nunca, porque sin los secretos aborta—, pero
> **su camino ya no está sin probar**. `android-firma-prueba.yml` lo recorre
> entero con una clave desechable que se genera dentro del runner y se borra al
> acabar: 4 ejecuciones, la última en verde. Queda demostrado que
> `bundleRelease` funciona, que la configuración de firma de `build.gradle` lee
> las variables, que `-PversionCode` y `-PversionName` llegan de verdad, y que
> el AAB sale firmado (comprobado por dos vías: `unzip | grep .RSA` y
> `jarsigner -verify`).
>
> Lo único que cambia el día de publicar es **de dónde sale el keystore**.
> Además: compila en verde (18 ejecuciones) y **arranca en un emulador** de
> verdad (9 ejecuciones), que es otra cosa — un APK con la web mal empaquetada
> compila igual y abre en blanco.

---

## Seguridad de los datos (Data safety) — respuestas comprobadas

Esto es lo que Play te va a preguntar. **Las respuestas de abajo son las ciertas
para la app tal y como está hoy**, verificadas en el código.

**Recopila datos:** Sí · **Los cifra en tránsito:** Sí (todo va por HTTPS a
Supabase) · **Permite solicitar su eliminación:** Sí (indica tu correo de soporte)
· **Los vende a terceros:** No

| Tipo de dato | ¿Se recoge? | ¿Se comparte? | Obligatorio | Para qué | Dónde está en el código |
|---|---|---|---|---|---|
| Nombre | Sí | Sí, es público en tu perfil | Sí | Perfil, match, muro | `profiles.full_name` |
| Correo electrónico | Sí | No | Sí | Cuenta y avisos | `auth.users` |
| Ciudad (ubicación aproximada) | Sí | Sí, pública | No | Buscar locales y gente cerca | `profiles.city` |
| Fotos | Sí | Sí, públicas | No | Avatar y publicaciones del muro | buckets `avatars`, `media` |
| Vídeos | Sí | **No** (privados, solo tú) | No | Grabar movimientos del estudio coreográfico | `MoveRecorder` → `choreo-moves` |
| Grabaciones de audio | Sí | **No** | No | Van dentro de ese vídeo (`audio: true`) | `MoveRecorder` |
| Mensajes en la app | Sí | No | No | Chat uno a uno entre match | `messages` |
| Historial de compras | Sí | No | No | Suscripciones, puntos, monedero | `transactions` |
| Info de pago | **No la recoge la app** | — | — | La maneja Stripe/PayPal | nunca toca tus servidores |
| Identificadores de usuario | Sí | No | Sí | Sesión | `auth.uid()` |

**Dos cosas que hay que declarar bien y es fácil equivocarse:**

- **Vídeo y audio SÍ se suben.** La ficha decía lo contrario y era falso: ya lo
  he corregido. Es cierto que las clases analizan en el dispositivo
  (`DanceStage` y `DanceSyncCamera` llaman a la cámara con `audio: false`), pero
  `MoveRecorder` graba con `audio: true` y sube el fichero. Si declaras que no
  subes vídeo y subes vídeo, te retiran la app.
- **Ubicación: la app SÍ lee el GPS, pero NO lo recopila.** Esta entrada decía
  «no pidas el permiso de ubicación precisa» y partía de una premisa
  **incompleta**: lo que se GUARDA (`profiles.city`, `lat`, `lng`) sí sale de
  `resolveCityCoords(ciudad)` y no del GPS — comprobado, 10 perfiles con
  coordenadas y solo 4 pares distintos, todos centroides de ciudad. Pero además
  la app **lee la ubicación del dispositivo** con `navigator.geolocation` en
  `/cerca` (`NearMePage`), en el mapa (`MapPage`) y en el Home, y sin el permiso
  **esa función está muerta** (ver el comentario del `AndroidManifest.xml`).
  - En el **cuestionario de Seguridad de Datos**, «recopilar» significa para
    Google **que el dato salga del dispositivo**. Aquí no sale: la posición va a
    estado de React y se usa solo en el cliente con `distanceKm()` para ordenar
    lo que ya está cargado. Nunca se manda a Supabase ni se escribe en
    `localStorage`. Así que **ubicación → «No se recopila»**, y lo que sí se
    declara recopilado es la **ciudad** (la fila de arriba), que es aproximada y
    pública.
  - **Si algún día la posición se envía al servidor** (por ejemplo una consulta
    de locales cercanos hecha en la base de datos en vez de en el cliente), hay
    que cambiar esa respuesta **antes** de publicar la actualización.
  - En la sección de **permisos** sí hay que declarar los dos de ubicación, y la
    justificación es «mostrar locales, eventos y artistas cerca del usuario». El
    código pide `enableHighAccuracy: false`, así que basta la aproximada; el
    permiso preciso está declarado solo porque sin él la función **no arranca en
    Android 7 a 11** — el motivo técnico exacto está en el manifiesto.

**Permisos del manifest y cómo justificarlos:**

| Permiso | Por qué está | Lo usa |
|---|---|---|
| `INTERNET` | Obvio | Todo |
| `CAMERA` | Clases con cámara, escáner QR del local, grabar movimientos | `DanceStage`, `BarraEscanerPanel`, `MoveRecorder` |
| `RECORD_AUDIO` | El estudio coreográfico graba vídeo **con sonido** | `MoveRecorder` |
| `MODIFY_AUDIO_SETTINGS` | Acompaña al anterior | — |
| `ACCESS_COARSE_LOCATION` | Mostrar locales, eventos y artistas cerca del usuario | `NearMePage`, `MapPage`, `HomePage` |
| `ACCESS_FINE_LOCATION` | **Solo** para que funcione en Android 7-11; la app pide precisión baja | lo mismo |
| `VIBRATE` | **No lo declaramos nosotros**: lo mete `@capacitor/haptics` al fusionar | nada todavía |

**`VIBRATE` aparecerá en Play aunque no esté en nuestro manifiesto.** Lo añade
`@capacitor/haptics` (su propio `AndroidManifest.xml`) cuando Gradle fusiona, y
**ningún fichero de `src/` usa Haptics**: es un plugin instalado y sin conectar,
como pasó con `useCapacitor` y el avatar VRM. **No se ha quitado a propósito**:
`VIBRATE` es un permiso normal, no pide nada al usuario y no entra en Seguridad
de Datos, así que arrancar una dependencia la víspera de subir, por una ganancia
cosmética, sería mal cambio — y la vibración en una app de baile es una función
razonable de añadir. Si algún día se decide que sobra, desinstalar el plugin y
`npx cap sync android`; no basta con borrar la línea, porque la pone la librería.

Los dos de ubicación se añadieron el **29/12/2026**, al preparar la subida: no
estaban, y sin ellos `/cerca` y «mi ubicación» del mapa **estaban muertos en la
app**, en silencio y sin un solo error en el log. Se verificó leyendo el código
de Capacitor (`BridgeWebChromeClient` y `PermissionHelper`), no de memoria. El
porqué de declarar también la precisa está escrito en el manifiesto.

Van acompañados de `<uses-feature android:name="android.hardware.location.gps"
android:required="false" />`, y **eso no es decorativo**: declarar
`ACCESS_FINE_LOCATION` hace que Play dé el GPS por obligatorio y **filtre la app
en los dispositivos que no lo tienen** (tablets wifi, por ejemplo). Si se quita
esa línea, la app desaparece de la tienda para esa gente sin que nadie avise.

`RECORD_AUDIO` está justificado de verdad: lo comprobé. Si algún día quitas la
grabación con sonido, quita también el permiso — un permiso de micrófono sin uso
es una pregunta incómoda de Play y un motivo para que la gente no instale.

---

## Clasificación de contenido — NO es "apto para todos"

Esto estaba mal en la documentación anterior y habría sido un rechazo seguro.
La app no es solo clases de baile: tiene **chat uno a uno**, **muro social con
contenido que suben los usuarios**, **match entre personas en discotecas** y
fichas de **locales de ocio nocturno**.

En el cuestionario responde:

- **¿Los usuarios pueden interactuar o comunicarse entre sí?** → **Sí**
- **¿Pueden compartir contenido que ellos mismos crean?** → **Sí** (muro, fotos, reseñas)
- **¿Pueden compartir su ubicación con otros usuarios?** → **Sí** (la ciudad y el local donde están)
- **¿Hay compras digitales?** → **NO.** ⚠️ Esta respuesta cambió el 29/12/2026 y
  la de antes («Sí, suscripciones y puntos») **ya no es cierta**: ese día se
  cortaron los **seis** caminos de pago dentro de la app Android (suscripciones,
  membresías, planes de negocio, módulos, puntos y donaciones). Verificado el
  30/12/2026: nueve ficheros de `src/` consultan `esAppNativa()` de
  `src/lib/plataforma.ts` antes de cobrar. En la app no se compra nada, así que
  en Play Console **«¿Tu app tiene compras en la aplicación?» también va a No**.
  Recargar puntos en la barra o con un vale sigue funcionando y **no cuenta**:
  ahí se paga al camarero, no dentro de la app.
- **¿Referencias a alcohol o tabaco?** → **Sí**, suave: el catálogo lista bares y discotecas
- **Violencia, contenido sexual, apuestas, drogas** → **No**
- **¿Hay moderación y forma de denunciar?** → **Sí**, y dilo: existen `user_reports`,
  bloqueo entre usuarios, suspensión de cuentas y moderación previa en
  `community_posts`. Tenerlo es lo que justifica el resto de respuestas.

Resultado esperado: **PEGI 12 / Teen**, no PEGI 3. Es correcto y no te penaliza.

**Público objetivo:** marca 13+ o 18+. **No marques 12 o menos**: si lo haces
entras en Families Policy, que exige cosas que la app no cumple (match entre
adultos en discotecas, entre otras).

---

## Un fallo que encontré hoy, y que ya está arreglado

El bucket `choreo-moves` era **público**, y en este proyecto público significa
que **se puede listar**: lo comprobé con `set local role anon` sobre el bucket
`media`, y un visitante sin sesión enumera sus 15 objetos. No era "enlace
secreto", era un directorio abierto. El día que alguien grabase un movimiento,
ese vídeo —su cara, su casa, su voz— quedaba descargable por cualquiera.

Peor aún: las políticas de borrado y actualización decían solo
`bucket_id = 'choreo-moves'`, así que **cualquier usuario con sesión podía
borrar o sobrescribir los ficheros de otro**. Eso ni siquiera dependía de que
el bucket fuese público.

**Cerrado el 26/12/2026** con el bucket a 0 objetos y 0 coreografías guardadas:
no había ninguna URL repartida que romper, y pasado ese punto ya no se puede
cerrar sin invalidar enlaces que circulan. Ahora el bucket es privado, cada
cual solo alcanza su propia carpeta, y la app guarda la **ruta** del fichero y
pide una URL firmada al reproducirlo (una firma caduca; la coreografía se
guarda para siempre). Mismo patrón que BailaNow TV con `tv-playback`.

Probado insertando dos clips de dos personas distintas: el visitante sin sesión
ve 0, el dueño ve el suyo, no ve el del otro y no puede borrárselo.

**Por eso la tabla de arriba declara los vídeos como "no se comparten"**: ya no
salen de la cuenta de quien los graba.

---

## Monetización: lo que se declara hoy y lo que exigirá cada paso

Las cuatro vías previstas son **anuncios, suscripciones, marketplace y
streaming**. No todas pesan igual en Play, y la diferencia la marca una regla
concreta.

**Comprobado el 30/12/2026 en la política de pagos de Play** (leída de su
página, no de memoria): hay que usar el sistema de facturación de Google Play
para *«funciones o servicios en la aplicación, incluyendo funcionalidades,
contenido digital o productos»*, y **no debe usarse** cuando el pago es *«para
comprar o alquilar productos físicos»* ni *«para contratar servicios físicos,
como servicios de transporte, servicios de limpieza, billetes de avión,
suscripciones a gimnasios, reparto de comida o entradas para eventos en
directo»*.

| Vía | ¿Play Billing si se vende DENTRO de la app? | Estado hoy |
|---|---|---|
| **Anuncios** | No aplica | Declarado **Sí**. Nada que integrar en Play |
| **Suscripciones** (TV, premium) | **Sí, obligatorio.** Es contenido digital | **Fuera de la app.** Se compra en la web |
| **Streaming** (BailaNow TV) | **Sí**, si se cobra por verlo dentro | Catálogo visible; el acceso lo da la suscripción web |
| **Puntos del match** | **Sí.** La política cita las «monedas virtuales» | **Fuera de la app** |
| **Marketplace** (clases, talleres, servicios presenciales) | **No.** Son servicios físicos, el caso que la política excluye | Fuera de la app, pero **podría entrar sin Billing** |
| **Entradas de eventos en directo** | **No.** La política las excluye por su nombre | Igual |

**Dos conclusiones prácticas:**

1. **El marketplace y las entradas son la monetización que puede entrar en la
   app sin pagar el 15%**, porque son servicios y eventos del mundo real. Es la
   excepción que la propia política nombra. Antes de activarlo, confírmalo con
   la política vigente: lo de arriba es lo que decía el 30/12/2026.
2. **Suscripciones, streaming de pago y puntos no entran sin Billing.** Mientras
   estén fuera, las dos casillas van a **No** y la ficha no puede mencionarlas.

### ⚠️ Riesgo abierto: el aviso de la app nombra el dominio

Cuando tocas comprar algo en la app Android sale:

> *«Las compras y suscripciones se gestionan desde tu cuenta en bailanow.com. Al
> entrar aquí con esa cuenta tendrás tu plan activo.»*

No es un enlace, y eso se hizo a propósito. Pero la política dice, literal, que
*«las aplicaciones no pueden llevar a los usuarios a un método de pago que no
sea el sistema de facturación de Google Play»*, y prohíbe los *«flujos de
interfaz de usuario en la aplicación … que dirijan a los usuarios desde una
aplicación a un método de pago distinto»*. **Nombrar el dominio está en la zona
gris de esa frase.**

- **Versión segura**, si prefieres no arriesgar en la primera revisión:
  > *«Esta función no está disponible en la aplicación.»*
  Sin dominio y sin decir dónde. Es lo que hacen Netflix y Spotify.
- **Versión actual**: convierte mejor, porque el usuario sabe adónde ir.
- Las reglas cambiaron en junio de 2026 para EEUU, Reino Unido y el EEE —España
  entra—, y **no hay cifras ni detalles fiables**: las fuentes son blogs que se
  contradicen. No se apoya ninguna decisión en eso.

**Es una línea de código.** Dime cuál quieres y la cambio.

---

## Acceso a la app (App access) — cuenta de demostración

Play pregunta si alguna parte de la app está detrás de un inicio de sesión.
**Lo está**: verificado el 30/12/2026, `src/App.tsx` tiene **16 rutas** dentro de
`ProtectedRoute` — `/chat`, `/dashboard`, `/perfil`, `/wallet`, `/social`,
`/modulos`, `/afiliados`, `/practicar/:room`, `/partner`, `/subscripciones`,
`/clase/:bookingId`, `/pantalla/:venueId`, `/tv/estudio`, `/tv/admin`, `/admin`
y `/admin/:section`.

Así que en Play Console hay que elegir **«Todas o algunas funciones están
restringidas»** y dar credenciales que funcionen. Que el registro esté abierto
**no exime**: Google quiere una cuenta que ya exista, no la posibilidad de
crearse una.

### Pasos exactos (los haces tú; la contraseña no pasa por el chat)

1. Abre **https://www.bailanow.com/auth** en una ventana de incógnito.
2. Regístrate con un correo tuyo reconocible, por ejemplo
   `demo.play+bailanow@gmail.com`. El truco del `+` funciona en Gmail y te
   deja recibirlo en tu bandeja de siempre.
3. Contraseña larga, guardada en tu gestor. **No la escribas en ningún chat ni
   en ningún fichero del repositorio, que es público.**
4. Completa el perfil con un nombre neutro, por ejemplo `Revisor Google`, y una
   ciudad (Madrid vale). Sin foto hace falta.
5. **Comprueba que entra**: cierra sesión y vuelve a entrar. Si el alta pide
   confirmar el correo, confírmalo antes de seguir — los 18 usuarios actuales
   están todos confirmados, así que lo más probable es que lo pida.
6. **No le des rol de admin.** El revisor no tiene por qué ver el panel de
   superadministrador, y enseñárselo solo puede traer preguntas.

### Dónde se pega en Play Console

**Play Console → tu app → Política y programas → Contenido de la aplicación →
Acceso a la app** → «Todas o algunas funciones están restringidas» → **Añadir
nuevas instrucciones**:

| Campo | Qué poner |
|---|---|
| Nombre | `Cuenta de demostración` |
| Nombre de usuario | el correo del paso 2 |
| Contraseña | la del paso 3 |
| Instrucciones | el texto de abajo |

```
Pulsa "Únete" o abre el menú lateral y entra con estas credenciales.
El catálogo (locales, eventos, artistas, clases, mapa) es público y no
necesita cuenta. Con la sesión iniciada se abren además el perfil, el
muro, el panel y el chat.
El chat solo muestra conversaciones cuando hay "match" mutuo, así que
puede aparecer vacío: es el comportamiento correcto.
La app no incluye compras: las suscripciones se gestionan fuera.
```

### Lo que puedo hacer yo cuando la tengas

**Dime solo el correo** —nunca la contraseña— y dejo la cuenta preparada para
que el revisor no vea pantallas vacías:

- Un *match* mutuo con otra cuenta, para que **el chat tenga una conversación**
  en vez de salir en blanco. Sin esto el revisor abre el chat y no ve nada, que
  es la causa más tonta de un rechazo por «función no disponible».
- Un par de publicaciones en el muro, que hoy está **a 0**.
- La ciudad puesta para que `/cerca` y el mapa tengan algo que ordenar.

Y cuando la app esté publicada, **me dices y la suspendo**, o la dejas: es una
cuenta normal sin privilegios.

---

## Decisión pendiente: Google Play Billing

Vender las suscripciones **dentro** de la app Android obliga a usar Play Billing
y cuesta un **15%** de comisión. Venderlas en la web y que el usuario entre en la
app con la cuenta ya activa **está permitido** y lo evita.

Mientras no haya compras dentro de la app, no integres Billing. Pero entonces
**no pongas botones de compra en la app Android** ni enlaces que lleven al pago:
eso sí lo sanciona Play. Revísalo antes de subir.

---

## Recuerda cómo funciona esta app

La web **viaja dentro del APK**. Todo lo que arreglamos hoy —el orden de la
portada, HOMERUN visible, las notas falsas fuera— ya está en bailanow.com, pero
**no llegará a la app hasta que generes un AAB nuevo**. Cada cambio futuro exige
otro AAB con `versionCode` mayor y otra revisión de Play.

---

## Orden de los pasos

1. Crear el keystore en tu ordenador y guardarlo fuera.
2. Poner los dos secretos en GitHub.
3. Lanzar "Android Release" con `versionCode=1`, `versionName=1.0`.
4. Crear la app en Play Console (`BailaNow: Baila con IA`, español, App, Gratis).
5. Ficha: textos de `PLAY-STORE-LISTING.md`, icono, gráfico destacado, capturas.
6. Seguridad de los datos: la tabla de este documento.
7. Clasificación de contenido: las respuestas de este documento.
8. Política de privacidad: `https://www.bailanow.com/legal/privacidad`
   > Comprobada en producción el 30/12/2026: responde **200**, con su propio
   > `<title>` y su propio canonical (no el de la portada, que es el fallo que
   > tenían otras cuatro páginas legales hasta el 29/12).
8 bis. **Acceso a la app**: credenciales de la cuenta de demostración (ver arriba).
8 ter. **¿Contiene anuncios? → SÍ.** Decidido el 30/12/2026: los anuncios son
   una de las cuatro vías de monetización previstas. Hoy `video_ads` tiene 1
   fila y **0 activas**, pero el reproductor VAST ya viaja dentro del APK y
   basta activar una fila en la base de datos —sin publicar una versión nueva—
   para que empiecen a salir. Declararlo ahora evita quedarse con anuncios
   activos y la casilla en «No», que es una infracción.
9. Aceptar **Play App Signing** (tu clave queda como clave de subida; si la
   pierdes, Google te la resetea y no pierdes la app).
10. Subir el AAB a **Pruebas internas** primero. Instálalo y pruébalo tú.
11. Si tu cuenta es **personal**: prueba cerrada con **12 testers como mínimo,
    participando de forma continua durante al menos 14 días**, antes de poder
    pedir acceso a producción. Si es de **organización**, no hace falta.
    > Comprobado el 30/12/2026 leyendo la página viva de Google (no de memoria):
    > el requisito es para las cuentas **personales creadas después del
    > 13/11/2023**. Y literalmente, «los testers que se unan, participen menos de
    > 14 días y la abandonen **no se tendrán en cuenta**»: los 14 días tienen que
    > ser seguidos. **Esto, y no el keystore, es lo que marca el calendario** si
    > tu cuenta es personal y nueva. Puedes ir reuniendo a las 12 personas desde
    > hoy, en paralelo a todo lo demás.
12. Promover a Producción y enviar a revisión.

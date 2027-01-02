# CLAUDE.md — BailaNow (bailanow.com)

## Identidad del proyecto
- Nombre: BailaNow
- Descripción: Ecosistema SaaS de danza latina — artistas, venues, eventos, marketplace, radio en vivo, suscripciones premium
- Stack: React 18 + Vite 6 + TypeScript + Tailwind CSS + Zustand + Supabase + Cloudflare (Workers) + Capacitor (Android)
- Propietario: Solfa Mende / solfamendez41@gmail.com (superadmin)
- Repo: github.com/francy41/balianow-claude · rama: master
- Dominio producción: bailanow.com

## Comandos esenciales
- Desarrollo: `npm run dev` (puerto 3000)
- Build: `npm run build`
- Typecheck: `npx tsc --noEmit`
- Deploy: **automático** — todo push/merge a `master` construye en Vercel Y en Cloudflare (~1-2 min). NO hay comando manual.
- Ver despliegues: Vercel → proyecto `balianow` · Cloudflare → Worker `balianow-claude` → "Despliegues"
- Gestor de paquetes: npm (no usar pnpm/yarn)

## Hosting / Deploy — quién sirve bailanow.com AHORA
### CAMBIO DEL 1/1/2027: `www` lo sirve el WORKER DE CLOUDFLARE, la raíz sigue en Vercel
Decisión del propietario, tomada sobre un hecho medido: **Vercel dejó de desplegar.**
Tras fusionar a master, producción siguió media hora sirviendo el paquete viejo
(`DU7uy404.js` en vez de `CuHT6SIo.js`), y un commit vacío para reintentarlo tampoco
lo movió. El Worker, en cambio, **ya tenía el código nuevo publicado**: se comprobó
pidiéndole `/probar` a `balianow-claude.solfamendez41.workers.dev` y devolvía el
paquete exacto del build local.

- **Solo se movió `www`.** Se borró su CNAME a Vercel y se enganchó el hostname al
  Worker (Workers → Custom Domains), lo que crea el registro ya proxyado.
- **La raíz NO se tocó**, y es lo que hace el cambio pequeño y reversible: sigue
  siendo `CNAME a cname.vercel-dns.com` en GRIS y sigue haciendo el **301 a `www`**
  desde `vercel.json`. Ese 301 funciona aunque el build de Vercel esté congelado,
  porque la regla viaja en el despliegue viejo igual que en el nuevo.
- **Vuelve el riesgo de LaLiga**, y se aceptó sabiéndolo: `www` está ahora en IPs de
  Cloudflare, que es justo lo que el cambio del 28/11/2026 vino a evitar. Lo de abajo
  sigue siendo verdad y explica el porqué. **Deshacer** es borrar el Custom Domain y
  recrear `www` como `CNAME a 51e1d083f2f31078.vercel-dns-017.com` en GRIS.
- **Lo que se habría perdido en silencio**: la CSP de `public/_headers` **no permitía
  PayPal** y la de `vercel.json` sí. Las donaciones por PayPal se pintan y se cobran
  DENTRO de la página con su SDK, así que se habrían roto sin un solo error a la
  vista. Igualadas también `*.basemaps.cartocdn.com` (mapa) y `*.jitsi.net`.
  **Al cambiar de servidor, comparar las dos listas de cabeceras antes de dar el
  cambio por bueno**: el resto sí estaban (la frase de este documento que decía que
  `_headers` «solo lleva reglas de caché» estaba desfasada).
- **Barra final**: el Worker respondía `/venues` con un 301 a `/venues/`, y el sitemap
  y los canonical van sin barra. Arreglado con `html_handling:
  "drop-trailing-slash"` en `wrangler.jsonc`. En Vercel no se notaba.
- **Queda pendiente y es de ella**: mirar Vercel → `balianow` → Deployments y ver por
  qué no despliega. Desde la sesión no se puede: el conector de Vercel está firmado
  con otra cuenta y `list_projects` devuelve 0 para `balianow`.

Lo que sigue es el estado anterior, que explica por qué se fue a Vercel:

**Desde el 28/11/2026 la web la sirve VERCEL, no el Worker de Cloudflare.**

El motivo no es técnico. Durante las emisiones de LaLiga, los operadores españoles
bloquean **IPs enteras** por orden del Juzgado de lo Mercantil nº 6 de Barcelona. El
bloqueo va por IP, no por dominio: cuando una IP de Cloudflare sirve una emisión pirata,
caen con ella todas las webs que la comparten. Según OONI, Cloudflare tenía 2.218 IPs
bloqueadas pero el **90% de los dominios afectados** (501.305), justo por amontonar miles
de webs en cada IP. bailanow.com era una de ellas y se caía en España cada jornada.

- **DNS y registrador siguen en Cloudflare.** Solo cambió a dónde apunta.
- Registros: `bailanow.com` es **CNAME a `cname.vercel-dns.com` en nube GRIS
  (DNS only)**. La nube naranja devolvería el tráfico a las IPs de Cloudflare y con ello
  el bloqueo: es el punto que no se puede tocar.
### `www` es la dirección PRINCIPAL desde el 28/12/2026 (antes redirigía al revés)
Decisión del propietario, tomada sabiendo que **no aporta nada al SEO**: se le
dijo y respondió *«Quiero www visible aunque baje el SEO»*. Es una preferencia de
imagen, no una mejora técnica. Lo que sirve la web sigue siendo **Vercel**; lo
único que cambió es qué nombre se ve en la barra.

- Registro `www`: **CNAME a `51e1d083f2f31078.vercel-dns-017.com` en GRIS
  (DNS only)**, dado de alta como dominio del proyecto en Vercel. Ya **no** hay
  Single Redirect de Cloudflare: se borró. La naranja de antes sobraba al dejar
  de servirse una redirección desde el borde.
- La raíz `bailanow.com` sigue **CNAME a `cname.vercel-dns.com` en GRIS**, intacta,
  y ahora **301 a `www`** desde `vercel.json`. Ahí no se toca la nube: es el punto
  del bloqueo de LaLiga.
- En Vercel hay que dejar **DESMARCADA** su casilla «Redirect bailanow.com to
  www.bailanow.com». Con Cloudflare y Vercel redirigiendo a la vez el resultado es
  un bucle.
- **Dos trampas reales, las dos encontradas en caliente:**
  - El `redirects` de `vercel.json` iba de `www` → raíz. Mientras `www` era
    naranja daba igual (no llegaba a Vercel), pero **al pasar `www` a gris eso
    cierra un bucle infinito** y tumba los dos nombres. Hay que invertirlo
    ANTES, y borrar la regla de Cloudflare antes de desplegar la inversión.
  - **`/:ruta*` de Vercel NO casa con la raíz pelada `/`.** Con ese patrón
    redirigía todo menos la portada, que es la URL que más importa. El patrón
    bueno es **`"source": "/(.*)"` con `"destination": "https://www.bailanow.com/$1"`**.
- **Un ERR_TOO_MANY_REDIRECTS tras invertir NO significa que esté mal
  configurado.** Los navegadores cachean los 301 casi para siempre y por URL: el
  que visitó `www` cuando redirigía a la raíz se queda con esa redirección
  guardada, y al invertir los dos 301 se persiguen. Se comprueba desde fuera
  (`net.http_get`) antes de tocar nada; si desde fuera va bien, es caché del
  cliente y se arregla con «Clear site data», no revirtiendo.
- Comprobado en producción: `bailanow.com` y `bailanow.com/` → **301 a
  `https://www.bailanow.com/`**; `bailanow.com/venues?x=1` conserva ruta y query;
  `www` responde 200 sin redirección y con su propio canonical.
- Todo lo indexado usa ya `www`: sitemap (281 URLs, 0 en la raíz), canonical,
  prerenderizado y `robots.txt`. En Search Console está enviado
  `https://www.bailanow.com/sitemap.xml` y retirado el de la raíz.
- **Deshacer**: invertir otra vez el `redirects` de `vercel.json`. El registro DNS
  de `www` puede quedarse.
- Los dominios personalizados se **quitaron del Worker**; mientras los reclame, Cloudflare
  deja el registro DNS bloqueado y no se puede editar.
- Config de Vercel en `vercel.json`: framework vite, salida `dist/`, rewrites de SPA y las
  cabeceras de seguridad. **Ahí viven ahora las cabeceras**, no en el panel de Cloudflare.
- Correo intacto: MX/TXT de Amazon SES y Resend no se tocaron ni se tocan.
- **DMARC añadido el 26/12/2026**: `_dmarc` TXT `v=DMARC1; p=none; adkim=r; aspf=r`.
  Faltaba, y Gmail y Yahoo mandan a spam a quien no lo tiene. `p=none` es observación:
  no rechaza ni pone en cuarentena nada, así que no puede tumbar correo que hoy sale.
  **Sin `rua=`** a propósito: el DNS es público y ahí no se pone un correo personal. Si
  algún día se quieren los informes, crear antes un buzón del dominio (`dmarc@bailanow.com`).
  Endurecer a `p=quarantine` solo después de ver que SPF y DKIM alinean en todo lo que
  se envía; hacerlo antes tira correo legítimo en silencio.
- **El Worker de Cloudflare sigue vivo y construyendo** desde `master`, sin dominio. Es la
  red de seguridad: volver atrás es reconectarle el dominio. Ver `deploy/CAMBIAR-HOSTING.md`.

**Vercel es un parche, no la cura.** Sus IPs también han sido bloqueadas (y las de AWS, que
es el proveedor con más IPs afectadas). Lo único que inmuniza de verdad es una **IP dedicada
que no comparta nadie**: `deploy/bootstrap.sh` lo deja montado en un servidor propio con un
solo comando, y `deploy/MIGRACION-VPS.md` explica el cambio.

- Config heredada del Worker en `wrangler.jsonc`: `assets.not_found_handling:
  single-page-application`, `nodejs_compat`. Sigue ahí para el despliegue de respaldo.
- Sitemap: `scripts/gen-sitemap.mjs` genera `public/sitemap.xml` en build tomando la Edge Function `sitemap` de Supabase (envía `VITE_SUPABASE_ANON_KEY` por si hay verify_jwt). Es no-fatal: si falla, el build continúa.
- Variables `VITE_*`: en el panel de Cloudflare para su build, y en Vercel para el suyo. Si
  faltan, `src/lib/supabase.ts` trae URL y anon key de respaldo en el código y la web arranca igual.
- **Fusionar a `master` despliega SOLO la web.** Las Edge Functions de Supabase van aparte
  (MCP `deploy_edge_function` o el panel). Un arreglo en `supabase/functions/` no está vivo
  por haberlo fusionado.
- Cabeceras de seguridad y CSP: **las que sirve producción salen de `vercel.json`**.
  `public/_headers` solo lo usa el despliegue de respaldo de Cloudflare, y únicamente lleva
  reglas de caché: las de seguridad las ponía el panel de Cloudflare y no estaban en el
  repositorio, por lo que la migración las habría perdido en silencio. Están rescatadas en
  `vercel.json` y en `deploy/Caddyfile`. **Al tocar una, tocarla en los tres sitios.**
  La CSP está **probada en un navegador real**, no escrita a ojo: se sirve `dist/` con ella
  puesta y se cargan las rutas principales mirando la consola. Una CSP mal ajustada no da
  error visible — simplemente deja de funcionar el pago o el reproductor.
  - `'unsafe-inline'` en `style-src` es inevitable: Tailwind y React inyectan estilos en línea.
  - `img-src`/`media-src`/`connect-src` admiten cualquier `https:` porque las fotos de locales
    y las emisoras de radio son URLs que mete el administrador.
  - Si algún día falla un pago o un vídeo: mirar la consola. Si sale un mensaje de CSP, añadir
    ese dominio o borrar la línea para volver atrás al instante.

## App Android (Capacitor) — lo que no se ve en el código
- **La web va DENTRO del APK.** `capacitor.config.ts` no tiene `server.url`: `dist/` se
  empaqueta y la app lo sirve en local. **Fusionar a `master` NO actualiza la app**; cada
  cambio exige un AAB nuevo con `versionCode` mayor y otra revisión de Play.
- **La versión de Capacitor fija el nivel de API, no se elige a mano.** Cap 6 → SDK 34,
  Cap 7 → 35, Cap 8 → 36, Cap 9 → 37. Play exige **36** desde el 31/08/2026, así que el
  proyecto está en **Capacitor 8** (minSdk 24, Java 21, AGP 8.13.0, Gradle 8.14.3). Para
  subir de SDK se sube de Capacitor con `npx cap migrate`, no tocando `variables.gradle`.
- **La clave de firma NO está en el repositorio y no debe volver a estarlo**: este repo es
  público. Vive en los secretos `ANDROID_KEYSTORE_BASE64` y `ANDROID_KEYSTORE_PASSWORD`,
  alias `bailanow`. Hubo un `android/keystore.enc` commiteado junto a una contraseña en
  claro en la documentación (que además ni siquiera lo descifraba).
- Compilar: workflows **"Android Release"** (AAB para Play, admite `versionCode`/`versionName`
  como entrada) y **"Build Android App"** (APK de pruebas). No hace falta Android Studio.
- Capturas de la ficha: `store-assets/capturas/`, generadas por `scripts/capturas-play.cjs`.
  Solo rutas sin Supabase; las de catálogo hay que hacerlas desde el móvil. Google rechaza
  capturas que no representen la app de verdad, así que nada de montajes.

### Android SÍ compila (26/12/2026) — y no fallaba por los secretos
La subida a Capacitor 8 nunca se había compilado. No se sabía porque los dos
workflows existentes **abortan antes de compilar** si faltan los secretos del
keystore, así que su fallo parecía ser "faltan secretos" y tapaba todo lo demás.
El workflow **"Comprobar que Android compila"** (`android-compila.yml`) compila
en modo depuración, **sin ningún secreto**, y ya pasa en verde: APK de 8 MB.

Hicieron falta **dos arreglos reales**, ninguno relacionado con el keystore:

- **Node 22.** Los tres workflows usaban Node 20 y `npx cap sync android` moría
  con `[fatal] The Capacitor CLI requires NodeJS >=22.0.0`. Es decir, **"Android
  Release" habría fallado igual aunque los secretos existieran.**
- **Fuera `android-actions/setup-android`.** Falló de tres formas distintas
  (todas comprobadas): por defecto pedía licencias de *preview* y `sdkmanager`
  salía con 1; con `cmdline-tools-version: '13.0'` daba 404 (ese campo quiere el
  **número de compilación**, no una versión con punto); y con `'11076708'`
  aceptaba las licencias y aun así salía con 1. El runner de GitHub **ya trae el
  SDK** en `$ANDROID_HOME`: basta aceptar las licencias y dejar que Gradle baje
  lo que necesite.

Lo que sigue faltando para Play son **solo** los secretos de firma.

### El arreglo se aplicó a UN workflow de tres (26/12/2026)
`android-compila.yml` nació sin `android-actions/setup-android` y pasa en verde,
pero **`android-release.yml` y `android-build.yml` seguían usándola**. O sea: el
workflow que de verdad hay que ejecutar el día de publicar llevaba dentro la
causa comprobada del fallo, y nadie lo habría visto porque **`android-release`
no se ha ejecutado nunca** — 0 ejecuciones — y `android-build` lleva fallando
desde agosto. Quitada de los dos, con el mismo paso de aceptar licencias.
(`android-release` además rotulaba su paso como "Node 20" cuando ya usaba 22.)

Revisado lo demás del camino de firma, que tampoco se había ejecutado jamás:
`android/app/build.gradle` lee `KEYSTORE_PASSWORD`, `KEY_ALIAS` y `KEY_PASSWORD`
del entorno y `../bailanow-release.keystore`, que es exactamente donde el
workflow lo deja; `-PversionCode` y `-PversionName` están cableados. **Eso no
sustituye a ejecutarlo**: hasta que haya secretos no se puede probar de verdad.

Comprobado el 26/12/2026 que la app **sigue compilando** con todo lo de ese día
(APK de depuración, 8,5 MB, sobre el commit de la bandeja social).

## Reglas de arquitectura (no deducibles leyendo el código)
- Supabase directo (ENOTFOUND en Postgres): toda migración SQL usa el Management API REST `/v1/projects/{ref}/database/query`
- Con el MCP de Supabase conectado se puede aplicar SQL y desplegar Edge Functions sin pasos manuales en el panel (`execute_sql`, `deploy_edge_function`). Al redesplegar una función hay que conservar su `verify_jwt` actual: `send-email` y `moderar-cuenta` van con `verify_jwt: false`.
- Probar RLS sin dejar datos: bloque `do $$ ... $$` que simula al usuario con `set_config('request.jwt.claims', ...)` y termina en `raise exception 'RESULTADO >>> %'` — el mensaje devuelve los resultados y la excepción deshace todo. `auth.users` ordenado por `created_at` empieza por el superadmin, así que para probar reglas hay que coger usuarios cuyo `role` no sea admin ni superadmin, o `is_admin()` falsea la prueba.
- `ref` del proyecto Supabase: `lpwwdjujxwxdvyoznehp`
- RLS: la función `public.is_admin()` verifica `role IN ('admin','superadmin')` — usarla en TODAS las políticas admin
- Admin multi-rol: superadmin y admin comparten las mismas políticas RLS
- PowerShell es el shell principal (Bash pierde grep/cat/node esporádicamente en este entorno Windows)
- Commits: mensajes simples `-m "..."` — los here-strings PS con `@'...'@` rompen si el mensaje contiene paréntesis o comillas

## Cobros: el precio NUNCA viaja del cliente
Regla que no se negocia: **el navegador dice QUÉ se compra, el servidor decide CUÁNTO cuesta.**

Hasta noviembre de 2026 tres funciones hacían `Number(body.price)` y cobraban eso. Cualquiera
con las herramientas del navegador abiertas podía suscribirse al plan de 22 € por un céntimo,
comprar un módulo por nada, o pagar 0,50 € por un servicio de 500 €. En el carrito, además,
el **vendedor** venía del cliente: se podía desviar la comisión a otra cuenta.

- `plan_prices` (plan_id, name, price, currency, active) — precios oficiales de TODOS los
  planes. Los de negocio van con prefijo `negocio_` porque el id `premium` ya existía en los
  de usuario con otro precio. Cambiar un precio aquí cambia lo que se cobra; los ficheros
  `src/data/dancePlans.ts`, `mockData.ts` y `adPlans.ts` son solo lo que se enseña.
- `create-subscription-checkout` y `create-module-checkout` leen el precio de la BD
  (`plan_prices` / `module_catalog` + `module_overrides`) con la clave de servicio.
- `create-payment-intent` busca cada `serviceId` en `services`, suma el total él mismo y saca
  el vendedor de la BD.
- **Las donaciones sí aceptan el importe del cliente**, y debe ser así: ahí lo elige quien dona.
- Cobrar un plan de negocio: `src/lib/businessPlans.ts`. Crea la fila en `subscriptions` como
  `pending`; el webhook de Stripe la pasa a `active` por `client_reference_id`, y también
  gestiona renovaciones y bajas sin código adicional.
- Comisiones en `DEFAULT_COMMISSIONS` (15% general, 20% cursos, 10% propinas). No es el margen:
  Stripe se lleva ~1,5% + 0,25 € de cada cobro.

## `transactions`: la tabla de cobros no admitía lo que le mandaban
Hallazgo del 25/12/2026. La tabla solo tenía `id, user_id, amount, type, status,
description, created_at`, pero `stripe-webhook` y `capture-paypal-order` le
insertan además `currency`, `provider`, `provider_id` y `seller_breakdown`, y
ponían `id` = el id de Stripe o PayPal, **que no es un uuid**.

Todos esos `insert` fallaban. Y como ninguna de las dos funciones comprobaba el
error, **el cobro seguía adelante y el monedero se acreditaba igual**: 0 filas en
la tabla, ni un solo pago con rastro contable. Encadenado a eso,
`charge.refunded` filtraba por `provider_id` (inexistente), y aunque lo hubiera
encontrado el `CHECK` de `status` no admitía `'refunded'` — **los reembolsos
tampoco se registraban nunca**.

- Se arregló la **tabla**, no el código: los nombres que usaban las funciones
  eran los razonables; lo que faltaba era la tabla.
- `provider_id` lleva índice **único** junto con `provider`: un reenvío del
  webhook de Stripe choca con un 23505 detectable en vez de duplicar la fila. El
  webhook distingue ese código y no reacredita; cualquier otro error devuelve
  **500 para que Stripe reintente**, porque sin fila no hay contabilidad.
- `status` admite ahora `refunded` y `disputed`; `type`, `points_topup`.
- RLS: cada cual ve lo suyo, escribir solo la clave de servicio. **Probar RLS con
  `set local role authenticated`**, no solo simulando el JWT: con el rol de la
  consola el RLS no se aplica y la prueba sale falsamente en verde.

SQL: `supabase/transacciones-arreglo.sql`

## `create-checkout` está RETIRADA (410)
Estaba desplegada y activa desde el 30/04/2026 **pero no existía en el
repositorio**: código cobrando que nadie podía revisar. Tenía el precio del
cliente (`unit_amount: amount * 100`), `success_url`/`cancel_url` también del
cliente (**redirección abierta**: un checkout con marca BailaNow que devuelve al
sitio del atacante), sin CORS ni límite de peticiones, y nada ataba el pago a un
usuario. No la llamaba nadie, `contracts` está vacía y el flujo nunca se
construyó. **No se borró, se apagó**: devuelve 410 y registra quién llama, por si
algo la usaba. Para resucitar contratos, partir de
`create-subscription-checkout`.

Lección general: **la lista de Edge Functions desplegadas NO coincide con
`supabase/functions/`.** Al auditar, comparar las dos.

## `smart-worker` está RETIRADA (410) y el correo ya escapa
Mismo caso que `create-checkout`: desplegada y activa desde agosto de 2026, sin
fuente en el repositorio. Resultó ser una **copia antigua de `send-email`** —
mismas plantillas, mismo CORS, mismo limitador y el mismo
`console.error('[send-email]')` sin renombrar. No la llamaba nadie.

- **`verify_jwt: true` no protege nada.** No significa "usuario con sesión": la
  clave anon es un JWT válido firmado por el proyecto y va en el paquete del
  navegador. La documentación de Supabase lo dice literalmente — *"The
  `verify_jwt` check alone doesn't authenticate a caller that sends only an API
  key"*. Para endpoints sensibles hay que comprobar el usuario en el cuerpo de
  la función, no fiarse de esta casilla.
- Se apagó en vez de arreglarse porque es una **segunda puerta a la clave de
  Resend que nadie mantiene**: todo lo que `send-email` ganó desde agosto no
  estaba ahí. Dos copias de la misma función divergen siempre, y la que nadie
  mira es la que acaba siendo el agujero.
- **El escapado sí se arregló en `send-email`**, que es la viva. `esc()` solo se
  aplicaba a las plantillas `admin_*`; las de usuario metían `name`, `detail`,
  `targetName` y `reason` en crudo — y `name` sale del formulario de alta. Con
  el destinatario (`to`) viniendo también de la petición, eso era un **relay**:
  correo con la imagen de BailaNow, desde su dominio real, con el texto y los
  enlaces que eligiera quien llamara. El daño no es solo el phishing: quema la
  reputación del dominio, y con ella caen los correos que sí importan.
- En el **asunto no se escapa HTML** (un asunto no es HTML: escaparlo enseñaría
  `&amp;` a quien se llame "Ron & Ana"); se quitan los caracteres de control,
  que son lo que parte una cabecera. `escTexto` admite 600 caracteres porque los
  120 de `esc` cortaban a media frase los motivos escritos a mano.

## El correo YA SALE (26/12/2026) — y el dominio nunca fue el problema
El 25/12/2026 Resend devolvió un 403 al escribir a un administrador:

> *"You can only send testing emails to your own email address
> (solfamendez41@gmail.com). To send emails to other recipients, please verify a
> domain at resend.com/domains…"*

De ahí se concluyó que **faltaba verificar el dominio**, y **era falso**. Al
preguntárselo a la API de Resend con la clave del proyecto, `bailanow.com`
aparece `status: "verified"`, `sending: "enabled"`, **desde el 20/05/2026**.

La causa real era una línea: `EMAIL_FROM` nunca se puso, así que `FROM` caía a
`BailaNow <onboarding@resend.dev>`, y **ese** remitente es el que Resend limita
al modo de pruebas. El mensaje de error habla del dominio porque mira el
remitente, no porque al dominio le faltara nada.

- **Arreglado cambiando el valor por defecto**, no poniendo el secreto: ahora es
  `BailaNow <hola@bailanow.com>`. Así no depende de que nadie recuerde un
  secreto, y `EMAIL_FROM` sigue teniendo preferencia si algún día se pone.
  (El panel de Supabase tenía además **el almacenamiento de claves en pausa**,
  así que el secreto no se podía guardar.)
- **Comprobado de verdad**, no por lectura: `send-email` devuelve
  `{"sent":true}` escribiendo a `delivered@resend.dev`, que **no** es la cuenta
  del propietario. Escribir al propietario no prueba nada — en modo de pruebas
  eso también funcionaba.
- **Lección**: el 403 de un proveedor dice lo que le conviene decir. Antes de
  actuar sobre su texto, preguntarle a su API por el estado real.

### `send-email` seguía siendo un relay para TODO lo que no es `admin_*`
El propio código lo tenía escrito al lado: *«Si [el destinatario] viniera en la
petición, cualquiera podría usar esta función para mandar correos a quien
quisiera con la imagen de BailaNow»*. Se había cerrado para los avisos
`admin_*`… y seguía abierto para el resto. Con `verify_jwt: false` y sin
ninguna credencial se podía mandar correo **desde el dominio real de BailaNow a
cualquier dirección**.

El escapado de noviembre arregló la mitad del problema (no se puede inyectar
HTML ni enlaces), pero no la otra: **el destinatario y el texto del asunto los
elegía quien llamara**. Probado con `net.http_post` sin credenciales, el
`name` del asunto admitía `"PINCHA AQUI bit.ly/estafa"`.

El daño no es el phishing en sí, es la reputación del dominio: una oleada de
quejas tumba los correos que importan, avisos de pago incluidos.

- **`welcome`** es el único que puede ir sin sesión, porque en el alta con
  verificación todavía no la hay. A cambio, la dirección tiene que ser un
  **alta real de los últimos 15 minutos** y el nombre se toma de `profiles`,
  **ignorando el de la petición**. Quien llame no elige ni a quién ni qué.
- **Todo lo demás no-`admin_*`** (aprobaciones, reclamaciones, invitaciones,
  acceso admin) exige **administrador comprobado dentro de la función**, no
  `verify_jwt`. La clave de servicio también vale, para procesos del servidor.
- **No rompe ningún flujo**: las tres llamadas de usuario (`ClaimProfileButton`,
  `PartnerApplyPage`, `RecruitPage`) mandan tipos `admin_*`, cuyo destinatario
  ya lo ponía el servidor. El resto sale de paneles de administrador.
- `handle_new_user` rellena `email` y `full_name` en cada alta, así que la
  bienvenida sigue teniendo de dónde leerlos. Los 5 perfiles sin correo son un
  lote sembrado el 03/05/2026; los 13 posteriores lo tienen todos.
- **Lo que NO se pudo probar de extremo a extremo**: el envío real de una
  bienvenida, porque haría falta un alta de hace menos de 15 minutos y el
  último es de agosto. Sí se comprobó que la consulta casa y devuelve el
  nombre; lo único no ejercitado es la constante de tiempo.

Pruebas (sin credenciales, con `net.http_post`): `welcome` a dirección ajena
→ **`{"sent":false,"motivo":"no procede"}`** · `claim_approved` → **403** ·
`invitacion_perfil` → **403**.

### Los correos ya salen del color de la marca (27/12/2026)
Las plantillas pintaban el degradado `#f97316→#d946ef`, el naranja heredado, así
que **los correos salían de otro color que la web**. Cambiado por instrucción
explícita del propietario a los valores reales de `src/index.css`: `--brand`
**#E5127D** y `--brand-secondary` **#C026D3**. Eran tres sitios, todos en
`send-email`: la cabecera, el enlace del pie y los botones.

- **En la web no se notaba y aquí sí**, que es por lo que duró tanto: `#f97316`
  es un alias que `tailwind.config.js` ya resuelve al rosa, pero en un correo el
  hex va literal.
- **De paso, un fallo que solo se ve de cerca**: Outlook **no pinta
  `linear-gradient`**. Sin un `background` plano que lo preceda, el texto blanco
  de la cabecera y de los botones se quedaba sobre nada. Ahora va el color sólido
  primero y el degradado después, así que el que no entienda el segundo se queda
  con el primero. **Si se toca una de esas tres líneas, mantener el orden.**
- Comprobado mandando un resumen de moderación de verdad (3 reportes de prueba,
  insertados y borrados después): `{"sent":true,"destinatarios":2}`.

### `send-admin-invite` no funcionaba desde siempre (28/12/2026)
Salió al desplegarla, no al leerla. Pedía `profiles.name`, **columna que no
existe** (es `full_name`), así que PostgREST devolvía 400, `profileErr` se
rellenaba y la función respondía **«Acceso denegado» a cualquiera**, superadmin
incluido. Invitar a un administrador por correo **nunca ha funcionado** por esta
vía.

- Es la **tercera vez** que el mismo fallo aparece en este proyecto
  (`emitir_factura`, `mapProfile`, y ahora esta). En el cliente no se nota
  porque en JavaScript una propiedad ausente es `undefined` y el `||` sigue;
  **en PostgREST es un 400 y en SQL una excepción.** Al tocar `profiles`,
  comprobar la columna antes de escribirla.
- De paso se le pusieron los colores de marca: se había quedado fuera del
  cambio del 27/12 y llevaba el degradado naranja **sin color sólido previo**,
  que es lo que Outlook no pinta.

**Desplegadas las 7 que faltaban**, cada una con su `verify_jwt` leído antes:
`send-admin-invite` v10 (true) · `create-donation-checkout` v2 (true) ·
`create-module-checkout` v2 (false) · `create-points-checkout` v2 (true) ·
`create-subscription-checkout` v7 (false) · `create-paypal-order` v19 (true) ·
`send-email` v11 (false). Las cinco de cobro importan de `../_shared/`, así que
hay que subir los tres ficheros con la ruta del repositorio (`supabase/functions/...`)
o los imports relativos no resuelven.

`send-email` se probó con tres sondas sin credenciales (`net.http_post`), no
dando el despliegue por bueno: `welcome` a dirección ajena → `{"sent":false,
"motivo":"no procede"}` · `claim_approved` → **403** · `admin_resumen` con
cifras inventadas → `{"sent":false,"motivo":"nada que resumir"}`. Tres
respuestas distintas y correctas prueban que el módulo carga; un error de
transcripción habría reventado las tres.

**Entrega real confirmada** (28/12/2026), por instrucción del propietario: un
`admin_dispute` de prueba devolvió `{"sent":true,"destinatarios":2}`. No se
puede probar con un tipo que no sea `admin_*` —desde el cierre del relay esos
exigen administrador comprobado **dentro** de la función y los secretos no se
leen desde la sesión—, así que el único camino sin credenciales mete una alerta
falsa en el buzón de los dos administradores. Conviene avisarles antes.

### A `hola@bailanow.com` ya se puede RESPONDER (26/12/2026)
Hasta ese día el dominio **enviaba pero no recibía**: no había MX en la raíz
(solo en `send.bailanow.com`, que es el sobre de Amazon SES que usa Resend).
Cuatro plantillas piden que se responda —`invitacion_perfil`, `claim_rejected`,
`claim_needs_info` y `acceso_admin`— y **esas respuestas rebotaban**. En la
invitación era lo más grave: un correo no solicitado cuya única vía de baja no
funciona es spam, y una queja basta para quemar la reputación del dominio y
llevarse por delante los avisos de pago.

Resuelto con **Cloudflare Email Routing** (gratis): `hola@bailanow.com` →
`solfamendez41@gmail.com`. El destino ya estaba verificado en la cuenta, así
que no hizo falta confirmar nada.

- **El SPF de la raíz NO afecta a Resend**, y por eso se pudo activar sin
  riesgo. SPF se comprueba contra el **sobre** (Return-Path), que Resend pone
  en `send.bailanow.com` — de ahí que su SPF viva en ese subdominio y no en la
  raíz. Es justo el detalle que parecía peligroso y no lo era. Con `aspf=r` en
  el DMARC, un subdominio alinea igual.
- Email Routing añadió a la raíz: 3 MX a `route{1,2,3}.mx.cloudflare.net`, el
  TXT `v=spf1 include:_spf.mx.cloudflare.net ~all` y el DKIM `cf2024-1`.
  **No tocó nada previo**: los de `send.` y `resend._domainkey` conservan su
  fecha del 20/05/2026, y sigue el TXT de Google.
- **Comprobado tras activarlo** que el envío no se rompió: `send-email` sigue
  devolviendo `{"sent":true}` a `delivered@resend.dev`.
- En los destinos de la cuenta hay además `olfamendez41@gmail.com` (una errata,
  sin verificar). No estorba; se puede borrar desde el panel.

## Revocar EXECUTE: `from anon, authenticated` NO BASTA
La trampa que más caro salió de toda la auditoría. `CREATE FUNCTION` concede
EXECUTE a **PUBLIC** por defecto, y `anon` lo hereda por ser miembro de PUBLIC.
Revocar solo de `anon, authenticated` deja esa concesión intacta.

Se ve en el ACL — la entrada **`=X/postgres`**, con destinatario vacío, ES PUBLIC:

```
asentar_puntos   {=X/postgres, postgres=X/postgres, service_role=X/postgres}   ← anon SÍ podía
add_to_wallet    {postgres=X/postgres, service_role=X/postgres}                ← anon NO podía
```

**Era explotable**: con `set local role anon`,
`select acreditar_recarga_puntos(<usuario>, 'puntos_50', '<texto>')` devolvía
`{"repetida": false, "puntos": 600, "saldo": 600}`. Cualquiera en internet podía
acreditarse el pack de 50 € sin pagar, por `/rest/v1/rpc/` con la clave anon, que
va en el paquete del navegador. `asentar_puntos` solo la frenaba un `CHECK` sobre
`origen` — eso no es una autorización.

- Ninguna de las dos comprueba admin ni `auth.uid()` **a propósito**: las llama el
  webhook de Stripe con la clave de servicio. Tenían que ser inalcanzables, no
  defendidas por dentro.
- **Regla**: al revocar, `from public, anon, authenticated`. Y verificar con
  `has_function_privilege('anon', ..., 'execute')` — mirar que `anon` no salga en
  el ACL **no vale**.
- Revocadas también `recalcular_scores_tv`, `limitar_ritmo` y
  `auto_create_payouts`. **No** se tocaron `suspender_usuario`,
  `cerrar_periodo_tv` ni `approve_creator_application`: llevan `is_admin()`
  dentro. `registrar_minutos_tv` y `dance_add_points` las llama el navegador y se
  defienden con `auth.uid()`.

## Las 83 funciones abiertas a `anon`: el número no es el dato
El linter avisa de 83 funciones `security definer` ejecutables por `anon`. El
número asusta y por sí solo no dice nada: la mayoría **debe** ser ejecutable (las
llama el navegador) y muchas se defienden por dentro. Lo que importa es el cruce
**escribe Y no comprueba quién llama**: 11 de 83.

Y de esas 11, **ocho son funciones de trigger** (devuelven `trigger`), que
PostgREST no deja llamar por `/rest/v1/rpc/` — así que no son alcanzables.
`verificar_por_entrada` es una de ellas, justo la que más asusta por nombre
(verifica la presencia por el QR de entrada, que es lo que abre el módulo social).

Quedan tres alcanzables:
- `cleanup_rate_events` y `limpiar_checkins` → **cerradas**. Son de pg_cron. Sin
  exagerar el alcance: la primera solo borra eventos de más de 7 días y el
  limitador mira ventanas mucho más cortas, así que **no desarmaba el limitador**;
  la segunda solo borra presencias ya caducadas. No eran agujeros.
- `track_video_ad` → **sigue abierta a propósito**: la llama el reproductor VAST y
  los anuncios se sirven también sin sesión. El **reparto a creadores NO sale de
  aquí** (`calcular_reparto_tv` lee `tv_ad_impressions`, que alimenta
  `record_tv_ad_impression`, y esa sí comprueba al llamante). Lo inflable son los
  contadores de `video_ads`: las cifras que vería o se le facturarían a un
  anunciante. Acotada a los cuatro eventos válidos y a anuncios activos.
  **Lo que eso no arregla**: contar impresiones desde el cliente es falsificable
  por diseño. La solución real (impresiones firmadas por el servidor) hay que
  decidirla **antes** de vender la primera campaña.

**Corrección del 26/12/2026**: la frase de arriba que decía que
`record_tv_ad_impression` «sí comprueba al llamante» **era falsa**, y era la
pieza sobre la que se apoyaba la conclusión de que el reparto estaba a salvo.
Ver «Las impresiones de anuncios eran fabricables».

Revisada y **correcta**: `validate_admin_invitation` exige el token (un uuid, no
enumerable), tiene que ser abierta porque quien visita la invitación aún no tiene
sesión, y quien tiene el token es el invitado.

SQL: `supabase/repaso-funciones-abiertas-a-anon.sql`

## Avisos del linter: dos cerrados, uno que no es SQL
- **`search_path` mutable** en `f_unaccent` y `tv_marcar_publicacion` → fijado a
  `''`. Ojo con `f_unaccent`: es `IMMUTABLE` y sostiene `tv_titles_trgm_idx`. Se
  pudo fijar sin riesgo **solo porque su cuerpo ya está cualificado**
  (`extensions.unaccent('extensions.unaccent', $1)`), así que no cambia ni un
  resultado y el índice sigue válido. Si alguna vez se edita ese cuerpo y se deja
  un nombre sin cualificar, el índice pasaría a mentir.
- **`pg_net` en `public`** → movida a `extensions`. No admite
  `ALTER EXTENSION ... SET SCHEMA` (no es reubicable): hay que tirarla y
  recrearla, y eso solo es seguro con la cola vacía. **Era cosmético**: sus
  funciones ya vivían en el esquema `net`; el aviso mira dónde está *registrada*
  la extensión, no dónde están sus objetos.
- **`auth_leaked_password_protection`** → **NO se puede por SQL**. Es config de
  Auth: panel → Authentication → Sign In / Providers → Password → "Leaked
  password protection", o `PATCH /v1/projects/{ref}/config/auth` con
  `password_hibp_enabled = true`. **Sigue pendiente.**

SQL: `supabase/permisos-execute-y-avisos-del-linter.sql`

## Tablas cuyo GRANT solo salvaba el RLS
Siete tablas salen en el linter con RLS activo y **cero políticas**. Eso ya es
*denegar todo*, así que están cerradas y el aviso es informativo. El problema
estaba en otro sitio: **cuatro de ellas además concedían privilegios a `anon`**.
Mientras el RLS siga puesto no se lee nada; el día que alguien lo desactive
—migrando, depurando, restaurando— quedan abiertas. El GRANT es la bomba, el RLS
solo la tapa.

- `venues_backup_20261208` era la peor: copia de `venues` con `whatsapp`, `email`,
  `owner_id` y `address`. **La tabla no se borra** (es un respaldo; borrar datos no
  lo decide Claude), pero se le quitó el GRANT.
- `verification_codes`: sin RLS, cualquiera leería los códigos sin usar de
  cualquier cuenta — eso es tomar cuentas ajenas.
- `translations` solo la toca la Edge Function `translate` con clave de servicio,
  que no pasa por estos permisos; `_migrations` no pinta nada en el cliente.
- `idempotency_keys`, `paypal_order_breakdown` y `rate_events` ya estaban sin
  GRANT: su "RLS sin políticas" es **deliberado** (solo clave de servicio).

## Caducidad de puntos y limpieza: lo que faltaba era el apunte, no el gasto
El **gasto** de puntos caducados ya estaba cerrado: `asentar_puntos` caduca el
regalo vencido al principio de cada operación (dejando su apunte con origen
`caducidad`) y `mis_puntos` no lo enseña aunque la limpieza no haya pasado.

Lo que faltaba es el **usuario que no vuelve**: su fila se queda con
`saldo_regalo > 0` para siempre y el libro mayor nunca registra la caducidad.
`caducar_puntos_regalo()` lo cierra (cron `bailanow-caducar-puntos`, 06:20 — el
regalo caduca a las 06:00). `limpiar_match()` borra `recarga_qr` y
`match_eventos` con 7 días de margen (`bailanow-limpiar-match`, 06:40). Borrar un
QR caducado **no** permite reusarlo: el canje se decide con un `UPDATE`
condicionado y sin fila afecta a 0 filas. **`vales_local` no se toca**: son vales
en papel, con caducidad larga, y tocan dinero.

## Direcciones postales en campos públicos
`city` y `location` son texto libre y se conceden a `anon`. Un perfil tenía ahí
su **dirección completa** (vía, número, barrio y código postal). Se normalizó a
la ciudad —no se borró: es lo que el campo pide y lo que usan filtros y mapas— y
`trg_profiles_sin_direccion` impide que vuelva a entrar.

**Aviso para quien edite ese patrón**: la primera versión usaba cuantificadores
perezosos (`[^,]{2,}?`) y **no casaba nada**, ni siquiera la dirección que lo
motivó — el trigger estaba puesto y era decorativo. En las expresiones regulares
de Postgres (ARE) la preferencia de longitud de **toda** la expresión la fija el
primer cuantificador, así que mezclar `\s+` goloso con uno perezoso no se
comporta como en PCRE. Lo detectó una prueba, no leerlo. Si se toca, se vuelve a
probar con casos.

SQL: `supabase/limpieza-grants-cron-y-direcciones.sql`

## Formularios públicos: forma, no puerta cerrada
Cinco tablas aceptaban `INSERT` con `with check (true)`. Son formularios públicos
de verdad (newsletter, solicitudes, analítica), así que **no se cerraron: se les
puso forma**. Lo que no era solo spam:

- `creator_applications.status` venía del cliente — se podía dar de alta una
  solicitud **ya marcada como `approved`**; y `user_id` no se comprobaba, así que
  se podía solicitar a nombre de otra persona. Ahora el alta exige `pending` y
  `user_id` nulo o el propio.
- `partner_inquiries.status` igual: una consulta que nace `answered` no la ve
  nadie en la bandeja.
- `page_views.user_id` no se comprobaba: se podían atribuir visitas a otro
  usuario.
- `bot_logs` tenía además `SELECT using (true)` — lectura pública. Es tabla
  muerta (0 filas, nadie la escribe): se le quitaron las dos políticas abiertas.
- `channel = 'web'` se puede fijar en la política de cliente porque
  whatsapp/instagram/email entran por Edge Functions **con clave de servicio, que
  salta el RLS**.
- `newsletter_subscribers` mantiene el UPDATE solo para admin **a propósito**:
  abrirlo para que el `upsert` del formulario completase su segunda mitad dejaría
  a cualquiera sobrescribir la fila de cualquier suscriptor. El formulario pasó a
  `insert` tratando el **23505 como éxito** — ya estar suscrito es el resultado
  que se buscaba.

## El guardia de `push_notification` rompía el contacto con el partner
`push_notification` lleva dentro «si `auth.uid()` no es nulo, es distinto del
destinatario y no eres admin → No autorizado». La intención es buena, pero **tres
triggers la usan para avisar a la OTRA parte**, y ahí el guardia se vuelve en
contra: el remitente nunca es el destinatario, salta la excepción y **deshace el
insert entero**.

- **Efecto real**: un visitante **con sesión** no podía contactar con el partner
  de su ciudad. Sin sesión sí, porque entonces `auth.uid()` es nulo y el guardia
  no se activa. Por eso no se había notado: fallaba justo para los registrados.
- El mismo fallo está **latente** en `notify_escrow_sale` (inserta el pagador, se
  avisa al cobrador). No se manifiesta porque en `escrows` no escribe nadie aún.
- `notify_partner_withdrawal` **no** estaba afectada: el estado lo cambia un admin
  o el propio partner. Es AFTER UPDATE y su `if new.status is distinct from
  old.status` es esencial — sin él avisaría en cualquier actualización.
- Arreglo: `push_notification_sistema()`, sin comprobación de llamante y con el
  EXECUTE revocado a `anon`/`authenticated`, para que solo la usen los triggers.
  **No se aflojó** el guardia de `push_notification`.
- Detalle que salió al probarlo: `authenticated` **ni siquiera tiene EXECUTE**
  sobre `push_notification`, así que su guardia interno nunca protegió de
  llamadas directas de usuarios — solo estorbaba a los triggers. Se deja como
  defensa en profundidad.
- En `escrows` el SQL del repositorio referencia `new.concept`, **columna que no
  existe**: tal cual, el trigger reventaría al primer insert.

SQL: `supabase/escrituras-abiertas-y-avisos.sql`

## `profiles.lat/lng` legible por anon NO era un agujero
Quedó marcado como tal en la auditoría y **era una falsa alarma**: las
coordenadas salen de `resolveCityCoords(form.city)`, o sea del **nombre de la
ciudad**, no del GPS ni de una dirección. Comprobado contra los datos: 10 perfiles
con coordenadas y solo **4 pares distintos**, todos centroides de ciudad
(Madrid 40.4168,-3.7038 · Barcelona 41.3851,2.1734 · Sevilla · Cádiz). No revelan
nada que no diga ya `city`, que es pública de todos modos.

**El riesgo estaba en el campo de texto, no en las coordenadas**: `city`/`location`
son texto libre y se publican a `anon`, y un perfil tenía ahí su dirección postal
completa. **Ya corregido** — ver "Direcciones postales en campos públicos".

Lo que sigue en pie: si algún día `lat/lng` se conectan al GPS real, el permiso
actual sí pasaría a filtrar ubicación precisa, porque los mapas pintan a las
personas con `PUBLIC_PROFILE_COLUMNS`, que incluye `lat,lng`.

## Las 3 vistas `security definer` son falsos positivos (comprobado)
Es el único aviso de nivel **ERROR** que queda, y lo seguirá siendo: las tres
vistas llevan su propio filtro dentro, que es justo **por lo que** son security
definer — así no aplican el RLS de `profiles` y recursan.

- `profiles_self` → `WHERE id = auth.uid()`
- `profiles_admin` → `WHERE is_admin()`
- `tv_lessons_publicas` → `security_invoker = false` a propósito (ya documentado)

Probado con `set local role anon`, no de palabra: las dos primeras devuelven
**0 filas y 0 correos** para un visitante sin sesión, pese a exponer `email`,
`whatsapp` y `wallet_balance` en su lista de columnas. **No hay que "arreglar"
este aviso**: quitarle el definer rompería las vistas.

## El muro (feed social tipo Instagram, `/muro`)
Se **extendió `posts`**, que ya existía vacía y sin usar, en vez de crear otra tabla. Sus
columnas heredadas se conservan: `content` es el texto, `city` el lugar, `likes` el contador.
No confundir con `community_posts`, que es el tablón de anuncios de texto con moderación previa.

Su política `Users can insert posts` tenía `with check (true)`: cualquiera podía publicar a
nombre de otra persona, incluso sin sesión.

- Contadores guardados en la fila y mantenidos por triggers. Contarlos al vuelo obliga a una
  consulta por publicación en cada carga del feed.
- Un negocio publica desde la cuenta de quien lo gestiona, con `venue_id`. La autoría personal
  no se pierde nunca: si hay que moderar, se sabe qué persona lo subió.
- El bloqueo corta en todo: publicaciones, comentarios, likes y seguimientos, en los dos sentidos.
- El dueño de una publicación puede retirar comentarios ajenos en ella.
- Los comentarios se retiran marcando `deleted_at`, no borrando la fila: el contador se mantiene
  solo y queda rastro para moderación.
- Paginación por fecha, no por número de página: en un feed que crece por arriba, saltar de
  página repite o se salta publicaciones.

Tablas: `posts`, `post_likes`, `post_comments`, `user_follows` · SQL: `supabase/feed-social.sql`

## Puntos del match, recarga en barra y pantalla del local
Encima del módulo social hay una economía de puntos. Siete decisiones que no se
deducen del código:

- **Se cobra la CONDUCTA, no el sexo.** La petición original era cobrar a los
  hombres y dejar a las mujeres sin restricción: eso es discriminación directa
  por razón de sexo en el acceso a un servicio (Directiva 2004/113/CE, Ley
  15/2022) y además castiga el caso de uso — el chico tímido que da dos likes.
  **Cerrar un match es gratis siempre**, el primer like del día también, y el
  precio sube con los likes *sueltos* de esa noche. Quien busca a la persona
  con la que bailó no paga nunca; quien dispara a cuarenta perfiles, sí.
- **Los puntos NO son dinero.** Tabla aparte de `wallet_balance`, sin
  conversión a euros: si se pudieran retirar sería dinero electrónico y lo
  regula el Banco de España. Los **comprados** duran 12 meses y son
  reembolsables sin usar; los **regalados** por consumir caducan al cerrar la
  noche. Se gasta primero el regalo.
- **Consumir en barra renta el doble que recargar**: 2 puntos/€ frente a 1/€.
  La tarifa inicial (cerveza 5 / copa 10 / botella 30) hacía que pagar con
  tarjeta fuese hasta 10× mejor que consumir — lo contrario de lo que interesa.
- **La pantalla del local es ANÓNIMA por defecto.** Un nombre en una pantalla
  de discoteca delata a quien vino acompañado. El nombre solo sale si consienten
  **los dos**, dura 30 s, y cualquiera lo retira al instante. El aplauso
  funciona igual sin nombres. Ruta `/pantalla/:venueId`.
- **El camarero escanea al cliente, no al revés.** Un código impreso en la
  factura es un billete al portador: se queda en la mesa y se reenvía por
  WhatsApp. El cliente enseña un QR que **caduca en 30 s** y lo escanea el
  camarero desde su cuenta **nominal**, con tope por turno. El riesgo real no
  es el cliente listo: es el camarero que regala puntos a sus amigos.
- **Para la barra NO vale `presencia_valida()`**, que además exige seguir el
  local con antelación: eso protege la lista social, pero para cobrar estorba
  (quien no siguió el local 2 h antes no podría ni pagarse sus puntos). Para el
  dinero está `presencia_simple()`.
- **El canje de un solo uso se decide con UN solo `UPDATE`.** Leer y luego
  escribir se gana por carrera con dos móviles a la vez; lo que decide es
  cuántas filas afecta el `UPDATE` con la condición de estado. Vale para
  `recarga_qr` y para `vales_local`. Los vales guardan el **hash** del código,
  nunca el código.

Tablas: `match_puntos`, `match_puntos_mov` (libro mayor append-only),
`tarifa_puntos`, `puntos_packs`, `local_personal`, `recarga_qr`, `vales_local`,
`match_eventos` · SQL: `supabase/match-puntos-y-pantalla.sql`
Front: `src/lib/matchPuntos.ts`, `src/pages/PantallaLocalPage.tsx`,
`src/components/PuntosMatchPanel.tsx`, `src/components/BarraEscanerPanel.tsx`

La recarga con tarjeta ya funciona: `create-points-checkout` lee el precio de
`puntos_packs` con la clave de servicio y **no acredita nada**; los puntos los da
el webhook de Stripe (`metadata.type === 'points'`) llamando a
`acreditar_recarga_puntos()`, que es idempotente por el id de sesión. Acreditar
al crear la sesión regalaría puntos a quien abre el checkout y no paga.

## Cobro de mensajes extra: la tarifa existía, nada la cobraba
`tarifa_puntos` tenía la fila `mensajes_extra` desde que se montó la economía de
puntos y **nada la cobraba**. Ya está conectada (`trg_cobrar_mensajes_extra`).

- **Se cuentan los mensajes PROPIOS**, no los de la conversación entera. Contar
  los dos lados se puede **usar como arma**: basta inundar a alguien para que se
  quede sin poder contestar. Nadie paga por recibir.
- **La conversación es el par de personas, no `conversation_id`**: DirectThread no
  rellena esa columna, así que viene nula en todas las filas y agrupar por ella
  cobraría de más.
- Umbrales en `site_config` (`mensajes_gratis` 30, `mensajes_por_punto` 10). Se
  cobra en el **primero de cada tramo** (31, 41, 51…), no en cada mensaje.
- **`origen` es `gasto`, no `mensajes`**: el `CHECK` de `match_puntos_mov.origen`
  solo admite `consumicion|recarga|regalo|gasto|caducidad|reembolso|ajuste`. La
  primera versión usaba `'mensajes'` y el trigger reventaba con un 23514 **justo
  al enviar el mensaje 31** — lo descubrió la prueba, no leerlo. No se ensancha el
  `CHECK`: `gasto` es la categoría genérica y `motivo` ya dice de qué fue.
- **Sin puntos el mensaje no sale** (53400 deshace el insert). Eso obliga al front
  a distinguir ese error del de la política de `messages`: si no, quien se queda
  sin puntos lee "puede que ya no tengáis match" y cree que le han quitado el
  like. `estado_mensajes(otro)` permite avisar **antes** de que falle.

SQL: `supabase/cobro-de-mensajes-extra.sql`

## Módulo social de locales (presencia, match, chat, reputación)
Resuelve un caso concreto: bailas con alguien toda la noche y te vas sin saber su nombre.

**Las reglas viven en el RLS de Postgres, no en el cliente.** Un cliente que llame a la
API a mano no las salta. No mover ninguna de estas comprobaciones al frontend.

- **Reciprocidad** — solo ve quién estuvo en un local quien también estuvo allí, y solo
  mientras las dos presencias siguen vigentes (ventana móvil de 12 h, no día de
  calendario, para que una noche que cruza la medianoche siga contando). Sin esto la
  lista sería el historial de ubicación de personas reales, abierto a cualquiera.
- **Presencia verificada** — los hombres (y quien no declara género) necesitan que el
  local confirme que estuvieron, por QR de entrada o a mano desde su panel, Y seguir el
  local con un margen de antelación (`site_config.checkin_margen_seguir_minutos`, 120 por
  defecto). Sin cumplirlo no aparecen NI ven la lista.
- **Segunda capa que no depende del género declarado** — `profiles.solo_verificados`
  (activado por defecto): cada persona puede exigir que solo le aparezca gente
  verificada. La regla por género se puede rodear marcando "mujer"; esta no.
- **Caducidad** — la presencia caduca sola y `limpiar_checkins()` borra lo caducado a los
  7 días (pg_cron, `bailanow-limpiar-checkins`). Nunca hacer permanente este registro.
- **Chat solo con match** — `messages` exige like mutuo y ausencia de bloqueo. Antes su
  política era `auth.uid() = sender_id`: cualquiera podía escribir a cualquiera.
- **Reputación solo con elogio** — sin estrellas ni nota. Puntuar personas del 1 al 5 en
  contexto de ligue acaba en rankings de gente y en castigo por rechazar a alguien. Lo
  malo va por `user_reports`, que lo lee el equipo. Solo reseña quien coincidió.
- **Suspensión en dos mitades** — `suspender_usuario()` corta lo social (BD) y la Edge
  Function `moderar-cuenta` cierra el acceso en `auth` y sus sesiones abiertas. Si la
  segunda falla hay que decirlo, no dar la cuenta por cerrada.

Tablas: `venue_checkins`, `venue_follows`, `user_blocks`, `user_reports`,
`dance_reviews`, `moderation_actions` · se reutilizan `partner_likes` y `messages`.

Funciones clave: `presencia_valida`, `estuve_en`, `exijo_verificados`, `hay_bloqueo`,
`hay_match`, `puede_resenar`, `quien_estuvo`, `mi_estado_en_local`,
`presencias_del_local`, `confirmar_presencia`, `mis_conversaciones`, `mis_matches`,
`reportes_admin`, `suspender_usuario`, `esta_suspendido`, `config_num`.

Una política RLS que consulta su propia tabla recursa sin fin: por eso `estuve_en()` va
con `security definer`.

SQL en `supabase/`: `quien-estuvo-aqui.sql`, `chat-con-match.sql`,
`presencia-verificada.sql`, `moderacion-y-automatismos.sql`, `reputacion-de-baile.sql`,
`cierre-disputas-resenas-acceso.sql`.

Pendiente: avisos push de mensaje nuevo (necesita Firebase).

### El resumen diario de reportes YA ESTÁ (26/12/2026)
Un correo por cada reporte era ruido, y el ruido se acaba ignorando. Ojo al
punto de partida, que el documento daba por otro: **no había ningún trigger en
`user_reports`** — el aviso lo disparaba el NAVEGADOR desde cuatro sitios
(`PostCard`, `DanceReviews`, `DirectThread`, `VenueCheckIn`).

- **Un reporte suelto ya no manda correo**: espera al resumen. A partir de
  **3 sobre la misma persona** sí se avisa al momento, que es cuando deja de
  ser un roce y pasa a ser un patrón. El umbral es `REPORTES_URGENTE` en
  `send-email`, el mismo que ya usaba la plantilla para pintarlo en rojo.
- **El cliente no se tocó.** Sigue llamando igual; quien decide si sale o no es
  el servidor. Así no hay cuatro sitios que mantener de acuerdo.
- **Los números del resumen NO se creen lo que venga en la petición**: los
  calcula `resumen_reportes()` en la BD. Los tipos `admin_*` no piden
  credenciales a propósito (los dispara un usuario al reportar), así que sin
  esto una llamada falsa podría inventarse una crisis de moderación. Probado:
  un resumen con cifras inventadas en el cuerpo **no se manda**.
- **Sin nada que contar no manda nada.** Un resumen vacío diario enseña a
  ignorarlo, y el día que traiga algo tampoco se leerá.
- Cron `bailanow-resumen-reportes`, **09:10 UTC**: a primera hora útil, no de
  madrugada. Minuto 10 y no en punto porque las tareas en punto compiten.

Probado de extremo a extremo, no por lectura: con 3 reportes de prueba
(insertados y borrados después) el correo salió — `{"sent":true,"destinatarios":2}`.

SQL: `supabase/resumen-diario-de-reportes.sql`

## BailaNow TV: vídeo, reparto y algoritmo
**El precio del vídeo no es el riesgo; los derechos de la música sí.** Cloudflare Stream
cuesta 5 $/1.000 min almacenados y 1 $/1.000 min entregados (se cobra por tiempo VISTO, y
un vídeo que carga sin verse también se factura). Con 500 suscriptores son ~65 $/mes.

- **El catálogo de pago NO va en YouTube.** "Oculto" no es privado: quien tenga el enlace
  lo ve, y un plan de pago deja de vender. Además Content ID reclama la música comercial
  de las clases y puede borrarte el catálogo. YouTube es para tráilers y captación.
- **URLs firmadas**: `tv-upload` crea el vídeo con `requireSignedURLs` y `tv-playback`
  emite una firma corta solo tras comprobar la suscripción. El UID no basta para ver nada.
- **`tv_lessons` tiene RLS**: solo la leen su creador y los admins. El público va por la
  vista `tv_lessons_publicas`, con **`security_invoker = false` a propósito** — con `true`
  la vista aplicaría ese RLS y el catálogo saldría sin clases. La vista oculta `video_uid`
  y filtra los títulos sin publicar; `video_url` sí se expone porque son URLs externas ya
  públicas. Cualquier consulta nueva de lecciones desde el cliente va a la vista.

**Reparto de ingresos (modelo Spotify, no YouTube Ads).** `tv_progress` NO sirve: guarda
una fila por usuario y clase con la última posición y se sobreescribe — es un marcapáginas.
- `tv_watch_events` es el contador: append-only, y solo escribe `registrar_minutos_tv()`
  (security definer). El servidor recorta cada latido a 60 s, con tope diario por clase
  (su duración) y tope global por persona (`site_config.tv_tope_diario_segundos`).
- Suscripciones a prorrata por minutos vistos *por suscriptores*; anuncios por impresiones.
  Solo creadores aprobados en `creator_monetization`.
- `cerrar_periodo_tv()` **congela** el mes en `tv_payouts`: un pago que se recalcula solo
  no es un pago. El redondeo a céntimos se cuadra contra la bolsa real.
- Al creador NO se le enseña un importe estimado del mes en curso: a prorrata depende de
  los minutos de los demás y cambiaría.

**Algoritmo (`recalcular_scores_tv`, pg_cron cada hora, score guardado en la fila).**
Ordena por MINUTOS VISTOS, no por reproducciones: contar clics premia el clickbait.
Logaritmos para que un éxito no congele el catálogo, ventana móvil de 30 días, y empujón
de 15 días a lo nuevo (sin él: 0 minutos → no aparece → nadie lo ve → nunca tiene minutos).
Búsqueda `buscar_tv` en español sin tildes; la tolerancia a erratas usa `word_similarity`
con umbral **0,4** explícito — el 0,6 por defecto descarta "bachta" y "regueton", y el GUC
no se puede fijar desde la función.

SQL: `tv-fase1-cloudflare-stream.sql`, `tv-monetization.sql`, `tv-reparto-por-minutos.sql`,
`tv-algoritmo-y-busqueda.sql` · Front: `src/tv/`, `src/tv/useWatchMeter.ts`,
`src/components/TvIngresosPanel.tsx`, `TvMonetizationAdminSection.tsx`

## Un hook mal colocado tiraba la aplicación entera
`DonationButton` llamaba a `useOcultarAlBajar()` **después** de su
`if (hidden || !consent) return null`. En las rutas de `HIDE_PREFIXES`
(`/auth`, `/dashboard`, `/chat`, `/wallet`, `/admin`, `/partner`, `/practicar`,
`/pago-exitoso`) el componente salía antes y React contaba N hooks; al navegar a
cualquier otra ruta contaba N+1 y lanzaba *"Rendered more hooks than during the
previous render"*. Lo recogía el `ErrorBoundary` y el usuario veía **"Algo salió
mal"** — la aplicación entera, no el botón.

- **Síntoma por el que se encontró**: no se podía entrar al superadmin. Se hacía
  login en `/auth`, la app redirigía, y el salto rompía. El login funcionaba; lo
  que no sobrevivía era la navegación posterior.
- **Por qué no salía en las pruebas**: un barrido de 41 rutas en pestaña nueva da
  cero fallos. El componente se monta de cero en cada carga y el número de hooks
  es coherente **dentro de ese montaje**. Solo rompe al NAVEGAR de una ruta
  oculta a una visible, que es justo lo que no hace quien prueba rutas sueltas.
  Reproducido con Playwright (`/auth` → `/`) antes de tocar nada.
- Aprovechando el arreglo, el botón también se oculta con el menú lateral
  abierto: es `fixed` y se montaba encima, tapando la fila de la radio.
- **Las reglas de los hooks no son estilo: el orden ES la identidad de cada
  hook.** El proyecto no tenía linter, así que nada lo habría avisado. Ahora sí:
  `npm run lint:hooks` (`.eslintrc.hooks.json`, solo la regla
  `react-hooks/rules-of-hooks`). Comprobado que la regla dispara de verdad con un
  fichero roto a propósito — un linter que calla puede ser uno que no mira.
  Pasado sobre todo `src/`: **era el único sitio**.

## SEO: el sitemap se dejaba fuera medio catálogo
`supabase/functions/sitemap/index.ts` generaba 66 URLs con **cero locales, cero
eventos y cero perfiles**. Solo entraban artistas. La causa era de una palabra:
las consultas pedían `updated_at`, y esa columna **solo existe en `artists`**. En
`venues`, `events` y `profiles` no existe, así que PostgREST devolvía 400 y el
`catch { return [] }` se lo tragaba en silencio.

- **Un `catch` que devuelve vacío convierte un error en un dato plausible.** El
  sitemap seguía siendo válido y nadie vio nada raro. Ahora `sbGet` **registra**
  la ruta y el estado del fallo; sigue sin tumbar el sitemap (mejor incompleto
  que ninguno), pero deja rastro en los logs.
- Resultado: de 66 a **267 URLs** — 77 locales, 7 eventos futuros, 43 artistas,
  16 perfiles y 78 guías `donde-bailar`. Las ciudades salen ahora también del
  catálogo real de locales, no solo de una lista fija y los partners.
- `events.date` es **texto** con formatos mezclados (`2026-06-15` y
  `2026-06-20 22:00:00+00`). Filtrar en PostgREST contra un ISO completo dejaba
  fuera los eventos de HOY, porque `"2026-12-25" < "2026-12-25T23:10:00Z"` como
  cadena. Se filtra por los 10 primeros caracteres, lo único común a los dos.
- **Las fichas no tenían meta propio**: `/venues/:id` renderiza `VenuesPage`, que
  ponía el título de la LISTA, y `/artistas/:id` no tenía ninguno. Para Google
  cada ficha era la misma página. Añadido `useSeo` por entidad + JSON-LD
  (`NightClub`/`DanceSchool`/`Restaurant`, `Person`/`MusicGroup`) y migas de pan,
  con `src/hooks/useJsonLd.ts`.
- **`aggregateRating` solo si hay reseñas de verdad.** Marcar una nota inventada
  es motivo de penalización manual de Google, no un detalle cosmético.
- Lo que el código **no** puede hacer: darte de alta en Search Console (hace
  falta tu cuenta de Google; el hueco de `google-site-verification` ya está en
  `index.html`) ni garantizar posiciones. Indexar es condición necesaria, no
  suficiente.

### El meta en el navegador NO basta: hay que prerenderizar
`useSeo` arregla el título **después** de que React arranque. Eso deja dos
agujeros que no se ven mirando la web en un navegador:
1. Google indexa el JS, pero en una **segunda pasada** que tarda días o semanas.
2. **WhatsApp, Facebook y Twitter no ejecutan JavaScript NUNCA.** Compartir el
   enlace de un local enseñaba el título genérico de BailaNow. En una app de
   baile, donde los enlaces vuelan por WhatsApp, eso cuesta visitas de verdad.

`scripts/gen-prerender.mjs` escribe en el build `dist/venues/<id>/index.html`
(y artistas, eventos y las páginas fijas) con el **mismo bundle** y la cabecera
correcta más JSON-LD. **No hay código ejecutándose en producción: es HTML
estático.**

- Funciona porque en Vercel **el sistema de ficheros tiene prioridad sobre los
  `rewrites`** — está en su documentación, literal: *"the filesystem takes
  precedence over rewrites"*. Si algún día dejara de cumplirse, no se rompe
  nada: la reescritura de SPA sirve `index.html` como siempre.
- Los datos vienen de la Edge Function **`seo-data`** (pública, `verify_jwt:
  false`), para que el build **no necesite ninguna clave**, igual que `sitemap`.
- **El script es no-fatal**: si la descarga falla, avisa y el build sigue. Un
  sitio sin prerenderizar funciona como antes; un build roto no despliega nada.
- El mapa de las páginas fijas vive en **`src/seo/rutas-publicas.json`** y lo
  leen los dos lados (`RouteSeo` en el navegador y el script en el build). Dos
  copias se habrían separado en la primera edición.
- **Los ids de artista NO son uuids** (`ga1`, `d5`…). Cualquier regex que asuma
  uuid para contar o filtrar fichas de artista miente — ya pasó al verificar.
- `aggregateRating` solo con reseñas reales, también aquí.

### Las dos listas tienen que ir a la par (y diez páginas no iban)
`src/seo/rutas-publicas.json` (lo que se prerenderiza) y `STATIC_URLS` del
sitemap son **dos listas de las mismas páginas**. Si se separan, el resultado es
silencioso en los dos sentidos: una página con título propio fuera del sitemap
no tiene por dónde ser descubierta, y una del sitemap sin título compite con
las demás por el mismo texto genérico.

Se habían separado en las dos direcciones:
- **Faltaban en el sitemap** `/radio`, `/parejas`, `/retos`, `/precios`,
  `/explorar` y `/muro`. Ya añadidas (266 → 272 URLs).
- **Servían el título de la portada** `/venues`, `/eventos`, `/artistas`,
  `/cerca`, `/muro`, `/unete`, `/membresias`, `/partner/aplicar` y las tres
  legales. `/tv` no tenía meta de ninguna clase.

Esas diez **sí** fijan su meta en su componente, así que en un navegador se ven
bien y el fallo no se nota: lo ven Google en la primera pasada y WhatsApp, que
no ejecuta JavaScript. El mapa las marca con **`soloHtml`** y `RouteSeo` las
salta — el navegador se comporta igual que antes y solo cambia el HTML del
build. **El canonical sí se escribe para todas**, porque `usePageMeta` no lo
pone (solo `useSeo`). Si se cambia el título en el componente, hay que cambiarlo
también en el mapa.

**El prerenderizado va en dos mitades.** Las páginas fijas salen del
repositorio y no dependen de la red, pero colgaban de la misma llamada que las
fichas: si la descarga fallaba se quedaban sin cabecera sin tener por qué. Con
la red caída ahora se escriben 66; antes, cero.

### `/sitemap.xml` se sirve del BUILD, no de la función en vivo
Hay **dos** mecanismos y solo gana uno. `scripts/gen-sitemap.mjs` escribe
`public/sitemap.xml` en el build (Vite lo copia a `dist/`), y `vercel.json`
además tiene una reescritura de `/sitemap.xml` a la Edge Function. Como **el
sistema de ficheros gana a los `rewrites`**, lo que sirve bailanow.com es el
**fichero del build**; la reescritura solo entra si ese fichero no existe,
es decir, cuando la generación falló (que es no-fatal a propósito).

- **Consecuencia práctica**: redesplegar la Edge Function **NO cambia** lo que
  ve Google. Hace falta un build. Si al tocar el sitemap los números no cuadran,
  comparar las dos fuentes antes de buscar el fallo en otro sitio:
  `https://www.bailanow.com/sitemap.xml` (la del build) contra
  `https://<ref>.supabase.co/functions/v1/sitemap` (la viva).
- Es un buen montaje, aunque salga por accidente: lo normal es un fichero
  estático y fiable, y si su generación falla queda la función como red.
- **Un local nuevo no entra en el sitemap hasta el siguiente despliegue.** Con
  despliegue en cada push no suele importar, pero conviene saberlo.

### Las fichas ocultas le decían a Google que eran la PORTADA (28/12/2026)
Salió al revisar Search Console, que daba la ficha de HOMERUN como **«Página
alternativa con etiqueta canónica adecuada»** y no indexada, con *canonical
declarada por el usuario: `https://bailanow.com/`*.

En HOMERUN era **dato viejo** (último rastreo del 13/12, anterior al arreglo
del canonical): hoy sirve el suyo, comprobado en producción. Pero tirando del
hilo apareció el caso que **sí sigue vivo**: una ficha oculta o inexistente
cae en el HTML de respaldo del SPA, que **declara el canonical de la portada**.
O sea que por cada una le estábamos diciendo a Google «esta URL es en realidad
la portada». No es un caso raro: **73 locales y 9 artistas** tienen
`deleted_at`.

- `useSeo` admite ahora `noindex`. Pone o **quita** la etiqueta: en un SPA el
  `<head>` persiste entre rutas, y un `noindex` pegado despublicaría la ficha
  siguiente. Por eso las fichas válidas pasan `noindex: false` explícito.
- **Mientras carga NO se marca.** Con `loadingVenue`/`loadingDb` todavía a
  true se pasa `{}`: el renderizador de Google podría ver el `noindex` antes
  de que llegue la fila y despublicar una ficha buena.
- Lo correcto de verdad sería un **410**, pero con el SPA y los `rewrites` de
  Vercel toda ruta responde 200. `noindex` es el apaño estándar para esto.
- Comprobado que el HTML prerenderizado de una ficha buena **no** lleva la
  etiqueta.

**Cómo se comprobó producción desde aquí**: `net.http_get` desde Postgres (la
red de la sesión no alcanza bailanow.com, la BD sí). Una ficha oculta devolvía
**200** con el `<title>` y el `<link rel=canonical>` de la portada.

### Rutas gemelas: dos URLs para la misma página son contenido duplicado
Hay dos pares que sirven **exactamente la misma página**, y sin canonical
competirían entre ellas en Google:
- `/negocios` → canonical a **`/precios`**
- `/u/<id>` → canonical a **`/p/<id>`** (la que va en el sitemap)

El mapa `src/seo/rutas-publicas.json` admite un campo `canonical` opcional para
esto. **Solo** se pone cuando dos rutas son la misma página; en cualquier otro
caso el canonical apunta a la propia URL.

Los perfiles se prerenderizan con los **mismos campos que ya pinta `/p/<id>`** y
que están en `PUBLIC_PROFILE_COLUMNS`: prerenderizar no puede exponer ni un dato
más del que ya era público. Se excluyen admins y borrados, igual que el sitemap.

**El script no se fía de la fuente**: un nombre vacío generaba el título
`" · Madrid | BailaNow"`, que no es una página sino basura indexable. Cualquier
ficha cuyo título empiece por espacio o separador se descarta.

### Canonical: el fallo que le pedía a Google que no indexara
`useSeo` depende de `[title, description, path, image]`. Las páginas que no le
pasaban nada **no repetían el efecto al cambiar de ruta**, así que el canonical
se quedaba congelado en el de la primera carga: casi siempre
`https://bailanow.com/`. Es decir, media web le decía a Google *"esta página es
en realidad la portada"* — que es pedirle que la descarte. `RouteSeo` pasa
**siempre** `path`. Lo detectó una prueba en navegador, no leer el código.

## Las notas de las fichas estaban INVENTADAS (26/12/2026)
Síntoma: el único local con dueño real, HOMERUN GALLERY DISCO, no aparecía ni en
la portada ni en Google. Estaba en el **puesto 30 de 77** y el carrusel coge 12.

La causa: `venues.rating`/`reviews` y `artists.rating`/`reviews` traían números de
relleno. **No salían de ninguna reseña** — `reviews`, `dance_reviews` y
`class_reviews` tienen 0 filas las tres. 50 de 77 locales y 40 de 43 artistas
lucían 4,8-4,9 con cientos de reseñas que no existen.

El daño era doble, y la segunda mitad es la grave:

- **Hundía lo real.** Las dos listas de la portada ordenaban por `rating`, así que
  29 fichas de muestra tapaban al único negocio con dueño. De los 77 locales,
  **solo uno tiene `owner_id`**.
- **Se le enviaba a Google como `aggregateRating`.** Comprobado en el HTML de
  producción, no leyendo el código:
  `"aggregateRating":{"ratingValue":4.9,"reviewCount":678}` en una ficha con cero
  reseñas. Eso es *structured data* engañoso y la sanción va **al dominio**, no a
  la ficha. Candidato muy razonable a por qué no posicionaba nada.
- **El guardia estaba bien escrito y aun así no servía.** Los cuatro sitios que
  emiten el marcado (`gen-prerender.mjs`, `structuredData.ts`, `VenuesPage`,
  `ArtistProfilePage`) comprueban `rating > 0 && reviews > 0`, con el comentario
  correcto al lado. Lo que fallaba es la premisa: daban por hecho que `reviews`
  contaba reseñas de verdad. **Un guardia solo vale lo que valga el dato que mira.**

Arreglado poniendo las dos columnas a 0 donde no hay reseñas. **No se borraron a
ciegas**: están guardadas en `notas_inventadas_20261226` (155 filas), con RLS y
sin GRANT para nadie — la lección de `venues_backup_20261208`, donde el GRANT era
la bomba y el RLS solo la tapa.

### Ordenar por una nota que ya es 0 no ordena nada
Al ponerlas a 0 quedan **77 filas empatadas**, y `order by rating desc` con todo
empatado devuelve el orden que Postgres quiera: el carrusel se barajaría en cada
carga. Durante un rato HOMERUN salió el primero **por casualidad**, que es peor
que salir el último porque parece arreglado.

Se añadió `venues.reclamado`, columna **generada** (`owner_id is not null or
user_id is not null`), y las dos listas ordenan por ella primero. En un
directorio, que alguien haya reclamado la ficha dice mucho más que una nota —
es el criterio de Google Business. Al ser generada no se puede desincronizar.

`src/pages/HomePage.tsx`: `VenuesHomeRow` y `HomeSideRail`.

### Un `style` con puntos no lo encuentra ningún filtro
`venues.style` es `text[]`, pero HOMERUN traía los cuatro estilos pegados en UN
elemento: `{"Merengue.Bachata.Salsa.Reggaeton"}`. Buscar `Salsa` no casa con esa
cadena, así que no salía en ningún filtro por estilo. Separado a cuatro
elementos. Era la única ficha afectada.

## Las donaciones estaban MUERTAS: el botón llamaba a funciones sin desplegar
El botón «Donar» está montado en toda la web y sus dos caminos daban **404**:

```
donation-paypal           → 404 NOT_FOUND   (DonationButton.tsx)
create-donation-checkout  → 404 NOT_FOUND   (src/lib/payments.ts)
```

Estaban en el repositorio y **nunca se desplegaron**. Recordatorio de que
fusionar a `master` despliega la web, no las Edge Functions.

- Las dos son **seguras**, revisadas antes de desplegarlas: el importe lo pone
  quien dona (correcto, es una donación) pero está acotado a 1-5000 €, y
  `success_url`/`cancel_url` salen de `APP_URL` **del servidor** — que es justo
  el agujero de redirección abierta por el que se retiró `create-checkout`.
  En PayPal el importe que se registra sale de la respuesta de la captura, no
  del cliente.
- `donation-paypal` hace `upsert` en `donations` **sin comprobar el error**, el
  mismo patrón que dejó `transactions` sin una sola fila. Aquí no muerde: las 8
  columnas coinciden y `donations_stripe_session_id_key` existe, así que el
  `onConflict` tiene su índice único. Si alguien toca esa tabla, mirar esto.
- **`PAYPAL_ENV` decide si el dinero es real**: sin `production` apunta al
  sandbox de PayPal y las donaciones son de mentira. No se puede comprobar desde
  aquí porque los secretos no se leen.

### `translate` y `ghl-send` también desplegadas
- **`translate` no tenía limitador** y llama a DeepL o Google, que se pagan por
  carácter. La clave anon va en el paquete del navegador, así que cualquiera
  podía gastar el saldo desde fuera. La caché abarata lo repetido, **no protege
  de textos nuevos a propósito**. Añadido `checkRateLimit` (20/min). Sin
  `DEEPL_API_KEY` ni `GOOGLE_TRANSLATE_KEY` devuelve el original y no rompe nada.
- **`ghl-send` leía una tabla que no existía.** El token de GoHighLevel sale de
  `partner_social_tokens`, y no estaba creada. No es un renombrado:
  `partner_social_connections` guarda qué redes conectó el partner y **no tiene
  ningún token**. Como el error del `select` no se comprobaba, la función
  respondía *"no hay token de GHL configurado para este partner"* — un mensaje
  que parece normal y tapaba la causa. Creada la tabla (solo clave de servicio,
  sin GRANT) y el error ya se comprueba. SQL:
  `supabase/tabla-partner-social-tokens.sql`.
- **Sigue sin poder enviar** hasta que haya un token de GHL de verdad en esa
  tabla: eso sale de la cuenta de GoHighLevel, no del código.
- `ghl-send` **no se fía de `verify_jwt`**: comprueba el usuario con
  `getUser()` y exige ser el partner dueño de la conversación o admin. Es el
  patrón correcto, el que `smart-worker` no tenía.

### La bandeja social: tres funciones y tres columnas que no existían
`ghl-inbound`, `social-webhook` y `social-send` también estaban sin desplegar.
Al revisarlas apareció el mismo patrón **tres veces más**: consultaban columnas
inexistentes, el error no se comprobaba, y el fallo salía como un dato normal.

| Función | Columna que faltaba | Qué pasaba de verdad |
|---|---|---|
| `ghl-inbound` | `partners.ghl_location_id` | **Todo** mensaje de GHL se perdía con un `NO_PARTNER` y un 200 |
| `social-webhook` | `partner_social_connections.account_id` | **Todo** mensaje de Meta se perdía igual |
| `social-send` | `partner_social_tokens.phone_number_id` | Siempre *"no hay token configurado"* |

- **`account_id` NO es `handle`.** `handle` es el @usuario; Meta manda el id
  numérico de la cuenta (`page_id`, `ig_id`, `phone_number_id`). Son cosas
  distintas y por eso no bastaba con reusar la columna que ya había.
- **Comprobado que las columnas nuevas no se filtran**: con `set local role anon`,
  `partners` (1 fila, política `auth.uid() = user_id OR is_admin()`) y
  `partner_social_connections` devuelven **0 filas**. No es que las tablas estén
  vacías: `partners` tiene una.
- **Los webhooks ahora devuelven 500 cuando falla la BD**, para que GHL y Meta
  reintenten. Antes un fallo de base de datos se tragaba con un 200 y el mensaje
  del cliente desaparecía sin rastro. Los errores de **forma** sí siguen
  devolviendo 200: reintentarlos no arregla nada.
- `ghl-inbound` va **sin `verify_jwt`** a propósito (GHL no manda JWT): su puerta
  es un secreto compartido, ahora comparado en **tiempo constante**. `social-webhook`
  igual, con la firma HMAC de Meta. Las dos **fallan cerradas** sin su secreto —
  probado: clave falsa → 403, POST sin firma → 401, GET con token falso → 403.
- `social-send` y `ghl-send` ya no devuelven al cliente el error crudo de Meta o
  GHL; va al log. Puede llevar identificadores internos de la cuenta.

**Siguen sin poder funcionar** hasta que existan sus secretos y los tokens:
`GHL_WEBHOOK_SECRET`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, y filas reales en
`partner_social_tokens`. Eso sale de las cuentas de GoHighLevel y Meta, no del
código. Ya **no queda ninguna función del repositorio sin desplegar**.

## `choreo-moves`: un bucket público con vídeos de gente en su casa
`MoveRecorder` graba movimientos con `getUserMedia({ video, audio: true })` y
los subía a `choreo-moves`, que era **público**. Y en este proyecto público
significa **listable**: comprobado con `set local role anon` sobre `media`, un
visitante sin sesión enumera sus 15 objetos. No era un enlace secreto que
hubiera que adivinar, era un directorio abierto con la cara, la casa y la voz
de quien grabara.

**El agujero peor no era ese.** `choreo moves auth delete` y `auth update`
decían solo `bucket_id = 'choreo-moves'`, así que **cualquier usuario con sesión
podía borrar o sobrescribir los ficheros de otro**, y eso no dependía de que el
bucket fuese público.

Se cerró el 26/12/2026 con el bucket a **0 objetos** y `dance_productions` a **0
filas**: no había ni una URL repartida que romper. Pasado ese punto, cerrarlo
invalida enlaces que ya circulan. Las cuatro políticas nuevas acotan todo al
primer tramo de la ruta (`<uid>/…`).

- **Se guarda la RUTA, no una URL.** Una URL firmada caduca y esto se persiste
  para siempre en `dance_productions.data`; la firma se pide al mostrar, con
  `urlFirmadaChoreo()` (caché en memoria, se renueva 1 min antes de caducar).
  La función tolera `http`/`blob:`/`data:` y los devuelve tal cual, porque
  `onLocalAudio` cae a `URL.createObjectURL` si la subida falla.
- **`<video src="">` no vale** mientras se espera la firma: el navegador
  registra un error de red. Por eso `ClipFirmado` no monta el elemento hasta
  tener la URL.
- `MoveRecorder` ahora **avisa** si no hay sesión o si la subida falla, con un
  estado propio: reutilizar `camError` habría tapado la vista previa con un
  "reintentar cámara" que no es lo que hay que ofrecer ahí.
- `is_public` de `dance_productions` es hoy **decorativo**: la única consulta
  filtra por `owner_id`, nadie lee las coreografías de otro. Si algún día se
  abre una galería pública, firmar desde el cliente **no servirá** (el visitante
  no tiene permiso): hará falta una Edge Function con clave de servicio que
  compruebe `is_public`, como `tv-playback`.

Probado con dos clips insertados en un bloque que se deshace solo: anon ve 0 ·
el dueño ve el suyo · no ve el del otro · no puede borrárselo.

SQL: `supabase/cerrar-bucket-choreo-moves.sql`

## El icono de la app era blanco sobre blanco (26/12/2026)
`ic_launcher_background.png` era **blanco puro** y el primer plano era el icono
entero ya redondeado, metido dentro con `inset="16.7%"`. En cualquier Android 8
o superior eso se ve como un cuadradito flotando sobre una mancha blanca.

**La causa no estaba en Android: faltaba un fichero.** `assets/` tenía
`icon.png` y `icon-foreground.png` pero **no `icon-background.png`**, y sin esa
capa `@capacitor/assets` rellena el fondo en blanco. El primer plano además era
192×192 donde Android quiere 432×432 a xxxhdpi, así que salía borroso.

- Creadas las tres capas desde SVG (`store-assets/fuentes/`), renderizadas con
  Chromium por `scripts/render-store-assets.mjs`.
- **El `inset` del fondo se quita a mano después de cada `generate`.**
  `@capacitor/assets` lo pone en las dos capas; en el fondo deja el degradado
  cubriendo solo los 72dp centrales, y Android reserva los 18dp de cada borde
  para el enmascarado y el paralaje. Está comentado dentro de los dos
  `ic_launcher*.xml`.
- **Comprobado componiendo el icono como lo hace Android** (lienzo de 108dp,
  máscara circular y squircle), no leyendo la especificación.
- Zona segura verificada midiendo la distancia al centro de **cada píxel
  dibujado**: máximo 326 px sobre un límite de 338. Medir las esquinas del
  rectángulo contenedor da un falso negativo, porque están vacías.

### La ficha tenía dos generadores y el viejo pintaba otra marca
`scripts/play-store-render.mjs` + `play-store-graficos.html` escribían los
mismos PNG que el script nuevo, con el arte anterior. **Retirados**: dos
generadores del mismo fichero divergen siempre, y nadie los referenciaba.

- El `icon-512.png` anterior tenía las **esquinas transparentes**. Play aplica
  él la máscara: si llega redondeado, se redondea dos veces.
- La portada anterior repetía el icono (Play ya lo enseña al lado) y llevaba un
  **"Empieza gratis" con forma de botón**, que imita los controles de Play y no
  se puede pulsar.
- **Los colores de marca del `CLAUDE.md` estaban desfasados.** El naranja
  `#F97316` es un **alias heredado** que en `tailwind.config.js` ya resuelve al
  rosa. Los reales salen de `src/index.css`: `--brand` **#E5127D**,
  `--brand-secondary` **#C026D3**, `--brand-dark` **#831843**. Y la
  `font-display` es **Montserrat**, no Nunito.

## Las impresiones de anuncios eran fabricables (26/12/2026)
`record_tv_ad_impression(title, ad)` insertaba en `tv_ad_impressions` **sin
comprobar nada** y estaba concedida a `anon`. Probado con `set local role anon`:
un visitante **sin sesión metió 10 filas en un bucle**, sin un solo error.

Eso es dinero: `calcular_reparto_tv` reparte la bolsa de publicidad **a prorrata
por el número de filas de esa tabla**. Cualquiera podía inflar lo que cobra un
creador — un creador el suyo propio incluido, diluyendo a los demás.

**El `repaso-funciones-abiertas-a-anon.sql` afirmaba que esa función sí
comprobaba al llamante.** No lo hacía, y ese comentario era justo la pieza que
sostenía la conclusión de que el reparto estaba a salvo. Un comentario no es un
guardia.

- Ahora la impresión **no se declara, se canjea**. `tv_ad_nonce(título, anuncio)`
  emite un vale de un solo uso al elegir el anuncio; `record_tv_ad_impression(vale)`
  lo canjea. La versión de dos argumentos está **eliminada**.
- **El canje se decide con UN solo `UPDATE`** condicionado, como `recarga_qr` y
  `vales_local`. Ventana baja de 1 s (mata el bucle que pide y canjea en la
  misma petición) y alta de 10 min (no se pueden acumular vales).
- **La impresión se apunta cuando el anuncio EMPIEZA A VERSE**, no al elegirlo.
  Antes contaba aunque el usuario se fuera antes de que cargara. El punto de
  enganche ya existía en los dos reproductores.
- El cliente **reintenta una vez a los 1,5 s** si el canje devuelve `false`: un
  anuncio que arranca muy rápido podría no llegar al segundo de vida del vale.
  Reintentar no duplica porque el canje es de un solo uso.
- Índice único por `(viewer_id, title_id, ad_id, hora)` para los identificados.
  La columna `hora` es propia y no `date_trunc(created_at)`: sobre `timestamptz`
  eso es STABLE, no IMMUTABLE, y no vale en un índice único.
- `calcular_reparto_tv` **sí está bien**: lleva `if not is_admin() then return
  null` dentro, aunque `anon` pueda invocarla.
- **Lo que esto NO arregla**: contar desde el cliente sigue siendo aproximado.
  Lo que desaparece es la fabricación masiva desde fuera. Servir los anuncios
  desde el servidor es la otra mitad, y **ya está hecha** — ver la sección
  siguiente.
- **La limpieza de `tv_ad_nonces` va A MANO, y es decisión del propietario**: sin
  tarea programada, se ejecuta cuando la tabla crezca. Acumula una fila por
  anuncio mostrado; el 26/12/2026 estaba a 0 filas y 40 kB. Las dos consultas
  —ver cuánto hay y vaciar lo viejo— están escritas en el SQL. Borrar es seguro
  en cualquier momento: un vale de más de un día ya no se puede canjear, porque
  el canje exige menos de 10 minutos.

Pruebas: bucle sin vale **0** · vale inventado **0** · canje inmediato **0** ·
flujo legítimo **1** · vale reusado **sigue en 1**. Antes, el bucle daba 10.

SQL: `supabase/impresiones-de-anuncios-con-vale.sql` ·
Front: `src/lib/tvAds.ts`, `TvPreroll.tsx`, `VideoAdOverlay.tsx`, `VastAdPlayer.tsx`

## Los anuncios los SIRVE el servidor (27/12/2026)
El vale del 26/12 cerró la fabricación de impresiones de la nada. Faltaba la
otra mitad, y por ella entraba casi todo: **elegía el cliente**. `tv_ad_nonce`
aceptaba el id de anuncio que le pasaran, así que no se podían inventar
impresiones pero sí **dirigir todas las que se emitían** a un único anunciante
o al título de un creador concreto. Eso falsea igual una factura y un reparto.

Ahora el navegador pide y el servidor decide: `tv_servir_anuncio(superficie,
título, categoría)` elige, sortea por peso, emite el vale y devuelve **solo lo
necesario para pintarlo**, todo en la misma transacción.

- **Función SQL y no Edge Function**, a propósito: `auth.uid()` nativo, sin
  clave de servicio que guardar, sin salto de red, y elegir + apuntar ocurre en
  una sola transacción (no hay ventana entre lo uno y lo otro). Y el proyecto
  ya arrastra la lección de `smart-worker`: una función desplegada que nadie
  mira acaba siendo el agujero.
- **`video_ads` dejó de ser legible desde el navegador.** La política `va_read`
  era `using (active or is_admin())` sobre todas las columnas y el cliente
  hacía `select('*')`: se publicaban `weight`, `starts`/`ends` —el ritmo de
  cada campaña— y los cuatro contadores. Quitada la política **y los GRANT**,
  que es la lección de `venues_backup_20261208`: el GRANT es la bomba, el RLS
  solo la tapa. `vast_tag_url` sí sigue saliendo, porque el SDK de Google lo
  tiene que pedir desde el navegador; la diferencia es que ahora solo se expone
  el del anuncio sorteado, no el de la campaña entera.
- **Los contadores ya tienen techo.** `track_video_ad` pasó de `(id, evento)` a
  `(vale, evento)` y apunta cada evento **una sola vez por vale**, con un
  `UPDATE` condicionado sobre `tv_ad_nonces.eventos`. Antes el id del anuncio
  era público y bastaba un bucle. Ahora los cuatro contadores **no pueden pasar
  del número de anuncios que el servidor ha servido de verdad**.
- **Dos libros distintos, y no se mezclan**: `record_tv_ad_impression` alimenta
  `tv_ad_impressions`, que es lo que cobra el creador; `track_video_ad`
  alimenta los contadores que ve el anunciante. Los anuncios de **web** solo
  tocan el segundo: meterlos en el reparto diluiría a todos los creadores por
  una impresión que no cuelga del vídeo de ninguno.
- **Hubo que tirar `track_video_ad` para recrearla**: misma firma `(uuid,text)`
  y Postgres no deja renombrar un parámetro con `CREATE OR REPLACE`. Durante el
  minuto que tarda el despliegue de la web, los clientes viejos piden `p_id` y
  reciben un PGRST202. No rompe nada (el `.then(()=>{},()=>{})` se lo traga) y
  lo que se pierde es algún contador, no un pago.

### «Sin anuncios» no lo cumplía NADIE
Salió al mover la comprobación al servidor. El cliente decidía con
`user.isPremium`, que `useSupabaseAuth` saca de **`profiles.is_premium`** — y
esa columna **no existe**. Tampoco `profiles.subscription_plan`, que es lo que
mira `TVTitlePage`. O sea: los dos campos eran siempre falsos y la promesa de
«Sin anuncios» de los tres planes no la cumplía ningún camino del código.

No había dañado a nadie **solo porque `subscriptions` está a 0 filas**, pero el
primero que pagara habría seguido viendo anuncios. Ahora lo decide el servidor
leyendo `subscriptions`, que es donde escribe el webhook de Stripe. **Los dos campos del
cliente ya están arreglados** — ver la sección siguiente.

### Lo que esto sigue sin arreglar
Un visitante **sin sesión** no presenta nada con lo que distinguir una persona
de mil peticiones, así que se puede seguir pidiendo vales y canjeándolos en
bucle. Lo único que lo acota son los topes (40/hora por persona identificada,
60/min por título y 120/min globales para los anónimos). Contar de verdad exige
que la impresión **solo cuente con sesión iniciada**, y eso es una decisión de
producto —los anunciantes dejarían de cobrar las vistas anónimas—, no de
código. Decidirlo antes de vender la primera campaña.

Momento elegido a propósito: `video_ads` 1 fila y 0 activas,
`tv_ad_impressions` 0, `tv_ad_nonces` 0, `creator_monetization` 0. No había ni
una cifra facturada ni un reparto cerrado que este cambio pudiera mover.

Pruebas (`set local role anon`, en bloque que se deshace): anon lee `video_ads`
→ **permiso denegado** (ni llega al RLS) · columnas sensibles en la respuesta →
**ninguna** · bucle de 10 eventos con un vale → **1** · vale inventado → **0** ·
canje **true** / reúso **false** · impresión de web → **no entra en el
reparto** · anuncio pausado → **sin_inventario** · suscriptor activo →
**sin_anuncios**.

SQL: `supabase/anuncios-servidos-desde-el-servidor.sql` ·
Front: `src/lib/tvAds.ts`, `TvPreroll.tsx`, `StreamingAds.tsx`,
`VideoAdOverlay.tsx`, `VastAdPlayer.tsx`

## «En directo» faltaba en el Home, y el avatar 3D no tenía modelo (27/12/2026)
Dos huecos distintos que el propietario vio antes que cualquier prueba.

### El Home no mencionaba los directos
`/live` llevaba meses montado y funcionando —`LiveNowPage`, `GoLiveModal`, y
`LiveFab` en Eventos, Artistas y Clases— y estaba en el menú lateral. Pero **el
Home no lo nombraba en ningún sitio**, y el Home es por donde entra casi todo
el mundo. Un directo que nadie ve mientras ocurre no sirve de nada.

- Añadido `LiveHomeRow` (en `HomePage.tsx`, junto a `VenuesHomeRow`), que lee
  `live_sessions_enriched` con `status in ('live','scheduled')`. Comprobado que
  `anon` la puede leer: 1 fila visible sin sesión.
- **Sin datos de relleno.** Si no hay nadie emitiendo se dice tal cual y se
  invita a emitir, que es una acción de verdad. Inventar directos sería lo peor
  posible aquí: el usuario hace clic y no hay nada.
- **Había ya un `<h2>En directo</h2>` en el Home y no era esto**: `TvRadioStrip`
  (TV + radio, `xl:hidden`). Dos secciones con el mismo título no se entienden,
  así que esa pasa a llamarse **«TV y radio»**, que es lo que es — emiten
  siempre, no son sesiones de nadie. Es muy probable que esa etiqueta sea justo
  la razón de «no veo los directos»: lo que se veía era la tira de TV.
- Hoy la única fila de `live_sessions_enriched` está `ended`, así que en
  producción se verá la banda vacía hasta el primer directo.

### El avatar 3D estaba entero menos el avatar
El motor es real y es lo que hay hoy en el mercado para esto: **MediaPipe
PoseLandmarker → Kalidokit → VRM** con three.js, todo en el navegador y sin
subir la cámara a ningún sitio (`src/lib/poseSync.ts`, `DanceAvatarMirror.tsx`).
Las cuatro dependencias están instaladas y el botón de «ver avatar 3D» está
cableado dentro de `DanceSyncCamera`.

Lo que faltaba era **el modelo**. `DanceSyncCamera` acepta `vrmUrl` y **nadie se
lo pasaba nunca**, así que siempre caía al valor por defecto del componente:
`VRM1_Constraint_Twist_Sample.vrm`, **un modelo de prueba de pixiv enlazado en
caliente a sus GitHub Pages**. Dos problemas a la vez: no es un avatar de
BailaNow, y depende de un servidor de terceros que puede dar 404 sin aviso.

- `dance_choreographers.vrm_url` — el modelo por profesor (26 filas, todas a
  null de momento), editable en `DanceChoreoAdmin`.
- `site_config.danceflow_vrm_default` — el valor por defecto del sitio. **Nace
  vacío a propósito**: poner ahí el modelo de pixiv sería volver a dar por bueno
  un asset de terceros.
- Conectada la cadena que estaba cortada: `DanceFlowPage` → `DanceSyncCamera` →
  `DanceAvatarMirror`.
- **Lo que NO puede hacer el código**: conseguir el modelo. Un VRM con licencia
  para uso comercial hay que encargarlo o comprarlo (VRoid Hub, Booth, o uno a
  medida). Hasta que haya uno, el modo avatar sigue enseñando el de muestra.
  La constante del componente queda marcada como respaldo, no como «el avatar».

## Tres planes cobraban y no abrían nada (27/12/2026)
Derivado del hallazgo de `is_premium`. **`/subscripciones`** vende Básico 9 €,
Estándar 20 € y Pro 50 €, y **cobra de verdad** por Stripe (el camino manual
solo entra si Stripe no responde). Pero el portero del contenido,
`has_membership_access()`, solo aceptaba `individual`, `pareja` y `familiar`,
que son los de **`/membresias`**. Y la segunda vía que había en el cliente
estaba muerta porque `profiles.is_premium` y `profiles.subscription_plan` **no
existen como columnas**.

Resultado: quien pagara 9, 20 o 50 € **no entraba ni a BailaNow TV**
(`TVTitlePage`) **ni a las salas de práctica** (`PracticeRoomPage`). No había
ningún camino en el código que se lo diera. No dañó a nadie solo porque
`subscriptions` está a 0 filas.

Decisión del propietario: **los seis planes de usuario dan acceso**.

- **No se añadieron los tres ids a mano**: la lista cableada es justo lo que se
  desincronizó. Ahora se deriva del id — los planes de negocio llevan prefijo
  `negocio_`, así que «plan de usuario» es exactamente «no empieza por
  `negocio_`». Un plan nuevo en `plan_prices` funciona sin tocar la función.
- Se añadió además `current_period_end > now()`, que **no se comprobaba**: una
  suscripción marcada `active` con el periodo vencido abría igual.
- `useSupabaseAuth` ya deriva `isPremium` y `subscriptionPlan` de
  `subscriptions`, con el mismo criterio. **Es solo lo que se pinta**: quien
  manda es `has_membership_access()` en la base de datos.
- Probado plan a plan en un bloque que se deshace: basic/standard/pro/
  individual/pareja/familiar → **true** · `negocio_starter` → **false** ·
  pro con el periodo vencido → **false** · sin suscripción → **false**.
- **Queda en pie, y es de producto**: las dos páginas venden productos que se
  solapan (Básico 9 contra Individual 10, Estándar 20 contra Familiar 22). Eso
  no es un fallo del código, pero confunde a quien compra.

## Integridad referencial: 59 tablas no tenían ni una clave foránea (27/12/2026)
Fase 1 de la auditoría. **119 → 161 claves foráneas · 81 → 0 columnas de clave
sin índice · 59 → 31 tablas sin ninguna clave.**

Sin clave foránea, borrar una fila deja huérfanas las que la referenciaban y
nada lo impide. Es la causa estructural de la familia de fallos que más se ha
repetido aquí: «la columna o la fila no existe, el error no se comprueba y sale
como un dato normal».

Tres cosas que solo se supieron comprobando, no leyendo:

- **`partners` NO tiene columna `id`**: su clave primaria es `user_id`. Las
  siete tablas con `partner_id` apuntan ahí. La primera versión del SQL asumía
  `partners(id)` y falló al ejecutarse. Apuntar a `partners` además obliga a
  que sea un partner de verdad, cosa que apuntar a `auth.users` no haría.
- **`rate_events.actor` se rellena con `auth.uid()`**, nunca con un id
  sintético para visitantes anónimos. Si hubiera sido sintético, esta clave
  habría **tumbado el limitador de peticiones en caliente**. Es la comprobación
  que más merecía la pena hacer.
- **Cero huérfanos** en las 41 relaciones (`page_views` con 4002 filas
  incluida). Con uno solo, la clave no se habría podido crear.

**El criterio de `on delete` es lo que cambia el comportamiento**, y va en dos
grupos: `CASCADE` cuando la fila hija no significa nada sin el padre
(pertenencia, acceso, actividad — es la convención que el proyecto ya usaba 18
veces), y `SET NULL` cuando la fila es un **registro que debe sobrevivir**:
contabilidad, facturación al anunciante y analítica. Una impresión facturada
ocurrió de verdad aunque luego se borre al espectador.

- **Los índices no son un extra.** Postgres **no** indexa las columnas de clave
  foránea, así que cada borrado del padre recorría entera cada tabla hija. No
  eran solo las nuevas: **81 columnas de todo el proyecto** estaban sin índice,
  muchas de claves que ya existían.
- **No se tocan** `venues_backup_20261208` (es un respaldo, no un modelo) ni
  `partner_tasks.related_id`, que es **polimórfica** —apunta a tablas distintas
  según el tipo de tarea— y por eso no admite clave foránea.
- Las 31 tablas que quedan sin clave son correctas: catálogos, configuración,
  respaldos e infraestructura. Solo una de las 31 tiene columnas `*_id`, y es
  el respaldo.
- Probado que la clave hace su trabajo: insertar un `tv_titles.creator_id`
  inventado ahora da `foreign_key_violation`. Antes se insertaba sin protestar.

SQL: `supabase/integridad-referencial.sql`

## El registro de auditoría era FALSIFICABLE, no solo vacío (27/12/2026)
`audit_logs` existía con un diseño correcto y 0 filas. Lo grave no era el vacío:

- **`audit_logs_insert` tenía `with check (auth.uid() is not null)`**. Cualquier
  usuario con sesión podía insertar apuntes inventando el `actor_id`, el
  `actor_email`, el `actor_role` y la acción — fabricar una línea diciendo que
  el superadmin borró algo. **Un registro falsificable es peor que no tenerlo,
  porque un registro se cree.**
- **`anon` y `authenticated` tenían `arwdDxtm`**: UPDATE, DELETE y TRUNCATE
  incluidos. Solo lo frenaba el RLS. Otra vez la lección de
  `venues_backup_20261208`: el GRANT es la bomba, el RLS solo la tapa.

Ahora lo escribe `auditar_fila()` desde triggers en 16 tablas (roles,
invitaciones de admin, moderación, aprobaciones, movimientos financieros y
configuración) más `profiles`.

- **Lo escribe la BASE DE DATOS, no el navegador.** Es la lección del resumen
  de reportes, que disparaban cuatro sitios del cliente: lo que depende de que
  el cliente lo mande es lo que se puede no mandar.
- **Solo se añade.** Un trigger rechaza todo UPDATE y el DELETE de menos de 365
  días. **Un trigger y no solo permisos** porque la clave de servicio salta el
  RLS. Por encima del plazo sí se puede borrar, para que la limpieza sea
  posible sin abrir la puerta a tapar rastros.
- **Los secretos se censuran antes de guardar.** Sin esto, auditar
  `partner_social_tokens` habría metido el token de Meta en claro **dentro del
  propio registro de seguridad**. Probado: se guarda `[oculto]`, 0 fugas.
- **Se guarda el `diff`**, no un volcado entero: un volcado completo en cada
  UPDATE hace el registro ilegible justo el día que hay que leerlo.
- **`profiles` va con cláusula `WHEN`** sobre `role`, `verified`,
  `wallet_balance` y `email`. Auditarla entera sería ruido de fotos y biografías.

### Al probarlo apareció un guardia antiescalada que ya existía
Las primeras pruebas daban **0 apuntes al cambiar un rol**, y la causa no era
el trigger. **`protect_profile_columns`** (BEFORE UPDATE, ya existente)
**revierte en silencio** los cambios de `role`, `verified` y `wallet_balance`
cuando quien llama no es admin, `service_role`, ni lleva el GUC
`app.allow_role_change`. Como el `WHEN` de un trigger AFTER se evalúa sobre el
NEW ya modificado por los BEFORE, no había nada que apuntar: **el cambio no
ocurría**. Lo que el protocolo pide en ese punto ya estaba cubierto. Para
probar el registro hay que simular a un admin con `set_config('request.jwt.claims', ...)`.

**Lo que esto NO hace**: no hay historial anterior al 27/12/2026 y no se puede
reconstruir (el panel lo dice en su estado vacío); los inicios de sesión los
guarda Supabase en `auth.audit_log_entries`, que es suyo; y todavía no genera
alertas — esto es la fuente de datos, el motor de detección va encima.

SQL: `supabase/registro-de-auditoria.sql` ·
Panel: `src/components/AuditLogSection.tsx` (SuperAdmin → Registro de auditoría)

## Facturación: no existía nada y bloqueaba los 20 modelos (27/12/2026)
En España no se puede cobrar a un profesional sin emitir factura, y **no había
ninguna tabla de facturas, ni numeración, ni IVA**. Era el bloqueo legal que
afectaba a todas las líneas de negocio a la vez.

**La decisión que manda**: los datos fiscales del emisor **nacen vacíos** en
`site_config.datos_fiscales` y `emitir_factura()` **se niega a emitir sin
ellos**. Una factura con un NIF inventado no es una factura incompleta, es un
documento falso con validez aparente. Los rellena el propietario.

- **El cobro nunca falla por falta de factura.** Si faltan los datos, el trigger
  no deshace el cobro —quien paga no tiene la culpa— pero tampoco se pierde en
  silencio, que es justo el fallo que tuvo `transactions`. Queda en
  `invoice_queue` con su motivo, visible, y `facturar_pendientes()` las emite de
  golpe al rellenarlos.
- **El IVA solo trae España (21%) y falla en alto para el resto.** Para
  cualquier otro país `regimen_iva()` lanza excepción en vez de aplicar un tipo
  por defecto: **un tipo equivocado es una deuda con Hacienda, no una errata.**
  Fuera de la UE → no sujeta; empresa de la UE con NIF → inversión del sujeto
  pasivo. El NIF **no se valida contra VIES** (haría falta una llamada externa).
- **El precio lleva el IVA dentro.** `plan_prices` guarda 9,00 € y eso es lo que
  se cobra, así que la base se **deriva** del total: 9,00 → base 7,44 + 1,56.
- **El marketplace NO se factura.** Ese dinero se cobra por cuenta del vendedor;
  BailaNow le factura su **comisión al vendedor**, que es otro flujo. Facturar
  el bruto sería contar como ingreso propio el dinero de otro.
- **Inmutable**: una factura no se modifica ni se borra, se rectifica en la serie
  R. Trigger, no solo permisos, porque la clave de servicio salta el RLS. El
  emisor y el cliente se guardan como **instantánea**: la factura debe decir lo
  mismo dentro de cinco años aunque el cliente borre su cuenta.
- **Numeración** correlativa por serie y ejercicio, reservada con un
  `UPDATE ... RETURNING` que bloquea la fila. Índice único por `transaction_id`:
  un reenvío del webhook choca en vez de duplicar la factura.

### Dos fallos que solo aparecieron al ejecutarlo
- **`transactions.seller_breakdown` tiene `DEFAULT '[]'::jsonb`, así que nunca
  es nulo.** Mi comprobación `is not null` descartaba **todas** las
  transacciones y no se emitía ni una factura, sin error visible: el trigger
  devolvía `new` y ya. Lo que distingue una venta de marketplace es que el array
  **tenga elementos**, no que exista.
- **`profiles` no tiene columna `name`, solo `full_name`.** La función reventaba
  con `column p.name does not exist`. El cliente (`mapProfile`) arrastra el mismo
  respaldo a `profile.name`, que tampoco existe: ahí no se nota porque en
  JavaScript una propiedad ausente es `undefined` y el `||` sigue. **En SQL no.**

Y uno silencioso: **`profiles.country` es texto libre**. Un «España» con letras
no casa con `ES` y habría salido como operación exterior con **0 % de IVA**.
`normalizar_pais()` traduce los nombres reales y, ante uno desconocido, aplica
el del emisor, nunca «exterior».

**Pendiente de asesor antes de la primera factura real**: si **Verifactu /
RD 1007/2023** aplica a BailaNow, exige encadenado de registros, huella y QR, y
**eso no está implementado**. También la ventanilla única (OSS) y el libro
registro.

SQL: `supabase/facturacion.sql` ·
Panel: `src/components/FacturacionSection.tsx` (SuperAdmin → Facturación)

## El blog: motor montado, 0 artículos escritos (27/12/2026)
`/blog` funciona de punta a punta. **No había nada que reutilizar**: `posts` es
el muro, `community_posts` el tablón moderado, `social_posts` el planificador
de redes y `partner_content` lo de un partner. Meter un blog editorial en
cualquiera rompe su semántica y su RLS.

- **Las categorías salen de `dance_styles`**, no de una lista inventada: 18
  reales (las cuatro bachatas, las tres salsas, timba, reparto, kizomba…) más
  «Guías de ciudad». Así el blog y los filtros hablan de los mismos estilos.
- **Publicación programada SIN tarea programada.** La política pública acepta
  `publicado` y `programado` con `publicado_en <= now()`, así que el artículo
  aparece exacto a su hora. Un cron que cambie el estado es una pieza más que
  se puede caer; la fecha no se cae.
- **El artículo se ancla al catálogo real.** `ciudad` y `estilo` hacen que la
  ficha saque de Supabase los locales y eventos **de verdad** de esa ciudad
  (ordenados por `reclamado`, como la portada). Si no hay ninguno, la sección
  **no se pinta**: inventarse una lista de locales es justo el contenido de
  relleno que Google penaliza.
- **El cuerpo NO se inyecta como HTML.** `src/components/Markdown.tsx` genera
  elementos de React; no hay nada que sanear porque no hay `innerHTML`. Un
  `<script>` escrito en un artículo sale como texto y un enlace `javascript:`
  se queda en texto plano.
- Los cambios editoriales quedan en `audit_logs`: quién publica, aprueba o retira.

**La prueba que salió falsamente en verde**: el primer intento decía que `anon`
veía los borradores. No era el RLS — era que yo había dejado puestas las
credenciales del admin, así que `is_admin()` seguía siendo cierto aunque el rol
fuese `anon`. **Para probar a un visitante hay que limpiar también
`request.jwt.claims`**, no solo cambiar de rol.

Comprobado llamando a las funciones desde la propia BD con `net.http_get`
(el contenedor no alcanza `*.supabase.co`): `sitemap` → 200 y **291 URLs**
(antes 272), 19 del blog · `seo-data` → 200 con `fallos: []`, que es la prueba
de que la consulta nueva no devuelve 400.

**Lo que falta**: no hay ni un artículo escrito, y **las imágenes no se pueden
generar todavía** — la vía es el AI Gateway de Vercel (equipo AUMATITUBE) y
devuelve **401** porque el conector no tiene ese permiso. Hay que activarlo en
Vercel y volver a autorizar el conector en claude.ai.

SQL: `supabase/blog.sql` · Front: `src/lib/blog.ts`, `src/pages/BlogPage.tsx`,
`src/pages/BlogPostPage.tsx`, `src/components/Markdown.tsx` ·
Panel: `src/components/BlogAdminSection.tsx` (SuperAdmin → Blog y contenidos)

## 7 de los 13 locales de Madrid no existen (27/12/2026)
Salió al escribir el primer artículo del blog, que enlazaba a sus fichas. **No
había forma de distinguir un local comprobado de uno sembrado como muestra** —
la misma familia que `venues.rating`: un dato de relleno que el resto del
sistema trata como real. Con un artículo enlazándolos, deja de ser cosmético.

Las señales estaban antes de buscar en ningún sitio: **8 de 13 con las mismas
coordenadas** (40.4168,-3.7038, el centro de Madrid, o sea el centroide de
`resolveCityCoords`), «Club Tropicana» en **0,0**, ninguno con teléfono ni web,
y **solo HOMERUN con foto propia** — el resto son `picsum.photos` y Unsplash.

- **Verificados (4)**: HOMERUN GALLERY DISCO · Azúcar (Atocha 107) · The Host
  (Ferraz 38) · La Negra Tomasa (desde 1998).
- **Existen pero la dirección de la ficha no cuadra (2)**: El Son Madrid ·
  Tropical House Madrid — **Gran Vía 42 es Ella Sky Bar**; las fuentes lo
  sitúan en Plaza de los Mostenses 11.
- **Sin ningún rastro (7)**: Sala Bumbai · La Clave Cubana · Estudio Ritmo
  Latino · Pura Salsa · Club Tropicana Madrid · Discoteca Azuquita · Magangué
  Club Madrid, cuyo «Arenal 11» es la dirección de Joy Eslava.

Columnas nuevas `venues.verificado`, `verificacion_nota`, `verificado_en`.
**No se borró ni una fila**: borrar datos no lo decide Claude, se marca.
Corregido solo lo confirmado por varias fuentes: la dirección que le faltaba a
La Negra Tomasa, y los estilos de Azúcar, que estaban **vacíos** — por eso uno
de los pocos locales reales y veteranos no salía en ningún filtro por estilo.

**Los 7 ya están ocultos** (27/12/2026), por instrucción del propietario. Se
hizo con **`deleted_at`, no borrando**: es el mecanismo de ocultación que ya
usa todo el proyecto —lo respetan todas las listas, el sitemap y `seo-data`—,
la fila y su nota de verificación se quedan, y se deshace poniendo la columna
a null. Madrid pasa de 13 a **6 locales visibles**; el sitemap, de 291 a **285
URLs**, comprobado llamándolo.

Había un hueco: **`/venues/:id` no filtraba `deleted_at`**, así que la ficha de
un local oculto seguía sirviéndose a quien tuviera el enlace, y Google puede
tenerlo indexado de antes. Arreglado.

**Sigue pendiente**: las fotos de relleno (`picsum.photos` y Unsplash) en las
fichas que quedan, y las otras **22 ciudades sin revisar**.

### Dos fallos del renderizador de markdown que solo se vieron publicados
- **La negrita se comía el enlace.** `**[texto](/ruta)**` salía como texto
  literal con los corchetes a la vista, porque en mi expresión regular el
  `[^*]+` de la negrita se traga el enlace entero y gana la alternativa. Lo vio
  el propietario en el móvil, no una prueba. Arreglado analizando de nuevo el
  contenido de negrita y cursiva.
- **Las cabeceras no aplicaban formato ninguno**: `## [Enlace](/x)` salía en
  crudo. Ahora pasan por el mismo analizador.

## Barcelona: 4 de 10 fuera, y uno era un duplicado (27/12/2026)
Mismo método que Madrid. Las señales se repetían casi calcadas: **5 de 10 con
las coordenadas del centro de Barcelona** (41.3851,2.1734), **3 en 0,0** y del
mismo lote del 29/07/2026 que el «Club Tropicana» falso de Madrid, ninguno con
teléfono, ninguno reclamado y ni una foto propia.

- **Verificados (3)**: Antilla BCN Latin Club (Aragó 141, desde 1993) ·
  Bailongu (escuela desde 1989) · Seven Dance (Perill 10, Gràcia).
- **Ocultados (4)**: Salsa Factory BCN · La Sala Latina BCN · Studio Latino
  BCN · **Antilla Salsa Barcelona, que no es un local falso sino un DUPLICADO**
  del Antilla que ya estaba. Se oculta la ficha repetida, no el club.
- **Dudosos, y siguen VISIBLES (3)**: «puede estar cerrado» no es «no existe»,
  así que esa decisión es del propietario.
  - **Mojito Club** (Rosselló 217) — existe, pero Time Out lo da por cerrado y
    Airbnb por cerrado permanentemente.
  - **Catwalk** — clubbable lo da por cerrado, a él y a su versión posterior
    (Latin Palace). Y su música era house y R&B: **la ficha dice reggaeton y
    bachata y eso no lo sostiene ninguna fuente.**
  - **Parc del Fòrum** — el sitio existe, pero es el recinto público de eventos
    de Primavera Sound, **no una sala de baile**, y su ficha está vacía.

Solo se añadió la dirección de Seven Dance, que varias fuentes confirman. **A
Bailongu no se le puso**: salsavida dice Aragó 231 y goandance Passatge d''Utset
11-13, y ante fuentes que no coinciden no se elige una.

Sitemap: 285 → **281 URLs**. Locales visibles en toda la web: 70 → **66**.

## Valencia: 7 de 9 son REALES (28/12/2026)
Vuelco respecto a Madrid (4 de 13) y Barcelona (3 de 10), y la lección es esa:
**la huella del local sembrado marcaba a los 9 y aun así 7 existen.** Las
señales (centroide de la ciudad, 0,0 del lote del 29/07, sin teléfono, foto de
`picsum`, sin reclamar) sirven para saber **a quién mirar**, no para dictaminar.
Si se hubieran dado por falsos por la huella, se habrían ocultado siete locales
de verdad, dos de ellos veteranos.

- **Verificados (7)**: Asucar (Beat Nicolau Factor 12, Patraix, desde 2005) ·
  La 57 (Campos Crespo 57) · Sala Canal (Camí Vell del Saler 7, más de 40 años)
  · Akuarela Playa (Eugènia Vines 152) · Noches de Salsa (Av. de l'Equador 69,
  Benicalap) · **La Bora Bora**, que existe como «Bora Bora», sin el «La»
  (Gaspar Aguilar 17) · **Tropicana, que existe pero NO en la ciudad**: está en
  **Alginet**, a unos 25 km. Se deja visible; cambiarle la ciudad es decisión
  del propietario.
- **Ocultados (2)**: Azúcar Rooftop («Plaza del Ayuntamiento 5») y Azúcar Club
  Valencia («Calle del Mar 28»). Ninguna fuente los sostiene: el único
  «Azúcar/Asucar» de Valencia es la sala de Patraix, **que ya estaba en el
  catálogo**. Duplicados con dirección inventada, como el Antilla de Barcelona.
- **Trampa nueva: la CIRCULARIDAD.** Buscar los dos «Azúcar» devolvió
  **bailanow.com como única fuente**. Nuestra propia web no confirma nada. Al
  buscar hay que excluir el dominio propio, y ahora que estamos indexados esto
  irá a más.
- Rellenados los `style` vacíos de los tres que no tenían (Bora Bora, Noches de
  Salsa, Tropicana): sin estilos no salían en ningún filtro, el mismo fallo que
  tenía Azúcar Madrid.

### `verificado is null` NO quiere decir «sin revisar»
Lo destapó la propia consulta de seguimiento. Los **5 dudosos** que se dejaron
visibles a propósito (El Son y Tropical House en Madrid; Mojito, Catwalk y Parc
del Fòrum en Barcelona) están juzgados y siguen en `null`, porque esa decisión
es del propietario. Contarlos como pendientes habría hecho que la siguiente
ciudad **revisara cinco fichas por segunda vez**. Lo que distingue al que nadie
ha mirado es que **no tiene nota**:

| estado | significado |
|---|---|
| `verificado = true` | comprobado, existe |
| `verificado = false` | comprobado, no existe (va con `deleted_at`) |
| `null` **con** nota | mirado, decisión pendiente del propietario |
| **sin nota** | nadie lo ha mirado todavía |

Estado: **14 verificados · 5 en duda · 45 sin mirar**, en **18 ciudades**.
Sitemap: 281 → **279 URLs**; locales visibles: 66 → **64**.

El método, la huella completa, las tres trampas y las plantillas de `update`
están en **`supabase/verificacion-de-locales.sql`** (Madrid y Barcelona se
aplicaron directos y no dejaron fichero).

## Sevilla: 2 de 4, y uno es real pero no es de baile latino (29/12/2026)
- **Verificados (2)**: **Esencia Sevilla** existe como «Esencia Latina
  Sevilla», social dominical 80% bachata / 20% salsa **en Sala Pandora**
  (c/ Gramil 2, Polígono Store) — igual que «La Bora Bora» era «Bora Bora».
  **Ojo: no es un local, es una fiesta recurrente**; el local es Pandora.
  · **La Carbonería** existe (Calle Levíes 18, confirmado por la Junta de
  Andalucía y Guía del Ocio).
- **Ocultados (2)**: **Salsa Sabor y Control** («Av. de la Buhaira 14»): la
  academia real de esa zona es **Bailarte**, en C/ Fernando Tirado 9; el nombre
  es además una frase hecha de la salsa, como los «Azúcar» de Valencia. ·
  **Rooftop 360**: varias azoteas reales de Sevilla anuncian vistas de 360°,
  pero **ninguna se llama así**.

**La Carbonería destapa un hueco de la taxonomía**: es un bar de **flamenco**, y
**«Flamenco» NO existe en `dance_styles`** (los 17 son latinos). Por eso su
`style` sigue **vacío** y no sale en ningún filtro. **No se le inventa un estilo
latino.** Decidir: dejarlo, retirarlo del directorio, o añadir Flamenco al
catálogo. Tenía además `lat/lng` **0,0** —que lo pinta en el golfo de Guinea— y
se le puso el centroide de ciudad, que es lo que `resolveCityCoords` da al resto.

## Los nombres salían rotos: «Daniel y DesirÃ©e» (29/12/2026)
Salió de rebote al revisar Sevilla, porque la consulta devolvió **6 filas donde
había 4**: dos duplicados ya ocultos, y uno con el nombre corrupto. Tirando del
hilo, el daño estaba en fichas **visibles**:

- **3 artistas**: `Daniel y DesirÃ©e` —una pareja de bachata mundialmente
  conocida—, `DJ KumbÃ©`, `Alfredo & Andrea Sabor DinÃ¡mico`.
- **5 eventos**: `Freedom OtoÃ±o Festival`, `GuaguancÃ³ Festival 2027`,
  `Ola BembÃ© Festival`, `World Salsa Meeting 2027 (17Âª Ed.)`,
  `Salsa & Bachata Night â€” Gran Gala`.

Es UTF-8 leído como Latin-1. No es cosmético: esos nombres van al `<title>`, al
JSON-LD, al prerenderizado y al sitemap, así que **es lo que ve Google y lo que
se enseña al compartir el enlace por WhatsApp**.

- **La conversión es `WIN1252`, no `LATIN1`.** El guion largo roto (`â€—`) lleva
  el byte `0x80`, que es el euro en CP1252 y **no existe en Latin-1**: con
  `LATIN1` la conversión falla y esas filas se quedan sin arreglar.
- **No se actualizó a ciegas**: primero un `select` con el antes y el después de
  las 8, y solo entonces el `update`. La guarda exige que la conversión no
  falle, que cambie algo y que **el resultado ya no tenga marcas de mojibake**,
  para que una cadena doblemente codificada no se quede a medias en silencio.
- Quedan **17 en `venues`, todas ya ocultas** (`deleted_at`), así que no las ve
  nadie. Si alguna se reactiva, pasarle la misma conversión antes.
- **Los cambios se ven en producción en el siguiente despliegue**, no al
  instante: el prerenderizado y el sitemap se generan en el build.

## El mapa sale con «API KEY REQUIRED» (28/12/2026)
**CARTO exige clave para las teselas raster desde el 25/09/2026.** No se cae el
mapa: las teselas llegan, pero con la marca estampada encima, que para una web
comercial es peor que un mapa en blanco. Lo vio el propietario en producción.

El código ya estaba preparado para MapTiler y caía a CARTO sin clave. **El plan
era erróneo en dos puntos, y los dos importan:**

- **El plan gratuito de MapTiler es solo para uso NO COMERCIAL.** BailaNow es un
  negocio, así que ese camino nunca habría sido válido: habría hecho falta su
  plan de pago. El comentario del fichero lo daba por bueno.
- **El comentario mandaba a poner la variable en el panel de Cloudflare**, y
  quien sirve bailanow.com es **Vercel** desde el 28/11/2026. Puesta ahí no
  habría tenido ningún efecto y el mapa seguiría marcado.

La vía buena es **la clave de CARTO**: gratis, **sin crear cuenta** (se pide en
`carto.com/basemaps/apikey` y llega por correo), y su tramo gratuito para uso
**comercial** es de **1.000.000 de teselas al mes**. Además no cambia el estilo,
porque son las mismas teselas que ya se usaban.

- `VITE_CARTO_KEY` (la recomendada) y `VITE_MAPTILER_KEY` (si algún día se paga,
  tiene preferencia). Las dos en **Vercel → Settings → Environment Variables**.
- Son **públicas por definición**: Vite las incrusta en el bundle. Hay que
  restringirlas por dominio en el panel del proveedor, no confiar en que nadie
  las vea.
- **Sin ninguna clave la URL generada es idéntica byte a byte a la de hoy**, así
  que no hay regresión posible: solo se añade el camino con clave.
- **No se buscó un proveedor sin clave que disimulara el problema**: ninguno de
  los gratuitos sin clave (OpenStreetMap estándar incluido) permite en sus
  condiciones un uso comercial como este. Mejor marcado y honesto que fuera de
  licencia.

### La clave se pega en el PANEL, no en una variable de entorno
Porque el conector de Vercel de la sesión **no ve el proyecto `balianow`**
(está firmado como otra cuenta), así que una variable de entorno habría dejado
el arreglo bloqueado esperando. En `site_config.mapa_carto_key` la pega el
propietario en **SuperAdmin → Diseño Web → «Clave del mapa (CARTO)»** y el
mapa se limpia en la siguiente carga, sin desplegar. La variable de entorno
sigue teniendo preferencia si algún día se pone.

`useUrlMosaicos(tono)` sustituye a `urlMosaicos(tono)` en los componentes:
vuelve a pintar cuando llega la clave. **Es un hook, así que va en la primera
línea del componente** — en `AdminLocationModal` hay un `if (!open) return
null` en la 203 y ponerlo después habría repetido exactamente la caída del
`DonationButton`. Pasado `npm run lint:hooks`.

### Y al comprobarlo apareció que `site_config` se leía ENTERA
`site_config` tenía **dos** políticas SELECT distintas, las dos `using (true)`.
Hoy no se escapaba nada porque `datos_fiscales` está vacía, pero **en cuanto
se rellene el NIF, el nombre fiscal y el domicilio en el panel de Facturación
—que es justo lo que se había pedido hacer— eso quedaba público** para
cualquiera con la clave anon. Es dato personal.

- **Las políticas permisivas se SUMAN**: tocar una sola no sirve de nada
  mientras la otra diga `true`. Era el fallo fácil de cometer aquí.
- La lista de claves privadas es **explícita, no un patrón por el nombre**: la
  del mapa se llama `mapa_carto_key` y debe ser pública, así que un «todo lo
  que contenga key es privado» habría roto justo lo que se montaba. Para el
  futuro queda el prefijo **`privado_`**, que nace cerrado.
- `ghl_locations` se queda pública a propósito: la lee `NewsletterForm`.
- Las funciones de facturación no se rompen: son `security definer` con dueño
  que salta el RLS.

### La URL lleva lo que documenta CARTO, ni un token más
Su formato oficial con clave es
`https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=…`,
**sin `{s}` y sin `{r}`**. La nuestra llevaba los dos, heredados del uso sin
clave. Quitados:

- **`{s}`** repartía entre `a./b./c.`, un apaño del límite de conexiones por
  dominio de HTTP/1 que con HTTP/2 no aporta nada.
- **`{r}` se queda, pero solo porque está comprobado.** Leaflet lo expande a
  `@2x` **siempre que la pantalla sea retina** (`leaflet-src.js:12201`), sin
  depender de `detectRetina`, que aquí no se usa. Si el endpoint con clave no
  sirviera `@2x`, **el mapa se rompería en los MÓVILES y se vería perfecto en
  un escritorio** — el fallo más caro de encontrar. Primero se quitó por no
  poder probarlo; luego se probó y se devolvió (ver abajo).

La variante vector (`/gl/voyager-gl-style/style.json`) no se usa: Leaflet
pinta raster y el vector exigiría MapLibre.

### Probado en producción desde Postgres, no leyendo la configuración
La red de la sesión no alcanza `bailanow.com` ni `carto.com`, pero **la base
de datos sí tiene salida**: `net.http_get(...)` y leer la respuesta en
`net._http_response` permite comprobar el sitio vivo. Es la vía para verificar
producción desde aquí, y vale para cualquier cosa, no solo para el mapa.

- **El `200` no prueba nada por sí solo**: la tesela con la marca «API KEY
  REQUIRED» también se sirve con `200` y como `image/png`. Lo que distingue es
  el `content-length` (y `length(content)` NO vale: pg_net guarda el binario
  como texto y devuelve 8 en todas).
- Con clave **5641 bytes** · con clave `@2x` **14641 bytes** · sin clave
  **2049 bytes**, con `server: Varnish` y cabecera **`retry-after`** — esa es
  la degradada. Las dos con clave responden de verdad, así que **`@2x`
  funciona** y se devolvió al código.
- De paso se comprobó el `www` vivo: entonces `www.bailanow.com/mapa` → 301 a
  `https://bailanow.com/mapa` (`server: cloudflare`). **Ese sentido se invirtió
  ese mismo día**: hoy la raíz redirige a `www`. Ver «`www` es la dirección
  PRINCIPAL».

`src/lib/mapTiles.ts` · `ClaveMapaCard` en `AdminPage.tsx` · afecta a los
cuatro mapas (`MapPage`, `HomePage`, `RutasPage`, `AdminLocationModal`) ·
SQL: `supabase/clave-del-mapa.sql`.

## Los recursos de la ficha ya cumplen, y el correo de soporte NO existía (29/12/2026)
Repaso de la app contra la **documentación oficial de Play**, leída con
`net.http_get` desde Postgres porque la red de la sesión no alcanza
`support.google.com` (la de la base de datos sí). Las cifras de blogs no valen
para un requisito que rechaza la subida.

- **El icono incumplía.** Google pide literalmente «Archivo PNG de **32 bits
  (con alfa)**» y el nuestro era **24 bits sin alfa**: Chromium escribe RGB
  cuando la imagen sale totalmente opaca, que es justo este caso. Arreglado en
  **`scripts/render-store-assets.mjs`** (bandera `alfa` + `sharp.ensureAlpha`),
  no a mano, para que una regeneración no lo deshaga. El canal va **opaco
  (255/255)**: no se redondean las esquinas, porque la máscara la pone Play y
  un icono ya redondeado **se redondea dos veces**.
- **Las capturas NO faltaban.** El documento decía «faltan 2-4 más» y era
  falso: el mínimo para publicar son **2** y el listón de las recomendaciones
  editoriales son **4 con 1080 px de lado corto en 9:16**. Tenemos exactamente
  4 a 1080×1920, así que se cumplen los dos. Nada que hacer.
- Lo demás, comprobado byte a byte contra la especificación: cabecera 1024×500
  de 24 bits sin alfa ✅, capturas 24 bits sin alfa ✅, icono 207 KB sobre un
  límite de 1024 KB ✅, y `1920 ≤ 2×1080` para la regla de que el lado mayor no
  puede pasar del doble del menor (justo dentro).

### `soporte@bailanow.com` no existe y la ficha lo declaraba
`PLAY-STORE-LISTING.md` ponía ese correo como contacto de soporte. **Comprobado
contra Cloudflare Email Routing**: la única dirección encaminada es `hola@` →
`solfamendez41@gmail.com`, y **no hay regla de recogida** para el resto. Play
**publica** ese correo en la ficha y Google lo usa para avisar al
desarrollador, así que uno que rebota no es cosmético. Cambiado a `hola@`. No
se creó `soporte@` a propósito: el propietario dijo **«no toques el correo»**.
El placeholder de `contact_email` en el panel sugería el mismo correo
inexistente (el campo, además, **no lo lee nadie**: `site_config.contact_email`
no tiene fila y los `contact_email` de `src/` son de reservas y consultas de
partner, otra cosa).

### Había CUATRO documentos de Play y dos se contradecían
`PUBLICAR-EN-PLAY.md` (pasos) y `ENVIAR-A-PLAY.md` (cuestionarios) están bien:
el segundo declara en su cabecera que complementa al primero. El problema eran
los otros dos, los dos «ficha»: **`store-assets/android/FICHA-PLAY-STORE.md`
(18/12) decía otro nombre de app y otra categoría** que
`PLAY-STORE-LISTING.md` (26/12), que es la que cita la guía — `BailaNow` contra
**`BailaNow: Baila con IA`**, y Estilo de vida contra **Salud y bienestar**.
Teclear la vieja daría una ficha distinta de la prevista. **No se borró**: sus
tablas de seguridad de datos siguen siendo las más detalladas, así que lleva un
aviso arriba con la tabla de diferencias y a qué documento ir.

### Y las URLs de la ficha seguían en la raíz pelada
Consecuencia del cambio a `www` que nadie había repasado: la política de
privacidad y el sitio web que **se declaran por escrito en Play** apuntaban a
`bailanow.com`. Funciona (301), pero se declara la URL definitiva, no una que
rebota. Corregido también en `README.md` (producción, health, sitemap),
`LANZAMIENTO-CHECKLIST.md` (`APP_URL`, que es lo que pinta los botones de los
correos), `LANZAMIENTO.md`, `LAUNCH_PLAN.md` y `ENVIAR-A-PLAY.md`. **Se dejan
en la raíz a propósito** las de `deploy/CAMBIAR-HOSTING.md` y la auditoría:
son comprobaciones del 301, y cambiarlas rompería la prueba.

### En la app nativa NO se compra nada (29/12/2026)
Decisión del propietario, tomada sobre dos problemas distintos que compartían
causa: los **seis** caminos de pago (suscripciones, membresías, planes de
negocio, módulos, puntos y donaciones) hacen `window.location.href` a un
checkout de Stripe o PayPal, y **la app no sabía que era una app**.

- **El defecto que no depende de ninguna política**: Capacitor declara en sus
  propios tipos que *«by default, all external URLs are opened in the external
  browser (not the Web View)»*, y `capacitor.config.ts` no tiene
  `allowNavigation`. Así que el pago se va al navegador del móvil y el
  `success_url` de Stripe **aterriza ahí, no en la app**: se paga y te quedas
  fuera, sin camino de vuelta, con la app sin enterarse hasta que recargue.
- **Y el de política**: Google regula que se **enlace al pago desde dentro** de
  la app; dar acceso a lo comprado **fuera** sí está permitido. Los seis
  enlaces son lo primero. (Las reglas cambiaron en junio de 2026 para
  EEUU/Reino Unido/EEE y **no hay cifra fiable**: las fuentes son blogs que se
  contradicen entre sí. No se apoya ninguna decisión en un número inventado.)
- **`useCapacitor` ya existía y no lo usaba nadie.** El mecanismo estaba
  escrito y sin conectar, como pasó con el avatar VRM y las funciones de
  donación. La detección se movió a **`src/lib/plataforma.ts`** (una sola
  fuente; el hook reexporta) porque `businessPlans.ts` es una librería y no
  puede usar un hook.
- **El corte va al PRINCIPIO de cada manejador**, antes del `insert`. En
  suscripciones, membresías y planes de negocio la fila de `subscriptions` se
  crea *antes* del checkout: cortar después dejaría filas `pending` que nadie
  va a pagar nunca.
- **Con PayPal no basta con cortar el manejador**: su SDK pinta el botón y
  cobra **dentro de la página**, así que en `DonationButton` se sustituye el
  paso de método de pago entero.
- El aviso **nombra la web pero NO es un enlace** al pago, a propósito.
- **Lo que sigue funcionando en la app**: recargar puntos en la barra y con
  vale, que además es donde tienen sentido (se usan estando en el local).

**Probado en un navegador de verdad**, simulando `window.Capacitor`, no por
lectura: donaciones → app: sale el aviso, **sin botón de tarjeta y sin
PayPal**; web: botón de tarjeta y sin aviso. Membresías → app: sale el aviso y
**no navega**; web: sigue yendo a `/auth` como antes. **Los otros cuatro no se
pudieron ejercitar aquí**: exigen sesión iniciada y este contenedor no alcanza
Supabase. Usan el mismo mecanismo, pero no están probados de punta a punta.

### Tres colores distintos para la barra de estado, y ninguno era el de la marca
`capacitor.config.ts` decía `#EC4899` (el rosa de **Tailwind**) y
`useCapacitor` decía `#FF6B35` (un **naranja**, de la misma familia del naranja
heredado que ya pintaba mal los correos). El de la marca es `#E5127D`.
Corregidos los dos, aunque **el que de verdad pinta la barra es el de la
configuración**: el del hook es código muerto mientras `useCapacitorApp` no se
llame desde ningún sitio. **No se conectó** — engancharlo cambiaría también el
botón de atrás de Android, y eso no se toca sin pedirlo.

### Las pantallas de inicio: icono viejo y el modo claro sin la suya (29/12/2026)
`assets/splash.png` y `assets/splash-dark.png` eran **el mismo fichero byte a
byte**. Y como la app **arranca en claro** salvo que guardes lo contrario
(`App.tsx` solo pone `dark` si `localStorage['bailanow-dark'] === 'true'`) pero
**Android elige el splash por el tema del SISTEMA**, la mayoría veía un
destello negro que daba paso a una app blanca, en cada arranque.

- **Pintaba el icono anterior al rediseño del 26/12**: un bailarín solo en
  degradado anaranjado, cuando el icono actual es la pareja en el rosa de la
  marca. **No había SVG de origen**, así que no se podía regenerar. Ahora hay
  dos (`splash.svg`, `splash-oscuro.svg`) y **salen del mismo dibujo que el
  icono**, de modo que no pueden volver a separarse.
- **Montserrat de verdad** (Black y ExtraBold), que está instalada en el
  entorno de render. No es Nunito.
- **ZONA SEGURA, medida y no estimada**: con `androidScaleType: CENTER_CROP` la
  imagen cuadrada se recorta para cubrir, y en un móvil 1080×2400 **solo se ve
  el 45% central del ancho** (unos 1230 px de 2732). Todo el contenido vive en
  `1366 ± 575`. Comprobado simulando el recorte en móvil estrecho, móvil 16:9 y
  tablet horizontal: no se corta nada.
- **`SplashScreen.backgroundColor` se queda en `#0a0a0a`** a propósito: es un
  único valor que no puede variar por tema, y la imagen cubre la pantalla
  entera, así que cambiarlo solo movería de sitio el destello.
- **Los 11 MB de las 136 densidades no son coste de descarga**: el AAB reparte
  por densidad y cada móvil se baja las suyas. Comprimir los PNG generados se
  midió y da **solo un 3%**, así que no se hace.

### `npm run assets:android`: el paso manual ya no depende de la memoria
`npx @capacitor/assets generate` vuelve a poner `inset="16.7%"` en la capa de
**fondo** del icono adaptativo **y borra el comentario que explica por qué no
debe llevarlo**. Estaba documentado como «quitarlo a mano después de cada
generate» y ya se había tenido que hacer dos veces. Ahora lo hace
`scripts/iconos-splash-android.mjs` (renderiza → genera → corrige → comprueba),
y **el script detectó y corrigió el inset al ejecutarlo**, así que no es
teórico. Usar eso y no `generate` a secas.

### Una optimización «sin pérdida» rompió la conformidad, y se veía idéntica
Al recomprimir los PNG (el icono de 171 a 50 KB, el splash de 2018 a 647 KB,
sin tocar un píxel) pasé `effort` a `sharp`. **`effort` solo lo usa sharp en
modo paleta, y pasarlo lo activa**: las cuatro imágenes de la ficha salieron
como **PNG de paleta**, que no es ni «32 bits con alfa» (lo que Google exige
para el icono) ni «24 bits sin alfa» (para el gráfico destacado). La
optimización rompió justo la conformidad del cambio anterior, **y las imágenes
se ven exactamente igual**: lo cazó la comprobación del tipo de color, no la
vista. Arreglado con `palette: false`, y ahora el script **comprueba el tipo de
color al final y sale con error** si no cumple.

### El camino de firma ya está probado, sin tocar los secretos
`android-release.yml` es el workflow del día de publicar y tiene **0
ejecuciones**: mientras falten los secretos aborta en su primer paso, así que
`bundleRelease`, la configuración de firma de `build.gradle`, los parámetros
`-PversionCode`/`-PversionName` y la comprobación de que el AAB va firmado
**nunca se habían ejecutado**. Es el mismo punto ciego que tapó durante meses
el fallo de Node 20.

**`android-firma-prueba.yml`** recorre ese camino entero con un keystore que se
genera dentro del runner y se borra al final. Mismo alias `bailanow` y mismos
nombres de variable que el de verdad, que es el punto: si `build.gradle` no los
leyera, se vería ahí. **El AAB que produce NO sirve para Play** (clave de usar
y tirar): es una prueba de humo.

Contrasta la firma **de dos formas a propósito**: con el mismo
`unzip | grep .RSA` que usa `android-release.yml`, y con `jarsigner -verify`.
Si la primera estuviera mal daría un verde falso justo el día de publicar.

Cruzado además a mano y cuadra: el workflow define `KEYSTORE_PASSWORD`,
`KEY_ALIAS: bailanow` y `KEY_PASSWORD`, y `build.gradle` lee exactamente esos,
con el keystore en `../bailanow-release.keystore`, que es donde lo deja.

**Pasó en verde el 29/12/2026** (3,7 min). Lo que queda demostrado, y que nunca
lo había estado:

```
BUILD SUCCESSFUL in 1m 57s
package: name='com.bailanow.app' versionCode='99' versionName='0.0.0-prueba'
         compileSdkVersion='36' platformBuildVersionName='16'
AAB: 15587986 bytes
Comprobacion de Android Release (unzip/grep .RSA): PASA
Comprobacion independiente (jarsigner -verify): PASA
```

- **`-PversionCode` y `-PversionName` llegan de verdad**: salen 99 y
  `0.0.0-prueba`, que es justo lo que se pasó. Eso es lo que evita el rechazo
  por `versionCode` repetido, y estaba sin comprobar.
- **`compileSdk` 36**, que es lo que Play exige desde el 31/08/2026.
- **La comprobación de `android-release.yml` no es un verde falso**: coincide
  con `jarsigner`.
- El AAB firmado pesa **14,9 MB**. No es lo que se descarga nadie: Play reparte
  el AAB por densidad, ABI e idioma.

Lo único que cambia el día de publicar es **de dónde sale el keystore**.

### La app ARRANCA — comprobado ejecutándola (29/12/2026)
«Compila» no es «funciona». Un APK con la web mal empaquetada, un error de
JavaScript al inicio o un plugin que no resuelve **compila igual de verde y abre
en blanco**, y eso no deja rastro en el log. El único aviso habría sido el
informe previo al lanzamiento de Google, o sea **después** de subirla.

**`android-arranca.yml`** la instala en un emulador, la abre y comprueba: que no
hay excepción fatal, que el proceso vive, que **tiene el foco**, que Capacitor
cargó la WebView (`Loading app at https://localhost`) y que la pantalla **no está
en blanco**, midiendo la desviación típica de los píxeles. Semanal, no en cada
push: arrancar cuesta ~20 min frente a los 7 de compilar.

- **El detector de pantalla en blanco está probado en las dos ramas**, no solo
  visto pasar: imagen pintada → `PINTADO` y salida 0; plana → `EN BLANCO` y
  salida 1.
- **Busca además los colores de marca** (#E5127D y #C026D3). «No está en blanco»
  no es «es nuestra app»: una página de error del navegador también tiene tonos.
- **Las capturas no se pueden descargar desde esta sesión** (el almacenamiento de
  artefactos de GitHub está fuera de su red). Se bajan desde la página de la
  ejecución.

**Un fallo del test que parecía un fallo de la app.** La segunda ejecución dijo
«sin excepciones fatales» pero «el proceso ya no existe». Engañoso: las tres
capturas eran **idénticas y de 1,3 MB**, frente a los 120 KB de la buena — eso es
el escritorio del emulador, o sea que la app **nunca llegó a abrirse**, no que se
cerrara. Tres causas, todas en cómo se lanzaba: faltaba esperar a
`sys.boot_completed`, faltaba quitar el bloqueo de pantalla, y **`monkey`
devuelve 0 aunque no encuentre la actividad** (ahora `am start -W -n
.MainActivity`). Y el error propio: **silenciar la salida del lanzamiento**, que
era justo donde estaba la respuesta.

### Lo del splash: una comparación mal hecha, y la corrección
Se intentó ocultar el splash desde JavaScript (los 2500 ms fijos de
`launchAutoHide` son demasiado en un móvil rápido y poco en uno lento). Al ver
que la pantalla salía blanca a 1 s y 4 s **se dio por «regresión mía», y esa
conclusión estaba mal sacada**: las dos ejecuciones comparadas **también
diferían en cómo se lanzaba la app**.

| commit | splash oculto por JS | lanzamiento | 1 s / 4 s |
|---|---|---|---|
| `1b660f7` | no | `monkey` | 86-88 tonos |
| `22ea98d` | **sí** | `am start -W` | 8 tonos |
| `960db73` | no | `am start -W` | 10 tonos |

Con el método de lanzamiento **fijo**, quitar el cambio no devolvió el splash:
8 tonos contra 10. O sea que **el cambio no tenía efecto medible**, ni bueno ni
malo, y lo que mueve el número es `am start -W`, que **espera a que la actividad
esté arriba** antes de devolver — así que el cronómetro de las capturas empieza
más tarde en la vida del arranque.

- **Se queda revertido igualmente**, porque sin evidencia de que mejore nada, el
  valor seguro es `launchAutoHide`: no puede dejar la app congelada detrás de un
  splash que no se levanta. La función está documentada con este dato en
  `plataforma.ts`, no borrada, para que no se reintente a ciegas.
- **Lección del método, que vale para cualquier medición de aquí**: si entre dos
  ejecuciones cambian dos cosas, la comparación no dice cuál fue. Hay que fijar
  una.
- **El armazón blanco de los primeros segundos sigue siendo un problema REAL y
  aparte**, no causado por esto: el splash lo tapa durante 2,5 s. Arreglar eso
  —esperar a que haya **contenido**, no al primer fotograma— es lo que haría que
  el arranque se sienta rápido, y es una decisión de toda la app sobre qué
  significa «listo».

### Un fallo falso del test, y el error de JavaScript que NO es nuestro
La ejecución de la reversión salió **roja con la app viva y ejecutando
JavaScript**. La causa era mi comprobación del foco: un solo
`grep mCurrentFocus` que devolvió **cadena vacía**. Eso es «no se puede saber»,
**no «otra app está delante»**, y una comprobación que no sabe responder no
puede suspender — un fallo falso acaba en que nadie mira el verde. Ahora prueba
**tres fuentes de `dumpsys` con reintentos** y distingue los dos casos.

De paso salió en el log, 3 veces por arranque:

> `Error injecting safe area CSS: TypeError: Cannot read properties of null (reading 'style')`

**No es nuestro y no afecta a nada.** Lo lanza el propio Capacitor
(`@capacitor/android/.../plugin/SystemBars.java`), que inyecta
`document.documentElement.style.setProperty(...)` antes de que el documento
exista. Comprobado: en `src/` y en `index.html` **no se usa ni una vez**
`var(--safe-area-inset-*)`; lo que usamos es `env(safe-area-inset-*)`, que lo da
el navegador por su cuenta. Filtrado en el script **con el aviso de quitar el
filtro** si algún día se empieza a usar esa variable.

**Y el contador de píxeles de marca se queda como aviso, ahora sabiendo por
qué**: dos ejecuciones buenas dieron **120 y 6** con el mismo APK y el mismo
emulador. Veinte veces de diferencia según por dónde vaya la carga en ese
instante, así que cualquier umbral daría fallos falsos. Sirve para decidir si
mirar la captura, no para decidir.

### `/cerca` y «mi ubicación» estaban MUERTOS en la app Android (29/12/2026)
Salió preparando la subida a Play, auditando los permisos del manifiesto contra
lo que el código usa de verdad. Declaraba `INTERNET`, `CAMERA`, `RECORD_AUDIO`
y `MODIFY_AUDIO_SETTINGS`, y **ningún permiso de ubicación**. Pero el código
llama a `navigator.geolocation` en **tres** sitios: `NearMePage` (`/cerca`),
`MapPage` y `HomePage`. `/cerca` es «locales, eventos y artistas cerca de ti»,
una función central, y en la app **no funcionaba**.

**Fallaba en silencio, sin una línea en el log.** Verificado leyendo el código
de Capacitor en `node_modules`, no de memoria:

- **No está instalado `@capacitor/geolocation`**, así que es la API web dentro
  de la WebView y pasa por `BridgeWebChromeClient.onGeolocationPermissionsShowPrompt`.
- Esa función comprueba si la **app** tiene el permiso y, si no, lo pide en
  tiempo de ejecución. **Android deniega al instante, sin enseñar diálogo, un
  permiso que no está declarado en el manifiesto.**
- Resultado: `getCurrentPosition` llamaba a su callback de error con `code 1`,
  «Permiso de ubicación denegado», en todos los móviles.

**Por qué se declaran LAS DOS** y no solo la aproximada, que es lo único que la
app necesita (pide `enableHighAccuracy: false`): `PermissionHelper.hasPermissions`
exige **todos** los permisos del array y el callback del lanzador hace el AND de
todos. Con solo `COARSE`, `FINE` se autodeniega y el agregado sale `false`; el
respaldo de Capacitor que rescata el caso «solo aproximada» exige
`Build.VERSION_CODES.S`, o sea **Android 12**. Con `minSdk 24`, en Android 7 a
11 quedaría denegado igual. En Android 12+ el usuario sigue pudiendo elegir
«aproximada» y ese respaldo la acepta.

- Van con **`uses-feature` `location` y `location.gps` con `required="false"`**,
  y eso **no es decorativo**: declarar `ACCESS_FINE_LOCATION` hace que Play dé
  el GPS por obligatorio y **filtre la app en los dispositivos que no lo
  tienen** (tablets wifi). Quitar esa línea la haría desaparecer de la tienda
  para esa gente sin que nadie avise.
- **Seguridad de Datos: la posición NO se recopila.** Comprobado cómo se usa:
  va a estado de React y se consume **solo en el cliente** con `distanceKm()`
  para ordenar lo que ya está cargado; nunca se manda a Supabase ni se escribe
  en `localStorage`, y no toca `profiles.lat/lng`, que salen de
  `resolveCityCoords(city)`. Para Google «recopilar» es que el dato **salga del
  dispositivo**. Si algún día se manda al servidor, **cambiar esa respuesta
  antes de publicar**.
- `ENVIAR-A-PLAY.md` decía «no pidas el permiso de ubicación precisa» y partía
  de una premisa **incompleta**: acertaba en que lo guardado sale del nombre de
  la ciudad, pero ignoraba que la app además lee el GPS. Corregido.

**Cámara y micrófono sí estaban bien**, comprobado por el mismo camino:
`onPermissionRequest` pide `CAMERA`/`RECORD_AUDIO`/`MODIFY_AUDIO_SETTINGS`, que
están los tres, y solo concede a orígenes de confianza (un iframe de terceros
se deniega). Eso mueve el escáner QR de la barra, `DanceStage`,
`DanceSyncCamera` y `MoveRecorder`.

**Comprobado contra el APK instalado, no contra el XML.** El manifiesto del
repositorio es solo la entrada: Gradle lo fusiona con los de las librerías y lo
que acaba dentro puede no ser lo escrito. El test de arranque lee ahora los
permisos con `dumpsys package` del APK ya instalado, y pasó en verde con los seis
esperados. **Es informativo a propósito** (imprime y no suspende): así añadirlo
no podía tumbar un workflow que ya estaba en verde, y un cambio legítimo de
permisos no da un fallo falso.

Y esa comprobación **enseñó algo a la primera**: el APK declara también
**`VIBRATE`**, que no está en nuestro manifiesto — lo mete
`@capacitor/haptics`, y **ningún fichero de `src/` usa Haptics**. Otro plugin
instalado y sin conectar, como `useCapacitor` y el avatar VRM. **No se quita a
propósito**: es un permiso normal, no pide nada al usuario ni entra en Seguridad
de Datos, y arrancar una dependencia la víspera de subir por una ganancia
cosmética es mal cambio. Si algún día sobra, desinstalar el plugin y
`npx cap sync android`; borrar la línea no sirve, la pone la librería.

### Lo que se comprobó y NO había que tocar
- **`usesCleartextTraffic` sigue sin ponerse, y es lo correcto.** Desde Android
  9 el HTTP sin cifrar está bloqueado por defecto, así que una URL `http://`
  fallaría en la app. Contadas en 12 campos de 6 tablas (streams de radio,
  portadas, avatares, vídeos): **cero**. Y aunque apareciera una, **no sería un
  problema de la app**: una página HTTPS también bloquea un stream `http://`
  como contenido mixto, así que la web ya impone lo mismo. Añadir el permiso
  debilitaría la app para nada y Play lo marca.
- **`navigator.share` no existe en la WebView de Android**, pero las dos
  llamadas (`ProfileEditModal`, `PublicProfilePage`) van dentro de
  `if (navigator.share)` con salida alternativa. No hay nada roto.

### Cuatro páginas legales le decían a Google que eran la PORTADA (29/12/2026)
Salió comprobando que la URL de la política de privacidad **que se declara en la
ficha de Play** responde de verdad. Esa está bien (`/legal/privacidad`: 200,
título propio, canonical propio), pero tirando del hilo apareció que
`LegalPage` sirve **siete** páginas con contenido real y solo **tres** estaban
en el mapa de prerenderizado. Comprobado en producción con `net.http_get`: las
cuatro que faltaban —`aviso`, `reembolsos`, `vendedores`, `conducta`— devolvían
200 con el `<title>` y el `<link rel=canonical>` **de la portada**.

Es la misma familia que las fichas ocultas del 28/12: por cada una se le decía
a Google «esta URL es en realidad la portada», o sea que la descarte. Y dos de
ellas importan para una app social que se sube a Play: la **política de
reembolsos** y el **código de conducta**.

- Título y descripción copiados **literalmente** de `CONTENT` en
  `LegalPage.tsx` (`title` + `intro`), que es lo que pinta `usePageMeta` con el
  sufijo ` · BailaNow`. Si no coincidieran, el HTML del build y el navegador
  dirían cosas distintas de la misma página.
- Añadidas también a `STATIC_URLS` del sitemap: las dos listas van a la par.
- Las **cuatro rutas cortas** (`/privacidad`, `/terminos`, `/cookies`, `/legal`)
  son `<Navigate>` puro y también declaraban ser la portada. Se les puso
  canonical a su destino, el mecanismo de `/negocios` → `/precios`. **No** van
  al sitemap: una URL del sitemap que canonicaliza a otra se contradice sola.
  Nada las enlazaba y no estaban indexadas, así que el daño era pequeño.
- Páginas fijas prerenderizadas: 67 → **75**. Sitemap v8: **279 URLs**, 7
  legales.

### El workflow de compilación ahora corre también una vez por semana
Llevaba desde el 26/12 sin ejecutarse (30 commits) porque solo se dispara con
`android/**`. **Eso no era un fallo**: la mitad web la prueba Vercel en cada
push y una pantalla rota no rompe Gradle. Lo que no vigilaba nadie es la
**deriva externa** — `npx cap sync` resuelve el CLI de Capacitor desde npm en
ese momento y Gradle se baja plataforma, build-tools y plugins, y cualquiera de
esas piezas puede dejar de resolver sin un solo commit, justo como pasó con
`android-actions/setup-android`. Añadido `schedule` los lunes a las 06:17 UTC.

## Bar El Patio: el primer local con imagen REAL propia (29/12/2026)
Alta aportada por el propietario (bar dominicano en Colmenar Viejo, inaugura el
31/12/2026). Importa por el **precedente**, no por la ficha:

- **Las fotos se sirven desde el PROPIO DOMINIO**, en `public/locales/`. Es la
  salida al problema pendiente de `picsum.photos` y Unsplash: no se puede subir
  a Supabase Storage desde esta sesión (la red del contenedor no alcanza
  `*.supabase.co`), pero un fichero en `public/` lo copia Vite a `dist/` y lo
  sirve Vercel. 3 MB de PNG → **306 KB** de JPEG a 1200 px (portada) + **76 KB**
  de recorte cuadrado (logo).
- **Se descartó WebP a propósito**: pesa menos, pero algún rastreador de vistas
  previas puede no pintarlo y aquí los enlaces vuelan por WhatsApp. El riesgo no
  compensa unos KB.
- **La dirección se geocodificó, no se estimó.** `net.http_get` a Nominatim
  desde la BD devolvió el **número de portal** (`40.6595041,-3.7687627`, CP
  28770). Es la primera ficha con coordenada exacta en vez del centroide de la
  ciudad. Vale para cualquier local: la red de la sesión no sale, la de Postgres sí.
- **`verificado = true` con fuente PRIMARIA, y la nota lo dice.** No hay fuentes
  de terceros porque el negocio aún no ha abierto; la nota deja escrito que el
  origen es el anuncio del propietario y que la dirección sí está contrastada.
  Es distinto de los 14 verificados con prensa y directorios.
- El estilo **Merengue sale del hashtag** del anuncio y la nota avisa de que
  **no está confirmado que el bar tenga baile**. Dejarlo vacío lo habría sacado
  de todos los filtros (el fallo de Azúcar Madrid y La Carbonería).
- Sin horario a propósito: el anuncio no lo da. Hasta rellenarlo, la tarjeta
  dice **«Cerrado»**, porque `is_open` pinta ese distintivo.
- `geo.ts`: **Colmenar Viejo es municipio propio**, a ~30 km de la capital, no
  un barrio. Su centroide no es el de Madrid.

**Las URLs de ciudad llevan espacio y mayúsculas** (`/Colmenar%20Viejo`,
`/donde-bailar/salsa/Colmenar%20Viejo`). Es feo pero **no está roto**: las
cuatro se comprobaron en producción y sirven su propio `<title>` y su propio
canonical, no el de la portada. Es la convención que ya tienen las 20 ciudades;
pasarlas a slug movería ~80 URLs ya indexadas, así que es una migración, no un
arreglo. Sitemap: 279 → **284**.

## Play Store: la cuenta existe y el reloj lo marcan los testers (30/12/2026)
La cuenta de desarrollador está **creada y pagada**, y es **personal**. Eso lo
cambia todo respecto a lo que decía antes este documento: lo que bloquea la
publicación **ya no son los secretos de firma**, es el calendario.

Google exige a las cuentas **personales creadas después del 13/11/2023** una
**prueba cerrada con 12 testers participando de forma continua 14 días** antes
de poder pedir producción. Leído de su página viva, no de memoria. Tres cosas
que no se ven venir y están en `PRUEBA-CERRADA.md`:

- **Los 14 días son seguidos y se cuentan hacia atrás** desde el día que se pide
  producción. *«Los testers que se unan, participen menos de 14 días y lo
  abandonen no se tendrán en cuenta.»* Por eso hay que reunir **16-18 personas,
  no 12**: una baja el día 13 reinicia a esa persona.
- **Hay que RESUMIR los comentarios de los testers** para que concedan
  producción. No basta con contar instalaciones: hay que recoger opiniones desde
  el día 1. Es lo que más gente pilla por sorpresa.
- **Las pruebas abiertas solo se habilitan DESPUÉS** de tener producción, así que
  no hay atajo.

**Las cuatro verificaciones tienen un orden obligatorio**, no es libre: Google
dice que identidad y **dispositivo** son requisito previo del **teléfono**, que
va el último. El dispositivo tarda *«menos de un minuto»* (app móvil de Play
Console, Android 10+, no rooteado, y **no** tiene que ser el móvil del número
registrado). La identidad es la única con revisión humana y **Google no da
plazo**. La declaración de **operador** no tiene espera.

- **BailaNow es «operador»** según la definición de Google (actividad comercial).
  Y **en el EEE la declaración es visible para los consumidores**, así que la
  dirección del perfil de pagos —si es el domicilio particular— puede acabar
  pública. **Decidirlo antes de enviar la verificación**: cambiarla después
  obliga a repetirla.
- **Los 25 $ no se reembolsan si la verificación de identidad falla**, y los
  documentos deben coincidir con el perfil de pagos.

### La ficha vendía una app que no es
La descripción larga no nombraba ni una vez *discoteca*, *local*, *evento*,
*artista*, *marketplace*, *radio*, *muro* ni *comunidad* — comprobado palabra por
palabra. Vendía una academia de baile con IA cuando el directorio es la mayor
parte de lo que hay, **y las capturas que se suben enseñan el directorio**:
descripción y capturas se contradecían. Reescrita en orden locales → filtros por
estilo → eventos → artistas → clases, y luego lo demás.

- **Cero palabras de compra**, comprobado automáticamente. No es estilo: la
  política de pagos de Play prohíbe *«llevar a los usuarios a un método de pago
  que no sea el sistema de facturación de Google Play»*.
- Cifras contadas contra la BD, no estimadas: 61 locales / 22 ciudades / 43
  artistas / 17 estilos. **Fuera las cifras de eventos, mercado, TV y radio** (7,
  13, 3 y 1): hoy restan. **El muro está a 0 publicaciones** y se nombra como un
  sitio donde subes lo tuyo, no como una comunidad llena.
- **Categoría a «Estilo de vida»**, no «Salud y bienestar»: es un directorio de
  ocio nocturno con referencias a alcohol que encima hay que declarar aparte.
- Capturas: **6**, todas 1080×1920 y PNG de 24 bits sin alfa. `capturas-play.cjs`
  tiene ahora **modo `--produccion`**, que fotografía www.bailanow.com en vez de
  `dist/` y es el único que da capturas de catálogo con datos y fotos reales —
  las páginas de catálogo leen Supabase y sus fotos salen de dominios externos,
  los dos inalcanzables desde la sesión. Mockearlas daría imágenes rotas.

### Play Billing: el marketplace NO lo necesita
Leído de la política de pagos el 30/12/2026, y cambia el plan de monetización.
Hay que usar Play Billing para *«funcionalidades, contenido digital o
productos»*, y **no debe usarse** para *«productos físicos»* ni *«servicios
físicos … o entradas para eventos en directo»*.

| Vía | ¿Billing si se vende dentro? |
|---|---|
| Anuncios | No aplica. **Declarado «Sí contiene anuncios»** |
| Suscripciones, streaming de pago, **puntos** (son «monedas virtuales») | **Sí, obligatorio** |
| **Marketplace** (clases y servicios presenciales) y **entradas de eventos** | **NO**: la política los excluye por su nombre |

O sea que **el marketplace y las entradas pueden entrar en la app sin pagar el
15%**. Las suscripciones y los puntos, no.

- **Compras digitales / compras en la aplicación → NO.** Dejó de ser «Sí» el
  29/12/2026 al cortar los seis caminos de pago; nueve ficheros consultan
  `esAppNativa()`. Los documentos decían lo contrario y estaban viejos.
- **Riesgo abierto**: el aviso de la app dice *«se gestionan desde tu cuenta en
  bailanow.com»*, y la política prohíbe los *«flujos … que dirijan a los
  usuarios a un método de pago distinto»*. No es un enlace, pero nombrar el
  dominio está en la zona gris. La alternativa segura es *«Esta función no está
  disponible en la aplicación»*. **Decisión del propietario, sin tomar.**
- **Acceso a la app**: 16 rutas van tras `ProtectedRoute`, así que Play exige
  credenciales de demostración. Ojo: **el chat exige match mutuo** y sin
  prepararlo el revisor lo ve vacío.

### El APK se llevaba dentro 9,4 MB que no usa
`dist/` entero viaja dentro del APK. El vídeo de Bar El Patio lo habría casi
duplicado (7,3 MB sobre 8), y era peso muerto: la BD referencia esas fotos con
URL **absoluta** y la app las pide a la red igual (comprobado: cero rutas
relativas). Lo mismo con las **287 páginas prerenderizadas**, que existen solo
para Google y WhatsApp.

`scripts/aligerar-apk.mjs` las quita justo antes de `cap sync`; `npm run
sync:android` lo encadena y **los cinco workflows** lo usan (la lección de
`android-actions/setup-android`, que se arregló en uno de tres).

- **Seguro porque se leyó el código de Capacitor**: `WebViewLocalServer.java:63`
  devuelve `index.html` para toda ruta sin extensión.
- **El mensaje del script decía «el APK baja 9,4 MB» y era falso**: 9,4 MB es lo
  que baja `dist/`. El APK comprime: los 7,3 MB de JPEG y MP4 se descuentan casi
  enteros, pero 2,1 MB de HTML casi idénticos se quedan en 0,69 MB empaquetados
  (artefacto 17.431.542 → 16.740.650 bytes). El ahorro real ronda los **8 MB**.

Documentos: `PUBLICAR-EN-PLAY.md` (pasos y keystore de principio a fin) ·
`ENVIAR-A-PLAY.md` (formularios, monetización, cuenta demo) ·
`PLAY-STORE-LISTING.md` (textos) · `PRUEBA-CERRADA.md` (los 12 testers).

### El AAB firmado YA EXISTE (30/12/2026) — y el obstáculo no era técnico
`android-release.yml` paso de **0 ejecuciones** a una en verde: 16 pasos,
`versionCode 1`, `versionName 1.0`, alias `bailanow`, artefacto
`bailanow-android` de 29,2 MB con el `.aab` y un `.apk` de prueba. El camino
de firma, que solo estaba probado con una clave desechable, esta ahora
ejercitado con la de verdad.

Lo que costo no fue el codigo: fue **mover un valor de 5.000 caracteres desde
el PC hasta un formulario web**. Siete intentos. Seis fallos, y casi todos
mios:

- El script **abortaba** si ya existia un keystore, sin decir como continuar.
  La persona tenia la clave creada y le faltaba solo subir los secretos.
- Una linea **decorativa** (imprimir la fecha de caducidad del certificado)
  tumbaba el script entero con InvokeMethodOnNull, despues de crear la clave y
  antes de copiar el base64. Causa: **keytool esta traducido** y en un Windows
  en español dice «Valido desde», no «Valid from». Yo di por hecho el ingles.
- `$ErrorActionPreference = 'Stop'` convierte en excepcion terminante **todo
  lo que un programa externo escribe por el canal de errores**, y `gh auth
  status` escribe ahi su mensaje normal de «aun no has iniciado sesion». El
  script moria justo antes de pedir el permiso.
- El script daba **`LISTO.` en verde sin que los secretos estuvieran puestos**:
  no puede consultar GitHub, asi que el Enter final se leia como «hecho». Un
  verde que miente es peor que un rojo. Y ese mismo Enter borraba el fichero
  con la contraseña.
- Del lado de la persona, los tres fallos fueron **el mismo**: pegar el
  comando en vez de su resultado, pegar dos comandos en la misma linea, y
  pegar el comando en el campo «Nombre» del secreto. **Eso no se arregla
  explicandolo mejor.**

**La leccion es de diseño, no de instrucciones**: mientras un secreto tenga
que viajar a ojo entre tres ventanas, va a fallar. Se arreglo QUITANDO el
trasvase. `scripts/terminar-keystore.ps1` instala Java y `gh` si faltan, pide
el permiso de GitHub por navegador, crea la clave y **sube los secretos con
`gh secret set` directamente desde el fichero**: el valor no pasa por el
portapapeles, ni por la pantalla, ni por el repositorio. Despues **verifica
con `gh secret list`** que GitHub los tiene, en vez de fiarse del codigo de
salida, y lanza el build el solo.

- `scripts/crear-keystore.ps1` se queda como la via manual, ya con sus cuatro
  fallos corregidos. **Para desbloquear a alguien, usar el otro.**
- Desde la sesion **no se pueden listar los secretos**: `/actions/secrets`
  devuelve 403 por el proxy. Y al intentar imprimir solo los nombres con
  `toJSON(secrets)` dentro del workflow, GitHub marco la ejecucion como
  `action_required`. Las dos barreras son correctas; revertido.
- **Perder la clave de subida NO es el fin de la app**, al contrario de lo que
  decia antes esta documentacion. Con Play App Signing la clave de firma la
  guarda Google, y la de subida se restablece desde el formulario de ayuda de
  Play Console sin afectar a los usuarios. Lo irrecuperable es perder la de
  **firma** gestionandola uno mismo, que no es el caso. El aviso exagerado
  estaba teniendo el efecto contrario al buscado.

### Enviada a revisión y PUBLICADA en Alpha el mismo día (30/12/2026)
**14 cambios enviados**, prueba cerrada Alpha, 177 países + resto del mundo,
lista «Testers Alpha». Nada en producción. Lo que salió por el camino y no
estaba previsto en ningún documento:

- **El canal pedía países y tenía 0.** Se seleccionaron **todos**: en una prueba
  cerrada quien puede instalar lo decide la **lista de correos**, y el país solo
  filtra dentro de ella. Limitar a España habría dejado fuera a los testers
  dominicanos y a cualquiera de viaje, y **esos no cuentan para los 12**.
- **Google rechazó 2 de los 26 correos por inexistentes** y no deja crear la
  lista hasta quitarlos: quedan **24**. Contar 23 a efectos del mínimo, porque
  la cuenta de desarrollador (`solfamendez41@`) normalmente no cuenta como
  tester.
- **«Declaración de ID de publicidad»** → **No**, y comprobado por dos vías, no
  leyendo el manifiesto del repositorio (que no basta: las librerías inyectan
  permisos al fusionar). El APK ya compilado declara 7 permisos vía
  `dumpsys package` y **`AD_ID` no está**; y no hay ninguna dependencia que lo
  pida (ni AdMob, ni `play-services-ads`, ni Firebase Analytics). El pre-roll
  usa el **IMA HTML5** dentro de la WebView, que **no alcanza el ID de Android**
  —eso es del SDK nativo— y las etiquetas VAST no llevan `rdid`/`idtype`/`is_lat`.
  **El día que entre AdMob, `play-services-ads` meterá `AD_ID` solo y esta
  declaración pasa a «Sí»**: cambiarla ANTES de subir esa versión.
- **Declaración de recursos de IA** → **etiquetados**. Las 8 capturas son
  pantallazos reales de la app (Playwright), sin IA; pero el icono y la cabecera
  se rasterizan de SVG **escritos por Claude**. Ningún modelo generó píxeles, el
  diseño sí salió de una IA. Etiquetar no penaliza; no etiquetar sería inexacto.

**APROBADA el 30/12/2026 a las 17:54**, el mismo día: versión 2 (1.0)
**publicada** en Prueba cerrada - Alpha, canal **Activo**, 24 usuarios, y el
enlace `https://play.google.com/apps/testing/com.bailanow.app` ya ofrece
«Conviértete en probador». Horas, no los 2-7 días que se habían previsto.
Dato **reportado por el propietario**: no se pudo comprobar desde la sesión.

**Lo que queda no es técnico**: que los 24 **instalen** (aceptar no basta) y
recoger sus comentarios **desde el día 1** — Play pide un resumen para conceder
producción, y es lo que más gente pilla por sorpresa. El reloj de los 14 días
es **por persona**, desde que cada una instala, así que hay que apuntar la
fecha de cada uno; Play no lo enseña de forma cómoda.

## Eliminar la cuenta: la mitad que faltaba estaba DENTRO de la app (30/12/2026)
Google Play lo exige a toda app que permita registrarse, y son **dos** cosas:
una URL pública que lo explique **y** poder iniciarlo desde la app. Faltaban las
dos, cada una por un motivo distinto.

**La página no se leía sin JavaScript.** `/legal/eliminar-cuenta` devolvía 200
con el `<title>` correcto pero **sin el cuerpo**: todo el texto lo pintaba
React. Google abre esa URL y comprueba que diga el nombre del paquete, los
pasos y los plazos. Ahora el texto va escrito en el HTML del build, dentro de
`#root`. **Se puede hacer sin riesgo porque `src/main.tsx` monta con
`createRoot().render()` y NO con `hydrateRoot`**: React descarta lo que haya
dentro. Con hidratación esto daría un desajuste y rompería la página — se
comprobó antes de tocarlo. Acotado a esa ruta: las otras **76 páginas fijas
siguen con `#root` vacío**, byte a byte igual que antes.

El texto tiene **una sola fuente**, `src/seo/eliminar-cuenta.json`, que leen la
página de React y `gen-prerender.mjs`. Dos copias se separan en la primera
edición, que es justo lo que ya pasó con las dos listas de rutas públicas.

**Un `auth.admin.deleteUser()` a secas estaba mal dos veces**, las dos
comprobadas leyendo las claves foráneas reales, no suponiendo:
- **Fallaría en seco** para cualquiera con un local, un evento, un servicio o
  una reseña: hay **18 columnas con `on delete no action`**. Un botón que solo
  funciona con cuentas vacías es peor que no tenerlo, porque falla el día que
  se usa de verdad.
- **Destruiría la contabilidad**: `transactions.user_id` va en **CASCADE**, y la
  página legal promete conservar los apuntes 6 años. Las tres columnas
  financieras (`transactions`, `withdrawals`, `subscriptions`) son nulables, así
  que el rastro se **desata** en vez de borrarse.

Criterio: **borrar** el contenido personal; **desatar** el catálogo público
(`venues.owner_id`, `events.owner_id` a NULL — una discoteca no desaparece
porque su dueña se vaya, la ficha queda sin reclamar) y los registros que deben
sobrevivir; **borrar a mano** los anuncios que publicó (`services`, `courses`,
`gigs`, `jobs`), porque su clave es `no action` y no tienen borrado suave: dejar
un servicio sin dueño que alguien pueda intentar contratar es peor que quitarlo.

**Función SQL y no Edge Function**: `auth.uid()` nativo, sin clave de servicio,
todo en una transacción, y las sesiones mueren solas porque **`auth.sessions` va
en CASCADE** desde `auth.users` (comprobado).

### Dos fallos que solo aparecieron EJECUTÁNDOLA
- **Supabase prohíbe el `delete` directo sobre `storage.objects`**:
  `storage.protect_delete()` responde *"Direct deletion from storage tables is
  not allowed. Use the Storage API instead."* Los ficheros los quita el
  **cliente** antes de llamar. Las rutas salen de `mis_ficheros()`, que lee
  `storage.objects.owner`: **no se adivinan**, porque `choreo-moves` usa
  `<uid>/…` pero `uploadHelper` usa `<carpeta>/<nombre>` y una regla por prefijo
  dejaría ficheros atrás. Si fallan, **la cuenta se borra igual** y se dice:
  negar el borrado por un fallo de almacenamiento es negar un derecho por un
  problema que no es de quien lo pide.
- **El registro de auditoría bloqueaba su propia clave foránea.**
  `audit_logs.actor_id` va con `set null`, pero el guardia de inmutabilidad
  rechazaba **todo** UPDATE, ese incluido, así que el borrado moría con un
  42501. Choque entre dos diseños correctos. Se abre una rendija del tamaño
  exacto: se admite solo si `actor_id` es **lo único** que cambia y pasa a NULL.
  **No vacía el registro**: la fila conserva `actor_email` y `actor_role`, o sea
  la autoría; lo que se suelta es el puntero a una cuenta que ya no existe. Y el
  cliente no puede abusar: `authenticated` solo tiene SELECT sobre esa tabla.

SQL: `supabase/eliminar-mi-cuenta.sql` · Front: `src/lib/eliminarCuenta.ts`,
`src/components/EliminarCuentaPanel.tsx` (al final de `/perfil`)

## La cuenta demo no tenía contraseña: entró con Google (30/12/2026)
`franmendezorange@gmail.com` daba «User already registered» al registrarse y
«contraseña incorrecta» al entrar. **No había ninguna contraseña que acertar**:
`encrypted_password` vacío y único método `google`. La documentación de Supabase
explica también el primer mensaje — registrarse con correo cuando ya existe una
cuenta OAuth con esa dirección devuelve una respuesta ofuscada, para que no se
pueda sondear quién está registrado.

- **El flujo de recuperación SÍ funciona en producción**, y hasta ese día estaba
  sin probar (0 correos en todo el histórico): `recovery_sent_at` 14:23:08 y
  `last_sign_in_at` 14:23:29.
- **`ResetPasswordPage` no exige que el enlace sea de recuperación**: su
  respaldo acepta **cualquier sesión abierta**, así que desde una sesión de
  enlace mágico se puede fijar contraseña sin conocer la anterior. Ese fue el
  camino, y funcionó (contraseña puesta a las 14:29:46).
- **Ojo al preparar una cuenta demo sobre una cuenta real**: no se le cambió el
  nombre («Fran Méndez Orange» es el de una persona) ni se le declaró género.
  El script original ponía `gender = 'mujer'` para esquivar el requisito de
  presencia verificada; aquí se cumplió el requisito de verdad, siguiendo el
  local con 2 h de antelación, que es lo que `presencia_valida()` pide a quien
  no declara género.
- **Fallo latente del script de demo**: `handle_new_user` crea el perfil al dar
  de alta, así que su `insert … on conflict do update` solo tocaba
  `solo_verificados` y **el género de la pareja se quedaba nulo** — con lo que su
  presencia no era válida y la lista del local salía vacía. La prueba en seco no
  lo vio porque solo miraba `hay_match`.

### Cambiar contraseña, ahora en el perfil
Antes solo se podía por `/auth/reset`, que únicamente se alcanza por el enlace
de un correo. **Se adapta a la cuenta**: a quien entró con Google no se le pide
la actual, porque no la tiene, y pedírsela la dejaría encerrada. Lo decide
`tengo_contrasena()`, no el cliente: `user.identities` no distingue el caso con
fiabilidad después de añadir una contraseña a una cuenta OAuth.

**La contraseña actual se comprueba a mano** (reautenticando) porque
`updateUser({password})` **no la verifica**: con la sesión abierta basta. Sin
eso, quien se encontrase un móvil desbloqueado podría quedarse con la cuenta.

La regla (8 caracteres, una letra, un número) vive ya en un solo sitio,
`src/lib/contrasena.ts`, y `ResetPasswordPage` la importa: eran dos copias a
punto de separarse.

## Los duplicados estaban INVERTIDOS: la ficha vacia era la visible (30/12/2026)
Veinticinco locales tenian dos fichas, una visible y otra oculta, y en trece de
ellos **la que se mostraba era el cascaron**: sin direccion, sin coordenadas,
sin descripcion y sin horario, mientras la oculta llevaba todo. Siete estaban
**completamente vacias** (Quiebra Canto Bogota, Siboney, Mama Rumba, La Clave
Paris, La Pachanga Paris, Afrika Club y Merengue Club Zona Colonial) y seis a
medias (los tres de Valencia sin coordenadas, los tres de Londres sin
descripcion).

- **Se RELLENA, no se pisa.** El `UPDATE` solo escribe donde la ficha visible
  esta vacia: `coalesce(nullif(trim(v.campo),''), …)`. La visible es la buena;
  la oculta solo aporta lo que a aquella le falta. En La Pollera Colora, por
  ejemplo, la visible ya tenia direccion y se quedo con la suya, no con la de
  la gemela, que era otra.
- **El mojibake habia que arreglarlo AL COPIAR.** Las fichas ocultas son de un
  lote sembrado con UTF-8 leido como CP1252, y su `open_hours` lleva el guion
  largo roto (`â€"`) **casi siempre**: copiarlas tal cual habria metido
  "Vie-SÃ¡b" en trece fichas vivas, o sea en el `<title>`, el JSON-LD y la
  vista previa de WhatsApp. Conversion `WIN1252` -> `UTF8`, la misma de la
  seccion de los nombres rotos.
- **La conversion se probo ANTES, en un `select` aparte**, porque
  `convert_to` lanza excepcion con cualquier caracter que no exista en CP1252
  y en medio de un `UPDATE` eso lo tumba entero: 33 fuentes, todas
  convertibles, 0 restos. Resultado comprobado despues: **0 fichas visibles
  con mojibake**.
- **Una comprobacion mia parecia estar mintiendo y no lo estaba.** El aviso de
  mojibake salia en 24 de 25 filas y el de "falta horario" en las 25, que es la
  pinta tipica de una expresion regular mal escrita (la leccion de
  `trg_profiles_sin_direccion`). Mirados los valores en crudo, las dos cifras
  eran **correctas**: el guion roto esta en casi todos los horarios y ninguna
  ficha visible tenia `open_hours`. Comprobarlo costo una consulta; darlo por
  bueno en cualquiera de los dos sentidos habria costado mucho mas.
- Las 39 gemelas ocultas quedan marcadas como duplicado en
  `verificacion_nota`, con `verificado = false`. **No se borra ninguna**: son
  el respaldo del volcado y borrar datos no lo decide Claude.
- **Lo que esto NO hace: verificar.** Los datos volcados salen del mismo lote
  sembrado y **no estan contrastados con ninguna fuente**. Trece fichas pasan
  de vacias a completas, que es mejor para quien las lee, pero siguen
  contando como «sin mirar» hasta que alguien las repase como se hizo con
  Madrid, Barcelona, Valencia y Sevilla. Una ficha completa parece mas
  fiable que una vacia sin serlo.

## Las 24 que faltaban: ya NO queda ninguna ficha sin revisar (31/12/2026)
**56 visibles: 48 verificadas, 8 en duda, 0 sin mirar.** Primera vez que el
catalogo entero esta juzgado. De las 24 que nadie habia mirado, en 12 ciudades:
**20 existen, 2 se ocultan y 2 quedan en duda.**

El vuelco es mayor que en Valencia (7 de 9) y confirma la leccion al reves que
Madrid (4 de 13): **estas 24 arrastraban la huella completa del lote sembrado**
—coordenadas 0,0 o el centroide de la ciudad, sin telefono, foto de `picsum`,
sin reclamar, alta del 29/07/2026— **y 20 son locales reales**, varios
historicos: El Salon Los Angeles (CDMX, 1937), Le Balajo (Paris, 1936), Siboney
(Cali, 1981), Juan Sebastian Bar (Caracas, 1973), El Mani es Asi (Caracas,
1986). La huella dice **a quien mirar**, nunca quien miente.

### Tres direcciones estaban MAL, y dos las habia puesto yo el dia antes
Es el hallazgo que importa, porque desmiente lo que se podria suponer del
volcado de duplicados del 30/12:

| ficha | decia | es |
|---|---|---|
| **Quiebra Canto** (Bogota) | Calle 88 #13A-51 (Parque 93) | **Carrera 5 #17-76, La Candelaria** |
| **Afrika Club** (Sto. Domingo) | Avenida George Washington, «frente al Malecon» | **Paseo de los Locutores 58, Evaristo Morales** |
| El Tibiri (Medellin) | Circular 73 con 74 | **Calle 44B #70-03** |

Las dos primeras **se volcaron desde la ficha gemela el 30/12**. O sea que
rellenar una ficha vacia desde su duplicado le dio una direccion **falsa y de
aspecto plausible**, que es peor que el hueco que tenia. Estaba avisado en la
seccion anterior («volcar no es verificar») y aqui esta el caso concreto: **un
dato heredado de un lote sembrado no mejora por cambiarse de fila.**

### Ocultados (2)
- **La Clave Club Paris** — no existe. Hay una *soiree* La Clave en el Studio de
  l'Ermitage (una noche, no un local) y en la calle que daba la ficha hay otra
  escuela, Salsa Studio. Ademas **«la clave» es el patron ritmico de la salsa**,
  o sea una frase hecha: el mismo patron que los «Azucar» de Valencia y «Salsa
  Sabor y Control» de Sevilla. Hay clubes La Clave reales en Marbella, Nueva
  York y Besancon; en Paris no.
- **El Salon Los Angeles (segunda ficha)** — duplicado vacio del salon real.
  **La fusion del 30/12 no lo cogio porque las DOS estaban visibles** y aquella
  buscaba parejas visible+oculta. Si quedan mas duplicados, son de este tipo.

### En duda, y siguen VISIBLES (2)
- **Vip's Calafell** — existe (C/ Monturiol 25, aforo 1400, con noches SBK),
  **pero la prensa local dice que cierra el 31 de diciembre** al vencer el
  alquiler, con el edificio en venta. Es hoy. No se oculta un local que existe
  por una noticia: decision del propietario.
- **Sala Tumbao (Alicante)** — no hay ninguna «Sala Tumbao», pero si **cuatro**
  locales Tumbao con musica latina (Tumbao VIP, Tumbao Tropical Bar, Tumbao
  Tropical Puerto, El Taller Tumbao) y la ficha no tiene direccion ni telefono
  con que desempatar. Es el caso de «La Bora Bora» -> «Bora Bora», pero con
  varios candidatos: elegir uno seria inventar.

### Coordenadas: geocodificadas, y una descartada por mentir
Cinco fichas estaban en **0,0** (el golfo de Guinea). Geocodificadas con
Nominatim desde Postgres, como Bar El Patio. Son Havana resolvio **por el
nombre del local**, no solo la calle.

**Nominatim devolvio un sitio equivocado y se detecto mirando su respuesta**:
preguntado por «Teatro Nacional de Cuba» contesto **Teatro Apolo, Circo
Nacional, Santos Suarez**, que es otro barrio. Se descarto y se uso la del
municipio Plaza de la Revolucion, con la nota diciendolo. **Leer el
`display_name` que devuelve, no solo el lat/lng**: un geocodificador siempre
contesta algo.

### La circularidad ya es un riesgo real
Las busquedas se hacen con `blocked_domains: bailanow.com`. Es obligatorio
desde Valencia, donde buscar un local devolvio **nuestra propia web como unica
fuente**. Ahora que estamos indexados, confirmar una ficha con ella misma es el
error facil de cometer.

## Los estilos: 23 fichas sin ninguno, y la guia no filtraba por estilo (31/12/2026)
Repaso de calidad de datos al quedar el catalogo entero revisado. **23 de 56
fichas visibles no tenian ni un estilo** y tres llevaban uno que no existe en
`dance_styles`. Quedan **3 sin estilos, y las tres correctamente**.

**Una afirmacion que hice por el camino era falsa y se corrige aqui**: dije que
sin estilos un local «no sale en ningun filtro». **No existe ningun filtro de
locales por estilo** — ni en `/venues`, ni en `/explorar`, ni en `/cerca`, ni
en `/mapa`. Donde los estilos cuentan de verdad es en la seccion de locales de
los articulos del blog (`src/lib/blog.ts`, con `.contains('style',[etiqueta])`),
en lo que pinta el mapa y en la propia tarjeta. La frase equivalente que ya
estaba escrita en este documento para Azucar Madrid y La Carboneria arrastra el
mismo error.

### `/donde-bailar/<estilo>/<ciudad>` servia la MISMA lista para todos los estilos
Eso si es un fallo, y toca **78 paginas del sitemap**. `DanceGuidePage` aplicaba
`style.syn` solo a los **eventos**; los locales los sacaba por ciudad y punto.
O sea que `/donde-bailar/salsa/Madrid` y `/donde-bailar/bachata/Madrid`
ensenaban exactamente los mismos locales bajo un titular que prometia lo
contrario. Para Google eso es contenido duplicado a escala, justo lo que hunde
un dominio entero.

- Ahora filtra con `.overlaps('style', etiquetas)`, y las etiquetas **se
  derivan de `dance_styles`**, no de una lista cableada: un estilo nuevo
  funciona sin tocar el fichero. La familia se resuelve por contencion, asi que
  `/salsa` trae tambien Salsa Cubana y Salsa Colombiana, y `/salsa-cubana` solo
  esa.
- **El respaldo se declara en voz alta.** Si no hay ningun local con ese
  estilo se ensenan los de la ciudad —mejor que una seccion vacia— pero el
  titular cambia a «Locales de baile en X» y una linea lo dice. Presentarlos
  como si fueran del estilo es lo que causaba el problema.
- `/donde-bailar/zouk/...` no casa con nada porque **Zouk no esta en
  `dance_styles`** aunque si en el mapa de slugs de la guia. Cae al respaldo, y
  ahora se nota en vez de disimularse.

### Rellenados 16 estilos desde las fuentes ya recogidas, no inventados
Salen de lo que la propia `verificacion_nota` de cada ficha dice que tocan
(«templo de la salsa», «salsa los martes, bachata el primer jueves», «timba y
son»). No es suponer: es aplicar lo que las fuentes ya decian.

**El Salon Los Angeles lleva `Latin Mix`** y no danzon ni cumbia: las fuentes
dicen «danzon los martes y tropical los domingos», y `Latin Mix` es la etiqueta
generica que existe. Inventarle una concreta habria sido peor.

### Tango, Flamenco y Son Cubano anadidos al catalogo
Faltaban, y eso dejaba **cuatro fichas verificadas** sin poder llevar ningun
estilo: las tres milongas de Buenos Aires (Club Gricel, La Catedral, La
Glorieta) y La Carboneria de Sevilla. Estaba apuntado como decision pendiente
desde el 29/12.

- Se resolvio por el lado reversible: anadir una etiqueta es un `insert` y
  apagarla es `update dance_styles set active=false`. Nada se pierde.
- **Flamenco no es latino**, y es la unica de las tres que ensancha lo que el
  catalogo dice ser. Se anade porque La Carboneria ya estaba dentro, verificada
  contra la Junta de Andalucia. Si se prefiere estrechar el catalogo, lo que
  toca es retirar la ficha, no dejarla muda.
- **`Son` suelto** (La Negra Tomasa) paso a `Son Cubano`, que es la etiqueta
  real. **`Swing`** (Bailongu) se deja como estaba: la escuela lo ensena de
  verdad, pero no es un estilo latino y no se le crea entrada.

### Y un mojibake que mi comprobacion anterior no miraba
`La Topa Tolondra` llevaba **`Salsa CaleÃ±a`**, que se le ensenaba al usuario
tal cual en la ficha. El «0 con mojibake» del 30/12 era cierto pero **mas
estrecho de lo que sonaba**: miraba nombre, descripcion y horario, no el array
`style`. Pasado a `Salsa Colombiana (Caleña)`, que ademas es la etiqueta del
catalogo.

### Una consulta mia dio un numero falso y se detecto a tiempo
El primer recuento decia «33 fichas con un estilo fuera del catalogo». En el
subconsulta `select name from dance_styles` la columna `name` **no existe en
esa tabla**, asi que Postgres la resolvio contra el `venues.name` de fuera:
comparaba cada estilo con el nombre del propio local. El numero real es **3**.
Es la misma familia que `emitir_factura` y `send-admin-invite`: **comprobar la
columna antes de usarla**, y aqui ademas una referencia correlacionada no da
error, da un resultado plausible.

### 66 guias ENLAZADAS le decian a Google que eran la portada (31/12/2026)
Salio comprobando en produccion el arreglo de arriba, no leyendo el codigo. La
guia enlaza desde cada pagina a otros 5 estilos (`otherStyles`), pero el
sitemap y el prerenderizado solo cubrian **3**. Con `net.http_get`:

| URL | titulo y canonical |
|---|---|
| `/donde-bailar/salsa/Madrid` | propios |
| `/donde-bailar/merengue/Madrid` | **de la PORTADA** |
| `/donde-bailar/zouk/Madrid` | **de la PORTADA** |
| `/donde-bailar/salsa-cubana/Madrid` | **de la PORTADA** |

3 estilos x 22 ciudades = **66 URLs**, y **no es un caso raro: las enlaza la
propia web**, que es como Google las descubre. Misma familia que las fichas
ocultas del 28/12 y las cuatro legales del 29/12.

- La causa de fondo eran **tres copias** de la misma lista. Ahora hay una,
  `src/seo/estilos-guia.json`, que leen `DanceGuidePage` y `gen-prerender.mjs`.
  El sitemap conserva la suya porque corre en **Deno y no puede importar de
  `src/`** — con el aviso al lado, igual que `rutas-publicas.json` contra
  `STATIC_URLS`.
- Anadidos `merengue` y `salsa-cubana`: existen en `dance_styles` y tienen
  locales. **Retirado `zouk`**, que no se anade: no existe en `dance_styles`,
  asi que su guia no puede filtrar nada y enseñaria la ciudad entera en las 22.
  Eso es contenido fino repetido 22 veces. **Mejor no enlazarlo que indexar una
  pagina vacia.**
- **Hay que REDESPLEGAR la Edge Function `sitemap`**, que es el paso que se
  olvida: `gen-sitemap.mjs` la descarga en cada build, asi que el fichero del
  build no cambia solo por fusionar. Desplegada v10 (`verify_jwt: false`,
  conservado) y comprobada llamandola: **331 URLs, 130 guias, merengue 26,
  salsa-cubana 26, zouk 0**. Y despues hace falta **otro build**, porque el que
  salio de la fusion se hizo antes del despliegue.
- Paginas fijas prerenderizadas: 76 -> **96**.

**Trampa latente comprobada y hoy inofensiva**: el sitemap saca sus ciudades de
las 10 fijas + **las de los partners activos** + las de los locales, y el
prerenderizado solo de las 10 fijas + las de los locales. Una ciudad con
partner y sin ningun local saldria en el sitemap sin que nadie la prerenderice,
o sea otra vez el canonical de la portada. Comprobado en la BD: hoy son
**cero**. El dia que un partner se active en una ciudad sin locales, aparece.

## Las fotos de relleno: 163 aleatorias fuera, y un tercer generador escondido (31/12/2026)
El catalogo tenia **tres** fuentes de imagen de relleno, no una, y solo la
primera se habia nombrado nunca. No son equivalentes y por eso no se trataron
igual: lo que decide es **si la imagen la eligio alguien o salio al azar**.

| fuente | que es | que se hizo |
|---|---|---|
| **picsum.photos** · 163 | foto **ALEATORIA** de su catalogo | **fuera** |
| **images.unsplash.com** · 89 | fotos de baile y conciertos **elegidas a mano** | **se quedan** |
| **ui-avatars.com** · 46 | cuadro de 200x200 con las **iniciales** | se queda como avatar, **fuera del `og:image`** |

- **`/seed/NNN` no elige la foto, solo la hace estable.** Era una imagen
  cualquiera presentada como si fuera el local, el artista o el evento.
- **El daño no estaba en la tarjeta, estaba al compartir.**
  `gen-prerender.mjs` escribe esa URL en `og:image`, asi que **eso es lo que
  veia quien recibia el enlace por WhatsApp**. Sin foto, el prerenderizado deja
  `og-default.png`, que es la imagen de marca: **quitarla MEJORA la vista
  previa**, no solo la ficha.
- Las de Unsplash **no se tocan**: su licencia permite uso comercial y como
  marcador de posicion son correctas. Cambiarlas por un hueco no es una mejora.
- **No se borran a ciegas**: las 163 URLs quedan en `fotos_relleno_20261231`,
  con RLS y **sin GRANT para nadie** — la leccion de `venues_backup_20261208`,
  donde el GRANT era la bomba y el RLS solo la tapa. Comprobado que `anon` no
  la lee. SQL: `supabase/fotos-de-relleno.sql`.

### El orden importa: primero el renderizado, luego el dato
`/venues` y `EventsPage` pintaban **`<img>` PELADOS**. Quitar la foto antes de
arreglarlos habria dejado la imagen rota en las dos paginas principales del
catalogo. Por eso fueron **dos migraciones**, cada una despues de su arreglo de
codigo. Las de `/mapa`, `/cerca` y la guia ya estaban dentro de un `&&` o un
ternario y no pintan nada roto.

#### Esa ultima frase era FALSA para `/mapa` (31/12/2026)
Un `&&` no salva nada cuando **la imagen es lo unico que da altura** al
contenedor. En la tarjeta del local seleccionado del mapa, el `<img>` iba
`w-full h-28` —se mide el solo— y sus hermanos son todos `absolute`: el
degradado, la X de cerrar y el bloque del nombre. Sin foto, el `relative` se
quedaba en **cero**, y el nombre del local, en blanco, se salia del
`overflow-hidden` del padre. O sea que **seleccionar en el mapa cualquiera de
los 54 locales sin foto daba una tarjeta de 40 px que no decia de quien era**.
Lo causo la propia migracion de arriba: antes todos tenian una foto de picsum,
asi que el `&&` era siempre cierto y el caso no existia.

- **Probado en un navegador, no razonado**: dos tarjetas con el mismo CSS, una
  con foto y otra sin ella → `alto 152 / titulo dentro: si` contra
  `alto 40 / titulo dentro: NO`. La captura lo ensena.
- **Regla**: si el `<img>` lleva su propia altura (`h-28`, `h-40`) y tiene
  hermanos `absolute`, no se condiciona — va `AppImage`, que siempre pinta
  algo. Solo es seguro condicionar cuando el padre ya tiene altura propia
  (`aspect-video`, `h-48`) o cuando el bloque entero esta dentro del `&&`.
- **Repasado el resto del codigo con esa regla**: 17 candidatos, y en los 16
  restantes la imagen va `absolute inset-0` o `h-full` dentro de un padre con
  altura, asi que no colapsan. `/mapa` era el unico.
- De paso, las tarjetas de `/cerca`, `/artistas` y la guia pintaban un emoji
  gigante o un icono donde no habia foto. Ahora llevan el mismo marcador que
  `/venues`: el hueco vacio se veia de **seis maneras distintas** en la misma
  web. En `/cerca` el emoji no se pierde, ya iba de distintivo arriba a la
  izquierda.
- `AppImage` acepta ahora `src` nulo. Las columnas de foto de Supabase son
  nulables y es justo el caso que el componente existe para cubrir; obligar a
  un `?? undefined` en cada llamada seria ruido.

### El respaldo de `AppImage` dependia de Unsplash
Eran **cuatro URLs enlazadas en caliente**. El dia que dejaran de servirse se
queda sin imagen media web y no avisa nadie: el mismo problema que el modelo
VRM de pixiv. Ahora salen del propio dominio (`public/placeholder/`),
generadas por `scripts/render-placeholders.mjs` desde la **misma pareja del
icono** — no se dibuja una ilustracion nueva para esto.

- **En SVG y no PNG.** Es un degradado con una silueta: en PNG el paisaje salia
  a **575 KB** y habia que generarlo al doble para las pantallas retina; en SVG
  son **2,1 KB** y nitido a cualquier tamaño. El resto de graficos van en PNG
  porque **Play Store lo exige**; aqui no lo exige nadie. Y estas **no van al
  `og:image`** — ahi sigue `og-default.png`, que cualquier rastreador sabe pintar.
- `AppImage` con `src` vacio va ya directo al respaldo. Un `src=""` **SI**
  dispara `error` (comprobado en Chromium despues de que una primera prueba mal
  escrita dijera lo contrario: el oyente iba **despues** del `src`, asi que no
  podia enterarse). Lo que se evita es la peticion de mas y el parpadeo.

### `ui-avatars`: el dato esta bien, el uso no
Aparecio al comprobar produccion, no leyendo el codigo: cinco de seis fichas
servian como `og:image` un **cuadro de 200x200 con las iniciales** sobre un
color que **ni siquiera es el de la marca** (verde, ambar, rojo). Facebook pide
600x315 para la tarjeta grande y recomienda 1200x630, asi que eso se ve como un
sello diminuto.

- **No se borro nada.** Como avatar redondo junto al nombre esta bien y es lo
  que haria el componente igualmente; solo 2 de 56 locales tienen avatar real.
  Lo que se arreglo es **quien elige la imagen de compartir**: `seo-data` hacia
  `cover || image_url || avatar` y ahora pasa por `social()`, que descarta
  `ui-avatars.com` y `picsum.photos`. Devolviendo null, el prerenderizado deja
  `og-default.png`.
- `picsum` se filtra ahi **tambien** aunque ya no quede ninguno en la BD, para
  que no pueda volver por la puerta de atras.
- **Hay que REDESPLEGAR `seo-data`** (v4, `verify_jwt: false` conservado) **y
  despues construir**: el prerenderizado la descarga en cada build, asi que
  fusionar no basta. Es el mismo paso que se olvida con el sitemap.

### Y los avatares de iniciales tampoco se piden fuera (31/12/2026)
Arreglado el `og:image`, quedaba el otro lado: `ui-avatars.com` seguia pintando
**49 avatares** en 13 ficheros. Ahora los dibuja `src/lib/avatarIniciales.ts`,
que devuelve un **SVG en `data:` URI** con el degradado de marca. Tres razones,
y la tercera es la que no se ve leyendo el codigo:

- **Dependencia de terceros en caliente.** El dia que ese servicio deje de
  responder se queda sin avatar media web y no avisa nadie. Es el mismo
  problema que el modelo VRM de pixiv y que el respaldo de `AppImage`.
- **Cinco colores que no son los de la marca** (verde, ambar, rojo, azul…),
  elegidos por el servicio segun el nombre.
- **`dist/` viaja DENTRO del APK**, asi que cada avatar era una peticion de red
  desde la app. Un `data:` URI no sale a ninguna parte.

- **La CSP se comprobo ANTES de fiarse del cambio**: `img-src` lleva `data:` en
  los tres sitios (`vercel.json`, `deploy/Caddyfile`, `public/_headers`). Una
  CSP sin `data:` habria dejado **todos** los avatares en blanco, en silencio.
  Es exactamente el fallo que esta documentado para la CSP: no da error
  visible, simplemente deja de funcionar.
- **El respaldo se decide en el render y con un estado, NO reescribiendo
  `e.target.src` dentro del `onError`**, que es el patron habitual: si el
  respaldo tambien fallara, aquel se reasigna la misma URL y vuelve a disparar
  `error`, o sea un bucle de peticiones.
- **La tipografia es la pila del sistema a proposito**: un SVG dentro de un
  `<img>` es un documento aislado y **no ve las fuentes de la pagina**, asi que
  pedir Montserrat ahi daria un respaldo cualquiera segun el dispositivo.
- Las conjunciones de una letra se descartan: «Daniel y Desirée» daba **DY** y
  ahora da **DD**. Solo si queda algo con lo que formar las iniciales.
- Comprobado en un navegador con nombres reales del catalogo:
  `imagenes=7 todas_cargadas=true peticiones_de_red=0 fallos=0`, y en `dist/`
  **0 ficheros con `ui-avatars`**.

### Y 62 de las 105 guias de estilo eran la misma pagina (31/12/2026)
Continuacion directa del arreglo del filtro por estilo y de las 66 guias
enlazadas. Ya filtraban bien y ya estaban prerenderizadas las cinco; lo que
nadie habia medido es **cuantas tienen de verdad un local de ese estilo en esa
ciudad**. La respuesta: **43 de 105**. Las otras 62 caen al respaldo y pintan
la lista generica de la ciudad, asi que por cada ciudad habia hasta **cinco
URLs casi iguales compitiendo entre ellas**. Contenido fino a escala, que es lo
que hunde un dominio entero.

| estilo | con locales | vacias |
|---|---|---|
| bachata | 12 | 9 |
| salsa | 20 | 1 |
| kizomba | 2 | 19 |
| merengue | 6 | 15 |
| salsa-cubana | 3 | 18 |

- **La pagina sigue existiendo y respondiendo** para quien llegue por un
  enlace. Lo que se retira es **ofrecersela a Google**: sale del sitemap, no se
  prerenderiza, y la propia web deja de enlazarla.
- **Retirarla del sitemap no basta, y es el error facil de cometer**: la guia
  enlazaba a otros cinco estilos desde cada pagina, que es justo como Google
  las descubre. `otherStyles` filtra ahora por los estilos que tienen locales
  **en esa ciudad**, y la seccion entera se oculta si no queda ninguno.
- Tocaba **cuatro sitios**, y la regla de familia (un local es de la familia
  `salsa` si alguna etiqueta CONTIENE «salsa») esta ahora escrita en tres de
  ellos con el aviso de que son copias: `DanceGuidePage.tsx`,
  `scripts/gen-prerender.mjs` y la Edge Function `sitemap`. La cuarta,
  `seo-data`, solo tuvo que **exponer `style`** para que el prerenderizado
  pueda saberlo.
- **`DanceGuidePage` pasó de dos consultas a una.** Antes pedia los locales
  filtrados y, si salia vacio, los de la ciudad; ninguna de las dos devolvia
  `style`, que es lo que hace falta para decidir a que otras guias enlazar.
- **Probado de extremo a extremo por un camino independiente**, no leyendo el
  codigo: se levanto un servidor local que suplanta a `seo-data` con los 56
  locales reales y se corrio el build de verdad contra el
  (`VITE_SUPABASE_URL=http://127.0.0.1:8799`). Salieron **43 guias — bachata
  12, salsa 20, kizomba 2, merengue 6, salsa-cubana 3**, que cuadra con el SQL
  exactamente. Y comprobado una a una: `kizomba/Madrid` existe con titulo
  propio, `kizomba/Miami` no; `merengue/Colmenar Viejo` si, `merengue/Cali` no.
- **Desplegadas `seo-data` v5 y `sitemap` v11** (las dos con `verify_jwt:
  false`, leido antes). Llamando al sitemap vivo: **331 → 244 URLs, 130 → 43
  guias**. Y **despues hace falta un build**, porque lo que sirve
  bailanow.com es el fichero del build, no la funcion viva.

## Fase 3 del rediseño: 101 objetivos tactiles pequeños, y el CTA no era del color de la marca (31/12/2026)
Medido con Playwright sobre `dist/` servido en local, a 390x844, no estimado a
ojo: se listo **cada elemento interactivo de menos de 44 px** en seis rutas.
Salieron **101**, y la mayor parte venia de un solo sitio.

| ruta | antes | ahora | que queda |
|---|---|---|---|
| `/venues` | 17 | **1** | el enlace del aviso de cookies |
| `/eventos` | 19 | **1** | idem |
| `/artistas` | 22 | **1** | idem |
| `/explorar` | 17 | **2** | idem + la casilla, ya dentro de una fila de 44 |
| `/mapa` | 16 | **4** | idem + los 3 creditos de Leaflet |
| `/` | 10 | **2** | idem + el campo de busqueda |

- **La cabecera aportaba los mismos 3 objetivos pequeños a TODAS las paginas**,
  y por eso era el arreglo de mas alcance de la app: la fase 1 (PR #308) solo
  habia tocado el cuerpo de la portada, nunca `Navbar.tsx`. El boton de menu
  iba a **36x36 y sin ningun nombre accesible** (`aria-label` vacio y sin
  texto), asi que un lector de pantalla anunciaba "boton" y nada mas.
- **El conmutador de tema estaba al reves**: `w-10 h-10` en movil y `w-11 h-11`
  en escritorio. El dedo esta en el movil, no en el raton.
- Los chips de filtro iban a 39-40 px en el catalogo y a **26 px** los de radio
  de `/cerca`. Se suben con `min-h-11` y sin `py-*`, que es lo que los
  aplastaba.

### `/mapa` era la UNICA pagina sin `<h1>`
Las demas tienen exactamente uno. Va **`sr-only`**, no visible: el mapa ocupa
la pantalla entera y un titular encima taparia el propio mapa. Sin el, un
lector de pantalla no sabe decir de que pagina se trata.

### Lo que se mide y se DEJA, que tambien es una decision
- **Los creditos de Leaflet, CARTO y OpenStreetMap (12 px)**: los pone Leaflet
  y los exige la licencia. Agrandarlos a 44 px seria absurdo.
- **El enlace «Mas informacion» del aviso de cookies (15 px)**: WCAG 2.5.8
  **exceptua expresamente** los objetivos que van dentro de una frase. Forzarlo
  a 44 px partiria el parrafo.
- **El campo de busqueda de la portada (21 px de alto)**: es un campo de texto
  dentro de una pastilla de 60 px que se ve perfectamente. Darle `min-h-11`
  dejaria la pastilla en ~70 px y eso si cambia el diseño del hero, que no se
  toca sin pedirlo.

### `pink-500` NO es el rosa de la marca, y fallaba AA
`tailwind.config.js` reescribe `brand.pink`, `brand.orange` y los `gradient-*`
a `rgb(var(--brand))`, pero **`pink-500` y `fuchsia-600` a secas NO**: son el
`#EC4899` y el `#C026D3` de Tailwind tal cual. Y `#EC4899` con texto blanco
encima da **3,53:1** contra el minimo AA de 4,5:1 — comprobado por dos caminos
independientes que coinciden al segundo decimal: a mano con la formula de WCAG
y midiendo en el navegador.

Afectaba al **boton «Unete», que es el CTA mas importante de la web**, al aviso
de Premium de la barra lateral, a los chips activos y al boton «Ver N
resultados» del panel de filtros. Con `--brand` (#D91177) son 4,89:1 y con
`--brand-secondary` (#C026D3) 4,71:1, asi que los dos extremos del degradado
pasan.

- **Es la misma familia que el `#f97316` de los correos**: un color literal que
  se escapa del sistema de tokens y pinta la marca de un color que la app no
  tiene. En la web no se nota porque los dos son rosas.
- **No es un cambio de paleta**: es hacer que el codigo use la paleta que ya
  esta declarada. Quedan **229 usos de `pink-500` en 57 ficheros**; aqui solo
  se han tocado los **tres componentes cuyo fallo esta medido**
  (`Navbar`, `Sidebar`, `SmartFilters`). El resto esta en paginas que esta
  sesion no puede renderizar (necesitan Supabase), asi que **afirmar que fallan
  seria suponerlo**.

### Mis propias cifras de contraste en modo oscuro eran FALSAS
El medidor daba 43 fallos en la portada en oscuro, con ratios de 1,05 a 1,23.
**Era un fallo mio, no de la web.** Mi funcion `fondoReal` sube por los padres
buscando un fondo opaco y, al encontrar un degradado, se queda con su parada
**mas clara** como «caso peor» — que en modo oscuro es justo la equivocada.

Comprobado contra los pixeles de verdad, ocultando el texto y fotografiando lo
que hay detras: el fondo real es `rgb(12,13,21)` y el contraste **7,42:1**, o
sea que pasa de sobra. Lo mismo con el `rgba(252,231,243,.9)` de «abiertos» en
claro, que el medidor daba a 1,12 y de verdad esta a **5,71:1** sobre el
`rgb(153,58,96)` que se pinta.

**Leccion de metodo**: un medidor que modela el fondo en vez de mirarlo da
numeros plausibles y equivocados. Ante una cifra rara, fotografiar el pixel.
Los emoji (🏙️ 📍) tambien salen como fallo y tampoco lo son: se mide el
`color` del texto, que en un emoji a color no pinta nada.

### `/explorar` estaba en el sitemap siendo un `<Navigate>`
`App.tsx` la declara `<Navigate to="/cerca" replace />`, o sea que es la misma
pagina que `/cerca`, pero estaba en `STATIC_URLS` **y sin `canonical`** en el
mapa, asi que se declaraba canonica de si misma con titulo y descripcion
propios. Comprobado en produccion con `net.http_get`: `/explorar` devolvia 200
con canonical `https://www.bailanow.com/explorar` y `/cerca` el suyo. Dos URLs
compitiendo por una sola pagina.

- Arreglado con el mecanismo que ya existia: `canonical` a `/cerca` y
  `soloHtml`, y **fuera del sitemap** — una URL del sitemap que canonicaliza a
  otra se contradice sola. Es el criterio de `/negocios` -> `/precios` y de las
  cuatro rutas legales cortas.
- **Barridas las SIETE rutas de redireccion** contra las dos listas, no solo
  esta: las otras seis (`/academia`, `/cookies`, `/legal`, `/privacidad`,
  `/promocionate/unete`, `/terminos`) ya estaban bien, y las dos listas estan
  por lo demas exactamente a la par (0 en una y no en la otra, en los dos
  sentidos).
- Desplegada `sitemap` **v12** (`verify_jwt: false`, leido antes). Llamandola
  en vivo: **244 -> 243 URLs**, `/explorar` 0 apariciones, `/cerca` 1, guias 43
  sin cambio. **Y despues hace falta un build**, porque lo que sirve
  bailanow.com es el fichero del build.

## Los duplicados ya estaban arreglados: 13 esperados, 1 real (31/12/2026)
Con el OK expreso del propietario se fue a arreglar «los 13 duplicados
invertidos» y lo primero fue comprobar el estado, no fiarse de lo escrito. **El
volcado del 30/12 si se habia ejecutado**: de 56 fichas visibles, las que tienen
gemela oculta y siguen incompletas son **1**, no 13.

- La unica es **The Host** (Madrid), a la que le falta el horario. **No se
  rellena**, y es la decision que importa: el `open_hours` de su gemela es una
  **cadena vacia**, asi que no hay nada que copiar. Inventarle un horario a un
  local real es justo lo que el 31/12 produjo **dos direcciones falsas** al
  volcar desde fichas sembradas (Quiebra Canto y Afrika Club). Un horario
  inventado es peor que el hueco: la gente planea la noche con el.
- **Duplicados con las DOS fichas visibles: cero.** Era el caso que el pase del
  30/12 no cubria por diseño (buscaba parejas visible+oculta), y el ultimo,
  El Salon Los Angeles, se oculto el 31/12.
- Barrido tambien por **parecido de nombre** (`similarity > 0.35`) y por
  direccion identica, no solo por nombre exacto, que es lo que dejaba fuera
  casos como «La Bora Bora» / «Bora Bora». Los 4 candidatos que salieron son
  **falsos positivos**: el parecido viene del sufijo « Valencia» del nombre, y
  sus direcciones son distintas.

**Lo que si estaba roto**: `Parc del Forum` (Barcelona) seguia en **lat/lng 0,0**,
que lo pinta en el golfo de Guinea. Geocodificado con Nominatim desde Postgres
(41.4101105, 2.2204167) **comprobando su `display_name`**, que es la leccion del
31/12 — un geocodificador siempre contesta algo, y preguntado por el Teatro
Nacional de Cuba devolvio otro barrio. Esto **no** resuelve si la ficha debe
estar: el recinto existe pero es el espacio de eventos de Primavera Sound, no una
sala de baile. Sigue siendo decision del propietario.

Estado del catalogo: 56 visibles · 0 con mojibake · 1 sin coordenadas -> **0** ·
6 sin direccion · 6 sin descripcion · 23 sin horario · 41 gemelas ocultas
marcadas como duplicado.

## El rosa de Tailwind, fuera: 233 usos a cero (31/12/2026)
Continuacion de la fase 3, con OK expreso. `pink-500` **no es el rosa de la
marca**: `tailwind.config.js` reescribe `brand.pink`, `brand.orange` y los
`gradient-*` a `rgb(var(--brand))`, pero `pink-500` a secas es el `#EC4899` de
Tailwind. **233 -> 0.**

| donde | antes | ahora |
|---|---|---|
| clases en `src/**/*.tsx,ts` | 233 | **0** |
| `#EC4899` escrito a mano (interfaz) | 6 sitios | **0** |
| `pink-500` dentro de `src/index.css` | 3 reglas | **0** |
| `from-[#EC4899]` (valor arbitrario) | 3 | **0** |
| `#EC4899` en el CSS construido | 9 | **0** |

- **`text-*` va a `accent` y el resto a `brand`**, que es lo que ya documentaba
  este fichero: `--accent` es el rosa cuando hace de TEXTO, y en oscuro sube a
  #EF3895 porque sobre fondo oscuro el rosa tiene que ir mas claro. Para
  rellenos con texto blanco encima, `--brand`.
- **Un barrido de clases no basta, y fue el hallazgo del trabajo.** Despues de
  dejar `src/**/*.tsx` a cero, el CSS construido **seguia teniendo nueve veces
  el rosa de Tailwind**: estaba en `@apply` dentro de `src/index.css` y en
  clases de valor arbitrario. Entre ellos **`.input-field:focus`, que es el
  borde de TODOS los campos de la app**. Solo se vio mirando el `dist/`.
- **Lo que NO se toca**: `pink-50/100/300/400/600/700/900`, `fuchsia` y `rose`
  son otros tonos (tintes, bordes, modo oscuro) y cambiarlos si seria un cambio
  de paleta. Tampoco los `#EC4899` de `mockData.ts`, `cmsStore`, `appStore` y
  `ticketStore`: son datos de muestra, no la paleta.
- **Stripe no entiende variables CSS**, asi que `StripePayment` leia un hex
  clavado. Ahora lee `--brand` del documento y lo traduce a hex, con respaldo
  `#D91177`: el formulario de pago sigue al rosa que se edita en vivo en
  SuperAdmin en vez de quedarse atras, que es lo que les pasa a los correos y
  al icono. Comprobado en navegador: devuelve `#d91177` en claro y en oscuro.
- `PaymentGateway` si puede usar la variable: en un `style` en linea las
  variables CSS se resuelven. El pin del mapa del panel **no**, porque
  `pinMapa` construye un `data:` URI; ahi va el literal.

### La comparacion visual: el suelo de ruido era igual de grande que la señal
Primer intento: 18 capturas antes/despues daban hasta **21,88%** de pixeles
distintos en `/venues` en oscuro, y `VenuesPage.tsx` **no tenia ni un cambio
mio**. En vez de explicarlo, se hizo el control: fotografiar **el mismo build
dos veces**. Dio **21,39%**. O sea que la diferencia no medía nada.

La causa son los esqueletos de carga con `animate-pulse`: cada ejecucion los
pilla en una fase distinta. Congelando animaciones y transiciones desde
`addInitScript`, el **suelo de ruido baja a 0,000%** y la comparacion pasa a
medir color.

Con el ruido a cero, el cambio real es de **0,12% a 1,32%** de pixeles por
pantalla, sin un solo desplazamiento de maquetacion. Y la prueba que lo cierra:
el **delta maximo de canal en toda la web es 55**, que es exactamente la
diferencia de verde entre los dos rosas (72 -> 17). No desaparece nada ni se
mueve nada; solo cambia el color, y justo en la cantidad prevista.

**Es la misma leccion que el splash de Android**: si entre dos ejecuciones
cambian dos cosas, la comparacion no dice cual fue. Aqui lo que cambiaba era la
fase de una animacion.

### Y mi medidor de contraste estaba mal de tres formas
Las cifras de contraste de la fase 3 en modo oscuro ya se habian dado por
falsas. Al reescribir el medidor para que compare contra el **pixel realmente
pintado** aparecieron tres sesgos mas, todos descubiertos porque daban
resultados imposibles:

1. **Promediar la caja entera** mezcla las esquinas redondeadas y el antialias
   con la pagina de detras, y aclara el fondo. El boton «Unete» salia a 3,95:1
   cuando de verdad pasa. Arreglado recortando hacia dentro y usando la
   **mediana**, no la media.
2. **El texto con degradado** (`bg-clip-text` + `text-transparent`) tiene
   `color` transparente, que se leia como **negro**: de ahi los «rgb(0,0,0)
   sobre…» de titulares que en pantalla son rosas. Se descarta.
3. **El menu lateral vive fuera de pantalla** con `translateX(-100%)`: tiene
   caja y texto, pasaba todos los filtros, y su recorte fotografiaba pixeles de
   otro sitio — por eso salian decenas de «sobre rgb(3,7,18)» en modo claro. La
   prueba que no se puede engañar es `document.elementFromPoint`: que el propio
   elemento sea el que esta ARRIBA en su punto central.

Con el medidor ya fiable y barriendo la pagina por tramos de scroll:
**9 fallos reales sobre 237 combinaciones, antes y despues, identicos.** El
barrido de color **no cambia esa cifra**, y la explicacion es que los
`text-pink-500` que quedaban viven en paneles y modales que esta sesion no
puede renderizar (necesitan Supabase), no en lo que se ve de las ocho rutas
publicas. Lo que si esta probado es el nivel del CSS: **ni una ocurrencia** del
rosa de Tailwind en la hoja construida.

Los 9 que quedan **son anteriores a este trabajo y no los causa el color**: son
texto blanco sobre `bg-white/20` encima del degradado (`/cerca`), gris sobre
gris en estados vacios, y un `rgb(255,255,255)` sobre `rgb(250,250,249)` en
`/eventos` que es texto blanco sobre fondo casi blanco. **Quedan apuntados, sin
arreglar**: no estaban en el encargo y tocarlos sin medir cada pagina con datos
reales seria repetir el error de suponer.

### Lo que sigue faltando
**Fotos de verdad.** 54 de 56 locales no tienen ninguna; las unicas propias son
las de Bar El Patio, servidas desde `public/locales/`. El marcador de posicion
hace el hueco **visible y honesto**, no lo tapa. La via buena esta probada:
fichero en `public/`, que Vite copia a `dist/` y sirve Vercel.

## Contraste: los 9 fallos «anteriores» eran 14, y mi medidor mentia (31/12/2026)
Se iba a arreglar «los 9 fallos de contraste que quedaban». Lo primero fue
volver a medirlos, y **el numero estaba mal porque la herramienta estaba mal**.
Tres sesgos mas, encima de los tres ya corregidos, los tres descubiertos porque
daban resultados **imposibles**, no por releer el codigo:

- **El contador de `data-c` se reiniciaba en cada parada de scroll.** Dos
  elementos distintos acababan con el mismo atributo y `p.$()` devolvia el
  primero del documento. Sintoma: el hero OSCURO de `/eventos` salia medido
  sobre un fondo casi blanco (1,04:1) y el estado vacio CLARO sobre un fondo
  casi negro. Una captura de pantalla normal bastaba para ver que las dos cosas
  eran falsas.
- **`visibility:hidden` se lleva tambien el fondo propio del elemento.** Una
  pastilla blanca con texto gris oscuro se medi­a contra lo que hubiera DETRAS
  de la pastilla: 1,55:1 donde de verdad hay 17:1. Ahora se oculta solo el
  texto (`color: transparent` + `-webkit-text-fill-color`).
- **El alfa del texto se ignoraba.** `text-white/70` se lei­a como blanco puro,
  asi que el texto salia MEJOR de lo que es. Igual con `opacity-70`. Compuestos
  sobre el fondo real, «Ver mas →» pasa de un 4,14 falso a un **2,6 real**.

Con la herramienta honesta: **14 fallos reales sobre 237 combinaciones**, y
**0 descartes** (antes se perdian candidatos porque React repinta entre
paradas y se lleva el atributo; ahora cada candidato se mide en su propia
parada, nada mas marcarlo). Despues de arreglarlos: **0 sobre 234**.

**Leccion, otra vez la misma**: un medidor que deduce en vez de mirar da
numeros plausibles y equivocados. Ante una cifra rara, fotografiar el pixel —
y ante una cifra que no se puede explicar, comprobar primero la herramienta.

### El fondo de referencia de la marca NO era #f9fafb
Este documento decia que #f9fafb es «la superficie clara mas oscura del sistema
y por tanto el caso peor». **Medido en el navegador, es falso**: la portada en
claro no es gris neutro sino un **lavado ROSA** — `rgb(251,243,249)` en las
secciones y hasta `rgb(245,221,241)` en las tarjetas. Sobre ese lavado:

| color | sobre #f9fafb | sobre el lavado rosa |
|---|---|---|
| `--brand` #D91177 como texto | 4,68:1 ✅ | **4,49:1** ❌ |
| `--ink-tertiary` #71717A | 4,5:1 ✅ | **3,8:1** ❌ |

- **`--accent` en claro pasa a #D01173**, 1,8 puntos de luz por debajo de
  `--brand`, **mismo tono (329,2° frente a 329,6°) y misma saturacion**: a
  simple vista no se distingue, igual que el cambio de #E5127D a #D91177. Da
  4,81:1 sobre el lavado. `--brand` **no se toca**: para rellenos con blanco
  encima sigue siendo correcto, y ya se cambio una vez.
- **`--accent` es el rosa de TEXTO y `text-brand` no deberia usarse para
  texto.** El rotulo «Ver Todas» lo hacia. Quedan **499 `text-brand` en 90
  ficheros**, muchos iconos y rellenos: el barrido completo no se hizo, es otra
  decision.
- **`applyBrandColors` NO escribe `--accent`** (solo `--brand`,
  `--brand-secondary`, `--brand-dark`), asi que editar el rosa en SuperAdmin
  **no mueve el rosa de texto**. Ya era asi antes; ahora se nota mas porque los
  dos valores son distintos a proposito.

### Los seis arreglos, y por que cada uno es ese
- **`/cerca`, los cuatro fallos de un golpe: un velo `bg-black/20`** sobre el
  hero, **por encima de la foto de Unsplash**. Asi el contraste no depende de
  que foto cargue ni de si carga — en esta sesion no carga, en produccion si.
  Medido: con 15% el chip se queda en 4,45; con 20% sube a 4,71. Y quitadas las
  tres rebajas de opacidad (`text-white/80`, dos `opacity-70/80`), que no
  pintaban nada util.
- **Las tarjetas de TV y radio del Home**: su degradado es oscuro a la
  izquierda (donde cae «Canal BailaNow», que pasa) y **rosa vivo a la derecha**,
  justo donde cae «Ver mas →». Ahi **ni el blanco puro llega** (4,12:1), asi
  que no bastaba con subir el alfa: lleva una **pastilla `bg-black/30`** y son
  7,3:1. No es decoracion; es lo unico que sube el contraste sin tocar el
  degradado.
- **Newsletter y patrocinadores**: `ink-tertiary` → `ink-secondary` y
  `gray-500` → `gray-600 dark:text-gray-400`. El `dark:` se deja **explicito**
  porque `gray-600` sobre fondo oscuro seria peor: arreglar el claro no puede
  romper el oscuro.
- **El pie**: `ink-tertiary` en oscuro esta documentado como AA 3:1 «solo texto
  grande o terciario», y ahi caen los **enlaces legales**, que es justo lo que
  no puede costar leer. A `ink-secondary`.
- De paso, **el pie decia «© 2025»** fijo, en todas las paginas. Ahora se
  calcula.

Comprobacion visual con las animaciones congeladas: **suelo de ruido 0,000%** en
las 18 capturas (el control es el mismo build fotografiado dos veces). Cambio
real: `/cerca` 27% y 20% —el velo, que se ve y es el unico cambio visible de
verdad—, el resto de paginas en claro 0,34% con **delta de canal 9**, que es
exactamente #D91177 → #D01173. En oscuro, **0,000% en todas menos `/cerca`**.

## El peso del JavaScript: lo que se bajaba de verdad, no lo que avisa Vite (31/12/2026)
Vite avisa de tres trozos de mas de 500 kB y el mayor son **736 kB de
three.js**. Ese aviso es el que llama la atencion y **no era el problema**:
medido con el navegador, three.js **no se baja en ninguna ruta normal** — ya
estaba diferido para el avatar VRM. Lo que si se bajaba siempre era otra cosa.

**El tamano de un trozo no es lo que cuesta; lo que cuesta es lo que el
navegador pide.** Se midio interceptando las respuestas, no leyendo el informe
del build.

| ruta | antes | ahora |
|---|---|---|
| **`/`** | 843 kB | **691 kB** (−152, −18%) |
| `/venues` | 717 kB | 717 kB |
| `/cerca` | 577 kB | 577 kB |
| `/muro` | 577 kB | 577 kB |

- **Leaflet (152 kB) se bajaba SIEMPRE en la portada**, que es por donde entra
  casi todo el mundo, para un mapa que ahi es **decoracion de fondo** detras de
  un degradado y de un bloque de texto.
- **Se podia diferir sin que se note porque el respaldo ya existia y es el
  mismo**: cuando no hay pines, la portada ya pintaba ese degradado. Asi que
  mientras baja el trozo se enseña exactamente lo que ya se enseñaba, no un
  hueco ni un esqueleto nuevo.
- **La trampa es el fichero del respaldo.** El degradado se puso primero como
  export de `HomeDiscoverMap.tsx`, y eso **devuelve Leaflet al paquete
  principal**: importar cualquier cosa de ese modulo arrastra el modulo entero.
  Vive en `MapaFondoFallback.tsx`, solo. Lo mismo con los iconos de pin, que
  llaman a `L.divIcon`: todo lo que toca Leaflet esta DENTRO del modulo
  diferido. Si alguien devuelve uno de esos imports a `HomePage.tsx`, **no
  falla nada a la vista** y los 152 kB vuelven en silencio.
- **Probado que el mapa sigue funcionando**, que es lo que un cambio asi puede
  romper sin avisar: con Supabase bloqueado en esta sesion no hay pines, asi
  que se forzaron dos en un build de usar y tirar. Resultado: contenedor
  Leaflet presente, **2 pines**, 4 mosaicos pedidos, atribucion intacta y
  **cero errores de pagina**. El parche se quito despues (`grep` a 0).
- Comparacion visual contra el build anterior: **maximo 0,004%**, o sea nada.

**Lo que NO se toca y por que**: los 552 kB que quedan en todas las rutas son
**react-dom + el cliente de Supabase**. Supabase hace falta en cada pagina
(sesion y permisos), asi que partirlo no baja ni un byte de la primera carga,
solo cambia como se cachea. Las **rutas ya estan divididas** (60 `lazy` en
`App.tsx`), asi que eso tampoco estaba pendiente.

## La zona de abajo tenia seis alturas distintas y nadie se hablaba (31/12/2026)
Lo vio la propietaria en el movil: *«hay botones que tapan a otros, se pone un
poco incomodo para navegar»*. La causa no era un boton mal puesto: **cada cosa
que flota abajo se inventaba su hueco** — `bottom-16`, `bottom-24`,
`bottom-32`, `bottom-36`, `bottom-[68px]`, `bottom-[calc(4.5rem+safe)]`,
`bottom-[calc(9rem+safe)]` — asi que ninguna sabia de la existencia de las
demas. Cualquier arreglo pieza a pieza vuelve a romperse al añadir la
siguiente.

Ahora hay **una sola escalera**, en `:root` de `src/index.css`:

| variable | que es |
|---|---|
| `--bn-nav-h` | alto del BottomNav (`3.5rem` + area segura; **0 en escritorio**) |
| `--bn-bar-h` | alto de la barra fija que haya encima del nav, **medida sola** |
| `--bn-flot` | donde empieza la fila de botones flotantes (derivada de las dos) |

Regla al añadir algo abajo: **barra ancha** -> `bottom: var(--bn-nav-h)` y
envolverla en `BarraInferiorFija` · **boton suelto** -> `var(--bn-flot)` ·
**segunda fila** -> `calc(var(--bn-flot) + 3.5rem)`, o `+ 4.75rem` si debajo
esta el FAB de 64 px del Home.

- **`--bn-bar-h` se MIDE, no se escribe.** `useBarraInferior` observa la barra
  con `ResizeObserver` y publica el **maximo**, no la suma: dos barras a la vez
  se tapan entre ellas, no se apilan. Al desmontarse vuelve a 0 sola.
- **`BarraInferiorFija` existe para que el hook no sea condicional.**
  `HomePage` tiene 3.000 lineas y la barra de radio esta dentro de un `&&`;
  meter el hook ahi habria repetido exactamente la caida del `DonationButton`
  («Rendered more hooks than during the previous render»). Pasado
  `npm run lint:hooks`.
- **El area segura se contaba DOS veces** en el boton de buscar del BottomNav:
  una en `bottom:` y otra en un `marginBottom: env(safe-area-inset-bottom)`.
  En un movil con barra de gestos eso son ~34 px de mas.
- **Los avisos (`ToastContainer`) estaban DETRAS del nav** en movil
  (`bottom-6`), o sea que las confirmaciones no se veian.
- **En escritorio no cambia nada**: `--bn-nav-h: 0px` reproduce exactamente el
  `lg:bottom-4` de antes. Y en movil sin barra, `3.5rem + safe + 1rem` da el
  mismo numero que el viejo `4.5rem + safe`.

**Medido, no estimado**, con Playwright sobre `dist/` servido en local, a 360,
390 y 412 px de ancho, en 7 rutas y con y sin barra inferior: **0 solapes, 0
elementos tapados, 0 pestañas del nav inalcanzables, 0 errores de JS**.

### El antes solo se pudo medir forzando la barra de `/cerca`
Es el detalle de metodo que importa. Mi primera comparacion dio **0 solapes
tambien en el build viejo**, y la conclusion correcta no era «entonces no habia
problema» sino **«la prueba no reproduce la condicion»**: la barra «Ver mapa»
de `/cerca` solo aparece con ubicacion, y sin ella no hay nada que solapar.
Concediendo el permiso en el navegador (`permissions: ['geolocation']`) la
barra sale y el antes/despues queda en numeros:

| sobre la barra «Ver mapa» | antes | ahora |
|---|---|---|
| boton de tema | 1.936 px² | **0** |
| boton de donar | 1.600 px² | **0** |
| boton de buscar | 2.304 px² | **0** |

Dos avisos para quien mida aqui:
- **El aviso de cookies tapa el nav entero en cada carga nueva** y ahogaba la
  señal (133 solapes de ruido). Hay que sembrar `bailanow-cookie-consent` en
  `localStorage` antes de cargar.
- **Solo cuenta el cromo FIJO.** El contenido que pasa por debajo del nav al
  hacer scroll no es un solape, es como funciona una barra fija; contarlo daba
  decenas de falsos positivos. Y dos pestañas contiguas del nav comparten
  borde: a 412 px el redondeo de subpixeles da 1 px de «solape» que no tapa
  nada.
- **El mini-reproductor de radio del Home es codigo muerto**: `setPlaying` solo
  se llama con `null`, asi que `playing !== null` nunca se cumple y esa barra
  **no puede aparecer**. Lo que se ve en la portada encima del FAB es la tira
  `TvRadioStrip`, que es contenido normal.

### `/mapa`: Leaflet reparte z-index 200-700 y competian con la app
`.leaflet-container` no crea contexto de apilamiento, asi que esos numeros van
**directos** contra los de la app, y el nav es z-40. Puesto
`.leaflet-container { z-index: 0 }`, que los encierra sin tocar una linea de
Leaflet.

- **Lo unico demostrado aqui es la atribucion**: antes acababa en el pixel 844
  (debajo del nav, invisible) y ahora en el 788, justo encima. **No es
  cosmetico: la licencia de CARTO y OpenStreetMap obliga a mostrarla.** Se sube
  con `.mapa-pantalla-completa .leaflet-bottom { bottom: var(--bn-nav-h) }`,
  acotado al mapa a pantalla completa porque en el mapa de fondo del Home el
  contenedor es pequeño y la sacaria fuera.
- **Que el mapa tapara el nav NO se pudo reproducir en esta sesion**: sin
  mosaicos (la red los bloquea) las capas de Leaflet miden 0 px de alto y no
  tapan nada, ni siquiera sirviendo mosaicos falsos. Lo que lo apoya es la
  captura de la propietaria: en ella la atribucion se ve pegada al borde
  inferior, justo donde deberia estar el nav. **Pendiente de que lo confirme en
  su movil.**
- Los controles propios del mapa (ubicarme, contador de resultados) iban a
  `bottom-32` fijo y **quedaban debajo de la ficha** al seleccionar un local.
  Ahora cuelgan de `--bn-flot` y suben cuando hay ficha.

### Kilometros en el mapa
`formatearDistancia(km)` vive en `src/lib/geo.ts` y lo usan el globo del pin, la
ficha del local seleccionado y las dos distancias de `/cerca`, que antes
pintaban `0.9 km` a mano y ahora dicen **900 m**.

- **Es LINEA RECTA, no ruta**, y por eso el texto dice «a 29 km de ti» sin
  prometer tiempo. **Un tiempo estimado de viaje no se inventa**: exige un
  servicio de rutas de pago (Google Directions, Mapbox, ORS) y un numero
  inventado es peor que no dar ninguno.
- **La posicion se coge en silencio SOLO si el permiso ya estaba concedido**
  (`navigator.permissions.query`). Si esta en «preguntar» no se pide: un
  dialogo del sistema nada mas abrir el mapa, sin que nadie lo haya pedido, es
  lo que hace que la gente diga que no para siempre. El boton de ubicarme sigue
  siendo el camino explicito.
- Probado con un **build de usar y tirar** con dos locales y una posicion
  sembrados (la red no alcanza Supabase), y revertido despues: globo
  «🧭 a 29 km de ti» y ficha «📍 Madrid · a 29 km» para Colmenar Viejo ->
  Azucar, que es la distancia real.
- **Trampa al sembrar**: el primer intento puso los datos DESPUES de las
  llamadas a Supabase y no aparecio ni un pin, porque aqui esas llamadas se
  quedan colgadas y `setItems` no llega a ejecutarse. Hay que sembrar al
  principio de `load()`.

Ficheros: `src/index.css`, `src/hooks/useBarraInferior.ts`,
`src/components/BarraInferiorFija.tsx`, `src/lib/geo.ts`, `src/App.tsx`,
`MapPage`, `NearMePage`, `HomePage`, `RadioPage`, `PromocionatePage`,
`FeedPage`, `PublicProfilePage`, `BottomNav`, `DarkModeToggle`,
`DonationButton`, `HomeFabStack`, `LiveFab`, `ui/index.tsx`, y los tres paneles
de administracion.

## Play Store: el grupo de Google hay que AÑADIRLO a la lista de testers (31/12/2026)
Dos personas de 24 habian aceptado y **0 instalaciones** en todo el mundo. El
enlace de prueba cerrada solo funciona para cuentas que esten en la lista, asi
que se creo el grupo publico `bailanow-testers@googlegroups.com`
(`groups.google.com/g/bailanow-testers`) para que cualquiera se apunte solo,
sin tener que recoger correos uno a uno.

**El grupo no servia de nada porque nunca se añadio a la lista del canal
Alpha.** La pista estaba en el propio panel: la lista decia **24 usuarios**, los
mismos correos sueltos de siempre. Si el grupo estuviera dentro, diria 25.
Añadido, Play lo acepto y ahora dice 25.

- **El contador de la lista es la comprobacion**: un numero que no sube
  significa que no se guardo, por mucho que el formulario parezca aceptarlo.
- Los 14 dias cuentan desde que cada persona **se apunta** («ha participado»),
  no desde que instala — corregido respecto a lo que se dijo antes, leido de la
  pagina viva de Google. Instalar sigue importando porque hay que **resumir los
  comentarios** de los testers para que concedan produccion.

## Avisos al movil: la mitad dificil YA ESTABA hecha (31/12/2026)
Lo pidio la propietaria: *«que si deciden alguna venta, alguna contratacion,
algun mensaje, al usuario le salte al movil y se escuche»*. Al mirarlo, **casi
todo existia y nadie lo habia conectado al final del camino**:

| pieza | estado |
|---|---|
| tabla `notifications` (user_id, type, title, body, link, read) | ya estaba |
| triggers que la rellenan (venta, reserva, consulta, retirada, mensaje) | ya estaban (`push_notification_sistema`) |
| tiempo real por `postgres_changes` | ya estaba |
| campana con contador y aviso visual (`NotificationsBell`) | ya estaba |
| **que suene y vibre al llegar** | **anadido** |
| **que avise con la app CERRADA** | **falta Firebase** |

- **Con la app abierta ya funciona del todo** y no hizo falta ni un permiso:
  `avisar()` vibra y suena cuando entra la fila. Suena **solo al anadirla de
  verdad**, no en un reenvio del tiempo real.
- **`@capacitor/haptics` llevaba instalado sin usarse**, como `useCapacitor` y
  el avatar VRM. Su permiso `VIBRATE` **ya viaja dentro del APK**, asi que la
  vibracion no cambia nada en Play ni en Seguridad de Datos.
- **El sonido se sintetiza con Web Audio**, no es un MP3: son dos notas, pesaria
  mas la peticion que el sonido, y un fichero mas es otra cosa que se puede
  quedar sin desplegar. Los navegadores **bloquean el audio hasta que hay una
  interaccion**, asi que falla en silencio a proposito.

### Lo que falta es de la cuenta de Firebase, no del codigo
Para que el movil suene con la app cerrada hace falta **FCM**, y eso son cuatro
cosas que salen de una cuenta de Google, no del repositorio:

1. Un proyecto de **Firebase** y un `google-services.json` para
   `com.bailanow.app`. **Es un fichero de configuracion, no un secreto**, pero
   aun asi no se commitea en un repo publico: va como secreto del workflow,
   igual que el keystore.
2. `@capacitor/push-notifications` instalado y sincronizado.
3. El permiso **`POST_NOTIFICATIONS`** en el manifiesto (**obligatorio desde
   Android 13**) y pedido en tiempo de ejecucion. **Es un permiso nuevo: no se
   anade sin decirlo**, y obliga a repasar la ficha de Play.
4. Una Edge Function que, al insertarse una fila en `notifications`, llame a
   FCM con la clave de servicio. El disparador puede ser un trigger con
   `pg_net`, que ya esta en el proyecto.

**Y una tabla `push_tokens`** (user_id, token, plataforma, created_at), porque
un token de FCM es **por dispositivo**, no por persona: quien entra desde el
movil y la tablet tiene dos. Con RLS y sin GRANT para nadie salvo lo justo, que
un token ajeno permite escribirle a esa persona.

**Decision de producto pendiente**: si el aviso se manda siempre o solo cuando
la persona lo activa. Lo segundo es lo correcto —y lo que pidio la
propietaria, *«que el usuario tenga la opcion»*— y necesita una columna de
preferencias por tipo (ventas, mensajes, reservas), no un interruptor unico:
quien vende no quiere enterarse de cada like.

## El tacto de la app, y por que no hay una regla global de `:active`
La propietaria pidio *«una animacion al pulsar, como si fuera un videojuego»*.
Lo evidente seria una regla global `button:active { transform: scale(.97) }`.
**Eso romperia media app**, y conviene dejarlo escrito porque es el camino al
que se vuelve siempre:

- Decenas de botones de la app llevan ya transformaciones de Tailwind
  (`-translate-y-1/2` para centrarse en vertical, por ejemplo). Tailwind las
  compone con variables CSS; un `transform: scale()` escrito a mano **las pisa
  enteras**, asi que el boton **saltaria de sitio** en lugar de botar.
- Por eso el bote va en una clase propia (`.bn-pop`) sobre un nodo que no
  tiene ninguna otra transformacion, y los demas toques usan el
  `active:scale-95` de Tailwind, que ya estaba en 63 sitios.
- La animacion se vuelve a disparar porque la `key` del nodo cambia al
  activarse y React lo remonta. Sin eso solo se veria la primera vez.
- Todo se calla con `prefers-reduced-motion: reduce`, la vibracion incluida:
  quien no quiere movimiento tampoco quiere sacudidas.

### 3D de verdad en la interfaz: lo que cuesta
`three.js` ya esta en el proyecto, pero **en diferido y solo para el avatar
VRM**: son **736 kB** que hoy no se baja nadie en una ruta normal. Meter 3D en
la portada los pondria en la primera carga y **deshace de un golpe** los 152 kB
que se acaban de quitar diferiendo Leaflet, que es por donde entra casi todo el
mundo. Lo que si sale gratis son las transformaciones 3D de CSS (inclinacion,
parallax, profundidad al pulsar): **0 kB** y las acelera la GPU. Decidir cual
antes de empezar, porque no son lo mismo ni de lejos.

## Clases, reservas y avisos: cuatro fallos, y el peor era la campana (1/1/2027)
La propietaria preguntó si clases online, reservas, notificaciones y baile con
IA «ya están correctas». No lo estaban, y el recuento honesto era que **yo no
las había revisado nunca**: lo tocado esos días era diseño, mapa y la subida a
Play.

### La bandeja de avisos era falsificable
`notifications` tenía **dos** políticas de INSERT. La buena (`notif_insert`:
`is_admin() or auth.uid() = user_id`) no servía de nada porque la otra decía
`auth.uid() is not null`, y **las permisivas se suman**. Es exactamente el
fallo de `site_config`, donde tocar una sola política no arreglaba nada.

- **Probado, no deducido**: con `set local role authenticated` y el JWT de un
  usuario normal se insertó *«Has vendido un curso — cobra aquí»* con enlace
  ajeno **en la bandeja de otra persona**. 1 fila.
- Es phishing dentro de la propia app, con la marca y el formato de un aviso
  legítimo. Y desde el 31/12 además **suena y vibra**, así que el cambio de
  ese día le subió el daño a este agujero sin saberlo.
- Revocados también los GRANT de sobra: `anon` tenía `arwdDxt` sobre la tabla
  y `authenticated` podía DELETE y TRUNCATE. El GRANT es la bomba y el RLS
  solo la tapa.
- **INSERT se conserva para `authenticated`** a propósito: lo usa
  `AdminPage.tsx:2368`, y quien manda es `notif_insert`.
- Quedan políticas **duplicadas** (`notif_read` y `Users read own
  notifications` son idénticas; igual en UPDATE). No estorban, pero son
  justo lo que hace fácil no ver una de más. Si se tocan, con cuidado.

### Reservas de local: cualquiera, sin cuenta, a nombre de quien fuera
`res_insert` solo comprobaba `status = 'pending'`. Probado como `anon`, sin
ninguna sesión: se creó una reserva de **99 personas** y otra **a nombre del
superadmin**.

- **No se exige sesión, y es deliberado**: `VenueReservationModal` manda
  `customer_id: user?.id ?? null`, o sea que la **reserva de invitado** (con
  email o WhatsApp de contacto) es una función del producto, no un descuido.
  Lo que se cierra es atribuírsela a otro, que es el fallo de
  `page_views.user_id`.
- `anon` se queda **solo con INSERT**; lo demás, revocado.
- **Sigue abierto y NO se tocó**: `total_amount`, `unit_price` y sobre todo
  `payment_status` los pone el cliente, así que se puede insertar una reserva
  marcada `paid` sin pagar. Es «el precio nunca viaja del cliente», y
  arreglarlo exige que lo marque el webhook, como en `subscriptions`. Cerrarlo
  desde el RLS rompería el cobro que hoy funciona.

### El contador de plazas no subía nunca
`ClassBookingModal` hacía `supabase.from('availability_slots').update(...)`
**sin `await`**. En supabase-js la petición se envía dentro de `then()`
(comprobado en `PostgrestBuilder.ts`), así que **ni siquiera se mandaba**. Y
aunque se mandara, la única política de UPDATE es `auth.uid() = vendor_id`: el
alumno no es el profesor.

Resultado: una clase de 6 plazas admitía infinitas reservas.

- Ahora lo lleva la BD: `trg_slot_aforo` (BEFORE, corta al llegar al aforo con
  errcode **53400**) y `trg_slot_contador` (AFTER, suma al reservar y resta al
  cancelar, sin bajar de cero). Misma lección que el resumen de reportes: lo
  que depende de que lo mande el cliente es lo que se puede no mandar.
- Probado con un hueco de aforo 5: contador **0 → 1**, corta en **5** tras 4
  reservas más, y al cancelar baja a **4**.

### Y el modal daba por buena la reserva por CUATRO caminos distintos
Este es el fallo de fondo, y es peor que los otros tres juntos: no había un
camino que mintiera, había cuatro. Con tiempo de espera agotado → *«✅ Reserva
guardada (demo)»*. Sin sesión → *«✅ Reserva demo confirmada (sin login)»*.
Con error de RLS → *«⚠ … guardado local»*. En el `catch` → *«✅ Reserva
guardada localmente»*. **Los cuatro ponían la pantalla en «listo».**

El alumno salía convencido de tener la clase y no había ni una fila. Los
cuatro dicen ya lo que pasa, y «no quedan plazas» devuelve al paso de elegir
horario, que es lo que esa respuesta pide.

### Los avisos que la propietaria pedía no existían
Solo había **tres** triggers de notificación, los tres de partner
(`partner_inquiries`, `partner_withdrawals` y `escrows`, que está vacía). O
sea que **reserva de clase, reserva de local y mensaje nuevo no avisaban de
nada** — justo las tres cosas que pidió.

Añadidos `trg_notify_class_booking`, `trg_notify_venue_reservation` y
`trg_notify_new_message`.

- **Los tres llevan `exception when others then null`**: un aviso que falla no
  puede deshacer la reserva ni tragarse el mensaje. Es el criterio de la
  facturación — el cobro nunca falla por falta de factura.
- **El de mensajes agrupa**: no avisa si ya hay un aviso de mensaje sin leer de
  las últimas 6 horas. Sin eso, una conversación viva deja 40 avisos y la
  campana se vuelve inservible, que es la lección del resumen diario.
- Probado: 1 mensaje → 1 aviso · 3 mensajes → **sigue 1** · reserva de clase →
  aviso al profesor · reserva de local → aviso al dueño de la ficha.

### Lo que salió de rebote: NO HAY NI UN HORARIO RESERVABLE
Los **336** huecos de `availability_slots` son de **mayo y junio de 2026**.
Ninguno es futuro. Así que hoy el flujo de clases online no se puede usar: no
hay nada que reservar, y los arreglos de arriba no se notarán hasta que un
profesor publique horarios.

`class_bookings` tiene **1 fila** en todo el histórico, `courses` **3** y
`venue_products` **0**, así que el selector de productos de la reserva de local
sale vacío.

### Baile con IA: el motor está, falta el modelo
MediaPipe PoseLandmarker + Kalidokit + VRM, todo en el navegador, y
`danceflow-chat` desplegada (v6). Lo único que falta sigue siendo el **VRM con
licencia comercial**: hoy cae al modelo de muestra de pixiv enlazado en
caliente. Eso se compra, no se programa.

### Y una función desplegada que nadie mantiene
`tmp-resend-setup` (v2, 26/12/2026) sigue **ACTIVA**. La desplegué yo para
preguntarle a la API de Resend por el estado del dominio y se quedó. Es
exactamente el patrón de `smart-worker`: una función viva que nadie mira acaba
siendo el agujero. **Retirarla o apagarla con 410.**

SQL: `supabase/clases-reservas-y-avisos.sql` ·
Front: `src/components/ClassBookingModal.tsx`

## Las filas de filtros escondían media navegación (1/1/2027)
Lo vio la propietaria en el móvil: la fila de `/cerca` se corta por el borde
derecho. No era cosmético. Son **7 filtros en 896 px dentro de una caja de
358 px**, así que en un móvil se ven tres y **nada dice que haya más**: quien
no prueba a deslizar con el dedo no llega nunca a **Eventos, Artistas,
Bailarines ni DJs**. El mismo corte estaba en `/mapa` (906 px en 366 px).

`src/components/ui/FilaChips.tsx` lo resuelve en un solo sitio, y son **dos
piezas, las dos necesarias**:

- **La flecha** es lo que se puede pulsar. Avanza el **80%** del ancho visible,
  no el 100%, para que quede un chip de referencia a la vista y no parezca que
  la lista ha cambiado de sitio. Desaparece sola al llegar al final.
- **El desvanecido va con `mask-image`, NO con un degradado pintado encima.**
  Es la decisión que no se deduce leyendo: esta misma fila se usa **sobre el
  mapa**, y un degradado al color del fondo dejaría una mancha gris sobre las
  calles. Una máscara vuelve transparente el propio contenido y no necesita
  saber qué hay detrás.

- **Los bordes se calculan con 2 px de margen** porque el redondeo de
  subpíxeles deja un resto que no es desplazamiento de verdad. Sin ese margen
  la flecha se queda puesta para siempre al final de la fila. Es la misma
  trampa que ya dio «1 px de solape» entre pestañas del nav a 412 px.
- **Se observa el CONTENIDO, no solo el contenedor.** Los rótulos llevan el
  número dentro (`Locales (19)`) y cambian de ancho **cuando llegan los
  datos**; un `ResizeObserver` sobre la caja exterior no se entera, porque esa
  no se mueve.
- **El hueco de la derecha (`pe-12`) se mantiene mientras la fila desborde, no
  mientras la flecha se vea.** Si dependiera de la flecha, al llegar al final
  el hueco desaparecería y la fila entera daría un salto.
- Botón de **44 px** de área con un círculo de 32 px dentro: cumple el tamaño
  táctil sin tapar un chip entero.

Medido en un navegador a 390×844, no estimado: `/cerca` **0→286→538 (máx
538)**, último chip dentro al final, flecha fuera al final, **0 errores JS**;
`/mapa` igual con 540. Ninguna de las dos mete scroll horizontal en la página.

**NO se tocaron** las filas de la ficha de un local (`VenuesPage` 587 y 647,
`EventsPage` 512 y 552): son una barra de acciones y unas pestañas
**subrayadas**, otro patrón — un círculo flotante encima quedaría fuera de
sitio y la máscara se comería el subrayado. Quedan 57 `overflow-x-auto` más en
la app, casi todos carruseles de tarjetas, que no son esto.

### El popup del mapa abría DOS tarjetas del mismo sitio
Salió al mirar `/mapa`. Cada pin abría **a la vez** un `Popup` de Leaflet
arriba y la tarjeta de abajo. El popup es el que se veía roto: Leaflet lo
ancla **encima del pin**, así que un pin de la mitad superior lo empujaba
contra la cabecera y uno cerca de un lado lo sacaba de la pantalla. **Subirlo
de capa no valía**: `.leaflet-container` va a `z-index: 0` a propósito (si no,
los 200-700 que reparte Leaflet compiten con el nav y con la ficha), de modo
que el popup no puede pasar por encima de la cabecera, que es z-1000.

Quitado el popup. **No se pierde nada**: la tarjeta de abajo lleva lo mismo y
además la nota, el distintivo de tipo y la foto de respaldo. Probado con dos
locales sembrados: **2 pines · clic → `popupLeaflet: false` · ficha abierta
con el nombre correcto, entera dentro de la pantalla · botón «Ver» · 0 errores**.

### «AFTER PARTY» no es nuestro, y por poco lo arreglo
La propietaria mandó una captura de `/mapa` con un recuadro de vídeo «AFTER
PARTY» cortado por el borde derecho, y lo natural era darlo por un fallo del
mapa. **Lo era hasta que mandó otra captura**: el mismo recuadro, movido a
otra esquina, **encima de `play.google.com`**. Es una ventana de vídeo
flotante (picture-in-picture) del navegador, de otra aplicación.

Comprobado antes de afirmarlo, no por la pinta: `grep` de «after party» en
`src/`, `public/` y `scripts/` → **0**; en la base de datos, **ningún evento**
con ese nombre, **un solo** `venues.video_url` (Bar El Patio) y el único
`video_ads` está **inactivo** y es un vídeo de muestra de Google.

**Lección**: una captura enseña la pantalla entera, no solo nuestra app. Antes
de arreglar lo que sale en una, comprobar que sale de nuestro código.

Front: `src/components/ui/FilaChips.tsx`, `src/pages/NearMePage.tsx`,
`src/pages/MapPage.tsx`

## El banner de cookies era DECORATIVO: rechazar no servía de nada (1/1/2027)
Primer punto de la lista de cumplimiento legal que pidió la propietaria. Es el
que tiene riesgo de sanción real en España, y el diagnóstico salió de leer tres
ficheros, no de suponerlo:

- **`initAnalytics()` se ejecutaba al cargar el módulo** en `main.tsx`, o sea
  **antes de que el banner se enseñara** — que además espera 1 segundo. Con
  `VITE_GA_ID` puesto, Google Analytics ya había dejado sus cookies cuando el
  usuario veía la pregunta.
- **`RouteAnalytics` registraba cada visita sin mirar el consentimiento**, y
  guardaba un identificador propio (`bn_sid`) en `localStorage`.
- **El evento `bn:cookie-consent` solo lo escuchaba el botón de donar.** La
  analítica no se enteraba de nada.
- **La casilla «analytics» venía PREMARCADA**, que por sí solo ya no es
  consentimiento: el RGPD pide una acción afirmativa clara.

**Medido en un navegador de verdad, antes y después** — no razonado:

| | ANTES | AHORA |
|---|---|---|
| sin contestar nada | 2 peticiones · `bn_sid` SÍ | **0 · no** |
| pulsando **Rechazar** | 2 peticiones · `bn_sid` SÍ | **0 · no** |
| pulsando Aceptar | 2 peticiones · `bn_sid` SÍ | 1 · sí |

O sea que medía **exactamente igual contestaras lo que contestaras**. Tener el
banner y no respetarlo es peor que no tenerlo, porque demuestra que se sabía
que hacía falta permiso (art. 22.2 de la LSSI).

- **La analítica PROPIA también se cierra, y es lo que menos se espera.** Que
  los datos se queden en nuestro Supabase no la hace «estrictamente necesaria»:
  lo que la norma mira es si se guarda algo en el dispositivo, y ahí se guarda
  `bn_sid`. **El panel de superadmin verá menos visitas, y es correcto.**
- **Retirar el permiso borra el rastro** (`limpiarRastrosAnalitica`): sin eso,
  revocar no quitaría el identificador que ya tiene y seguiría siendo el mismo
  dispositivo reconocible.
- **No hace falta recargar**: el banner avisa por el evento y la medición
  arranca o se apaga al momento.
- Una sola fuente, `src/lib/consent.ts`. El banner tenía su propia copia de la
  clave de `localStorage` y de la forma del objeto.

## Las páginas legales declaraban una sociedad que nadie ha comprobado
Segundo hallazgo de la misma auditoría, y el más serio. `LegalPage.tsx`
afirmaba en una página pública:

| lo que decía | qué es |
|---|---|
| «BailaNow **SL**» | una forma jurídica concreta |
| «**Inscrita en el Registro Mercantil** correspondiente» | una inscripción |
| «Domicilio: Madrid, España» | eso es una ciudad, no un domicilio |
| **ningún NIF** | y el art. 10 de la LSSI lo exige |

Es **exactamente el criterio que el proyecto ya tenía escrito** para las
facturas —*«una factura con un NIF inventado no es una factura incompleta, es
un documento falso»*— aplicado al revés: ahí `emitir_factura()` se niega a
emitir sin datos, y aquí la web los inventaba.

- Ahora salen de **`site_config.datos_fiscales`**, la MISMA fila que usa la
  facturación, por la vista pública **`identidad_legal`**. Una sola fuente: dos
  copias se separan en la primera edición, y separarse aquí significa que la
  factura diga una cosa y la web otra.
- **`site_config` sigue sin ser legible entera.** La vista va con
  `security_invoker = false` y expone SOLO los campos que la ley manda
  publicar, que es el patrón de `tv_lessons_publicas`. Comprobado con
  `set local role anon`: la vista **1 fila**, `site_config.datos_fiscales`
  **0 filas**.
- **Mientras estén vacíos no se inventa nada y se dice en la propia página**,
  no en un panel que nadie abre. Probado en navegador los dos estados:
  vacía → sale el aviso de datos pendientes · rellena → sale el bloque con NIF
  y domicilio.
- **`LAST_UPDATE` decía «Mayo 2026»** con cinco secciones añadidas el 1/1/2027.
  Una fecha que miente **deja sin valor el preaviso de 15 días** que se acababa
  de montar: no se puede probar cuándo entró un cambio.

### `lang` decía el idioma del navegador sobre contenido en español
`i18n.tsx` ponía `document.documentElement.lang` con el idioma detectado. Suena
correcto y no lo es: **la traducción son 9 cadenas**, y `de`, `it`, `ja` y `ko`
tienen **cero** (caen al español). Así que a un alemán se le declaraba
`lang="de"` en una página entera en español.

- Es el fallo **3.1.1 de WCAG, nivel A**: un lector de pantalla pronuncia el
  español con fonética alemana, que para una persona ciega es inservible. Y le
  dice a Google que la página es alemana.
- `lang` pasa a ser **el idioma del CONTENIDO** (`es`). El día que la
  traducción sea real, que vuelva a seguir al idioma elegido.
- **`dir="rtl"` sigue como estaba y es un problema aparte**: con el navegador
  en árabe voltea la maquetación de una página en español. Cambiarlo es tocar
  el diseño, así que es decisión del propietario.

### Lo que la auditoría comprobó y NO había que tocar
Medido con Playwright en 7 rutas, no estimado: **0 imágenes sin ALT, 0 botones
sin nombre accesible, 0 campos sin etiqueta, 0 enlaces sin texto** y un solo
`<h1>` por página. Cuatro `<img>` del código no llevan `alt` y los cuatro son
decorativos dentro de un contenedor ya etiquetado.

Al formulario de newsletter se le añadió el **enlace a la política de
privacidad** con responsable y finalidad: el art. 13 del RGPD obliga a informar
en el momento de recoger el dato, y la AEPD lo admite «por capas» —una frase
corta y el detalle a un clic—, pero sin el enlace la capa corta se queda sola.

## Auditoría del 2/1/2027: las 14 vistas admitían escritura, y estaba cerrado por carambola
Las vistas de `public` tenían `INSERT`, `UPDATE`, `DELETE` y `TRUNCATE`
concedidos a `anon` y `authenticated`. Es el reparto por defecto de Supabase,
no una decisión de nadie. Una vista **no tiene RLS propio**, así que lo que
decide es `security_invoker`:

- Las que van con `security_invoker=on` (`venues_alive`, `artists_alive`,
  `events_alive`, `profiles_alive`, `live_sessions_enriched`…) quedaban
  tapadas por el RLS de su tabla. Probado: `anon` recibe **42501**.
- **`profiles_self` y `profiles_admin` van con `security_invoker=false` a
  propósito** —si no, recursan sobre el RLS de `profiles`— y por tanto
  escriben **como su dueño, o sea SIN RLS**.

**Lo que salvaba la situación no era el permiso, y eso es lo grave:**

| prueba | resultado |
|---|---|
| `anon` INSERT en `profiles_self` con id inventado | **23503** — clave foránea |
| `anon` INSERT en `profiles_admin` con usuario real | **23505** — clave duplicada |
| usuario **con sesión**, UPDATE de `role`/`wallet_balance` por `profiles_self` | **la vista lo ACEPTA** |

El tercero es el que importa: la vista dejó pasar el `UPDATE` saltándose el
RLS, y lo que impidió la escalada fue **`protect_profile_columns`**, el
disparador BEFORE que revierte `role`, `verified` y `wallet_balance`. La
defensa en profundidad aguantó, pero la puerta estaba abierta y lo único que
había detrás era una carambola: una clave foránea, una clave duplicada y un
disparador.

Es la lección que este documento ya tiene escrita con
`venues_backup_20261208`: **el GRANT es la bomba, el RLS solo la tapa.**

- **Revocada la escritura sobre TODAS las vistas**, no solo las dos
  peligrosas: el bucle recorre `pg_class` por `relkind='v'`, así que una
  vista nueva no nace otra vez con esto.
- **Comprobado antes de tocar nada que la app no escribe por ninguna vista**
  (`grep` de `.insert(`/`.update(`/`.upsert(`/`.delete(` sobre las 14 en
  `src/` y en `supabase/functions/`): **cero**. Por eso se podía revocar sin
  romper nada.
- Comprobado después que **leer sigue funcionando**: `anon` ve 56 locales en
  `venues_alive`, 3 clases en `tv_lessons_publicas`, 1 fila en
  `identidad_legal`, **0** en `profiles_self` — y escribir da 42501.
- **Las 3 vistas `security definer` del linter siguen siendo falsos
  positivos** y no se tocan: su filtro interno es justo por lo que existen.

### `tmp-resend-setup` retirada (410)
Desplegada el 26/12/2026 como sonda para preguntarle a la API de Resend por
el estado real del dominio. Cumplió su cometido y **se quedó viva**. Es
exactamente el patrón de `smart-worker` y `create-checkout`: una función que
nadie mantiene acaba siendo el agujero. Apagada, no borrada: devuelve 410 y
registra quién llama.

### Lo que la auditoría comprobó y NO había que tocar
- **`anon` tiene INSERT/UPDATE/DELETE/TRUNCATE sobre ~140 tablas.** Asusta y
  es el reparto por defecto de Supabase, donde el RLS es la capa prevista.
  Lo explotable es el cruce «permiso **y** sin RLS», y de las tablas **no hay
  ninguna**: las 14 que salían eran las vistas de arriba.
- Ninguna función desplegada sin fuente en el repositorio. Las 29 cuadran —
  era un desajuste histórico y ya está cerrado.

## Las seis reglas del vídeo de diseño, y cuáles NO se cumplían (2/1/2027)
Leídas del vídeo fotograma a fotograma, no de memoria:

| | regla | estado |
|---|---|---|
| 1/6 | **Jerarquía visual** — primero el número que importa | contrato escrito (`.cifra-principal`), **sin aplicar** |
| 2/6 | **Cuadrícula de 8 puntos** — darle aire a todo | contrato escrito, **sin barrer** |
| 3/6 | **Escala tipográfica** — de doce tamaños a unos pocos | **26 → 20**, el resto pendiente |
| 4/6 | **Imagen completa** — escena a pantalla completa | pendiente, necesita fotos reales |
| 5/6 | **Vidrio en capas** | **hecho** (`.ref-card`, `backdrop-blur(14px)`) |
| 6/6 | **Luz ambiental** | **hecho** (viñeta radial, solo en oscuro) |

**El dato que importa y que nadie había medido**: la app usaba **26 tamaños
de letra distintos**. El vídeo llama «malo» a doce, así que íbamos por más
del doble. Se colapsaron los sueltos que caían sobre un paso existente
(`text-[12px]`→`xs` y `text-[14px]`→`sm` son **idénticos**, 0 cambio visual;
`13px`, `15px`, `12.5px` y `2rem` se mueven entre 0,5 y 2 px). **20** ahora.

- **No se barrió el resto a ciegas, y es deliberado**: quedan ~3.400 clases
  de separación fuera de la rejilla de 8 (`gap-1`, `px-3`, `p-5`…) y la
  mayoría de las pantallas **no se pueden renderizar en sesión** porque
  necesitan Supabase. Un cambio de maquetación que no se puede mirar es el
  que rompe en silencio. El contrato queda escrito en `src/index.css` para
  que el código nuevo tenga dónde mirar.
- **Hallazgo aparte, y es un defecto real**: **92 usos de texto a 7, 8 y 9
  px**, por debajo de cualquier suelo de legibilidad. No se cambian a ciegas
  porque casi todos viven dentro de círculos de tamaño fijo (`w-3.5 h-3.5`)
  que un dígito más grande desborda. Hay que repasarlos uno a uno.

Comprobado tras el cambio a 360, 390 y 430 px en claro y oscuro: **0
desbordamientos, 0 errores de JavaScript**, las 9 casillas y el logotipo en
su sitio en las seis combinaciones.

### El logo del panel tapaba el de la cabecera (2/1/2027)
La propietaria mandó una captura diciendo «la web sigue igual» y tenía razón
en el síntoma, no en la causa. **Producción sí estaba desplegada**: pedida con
`net.http_get`, servía `wCEjOESN.js` y `BSfuDGqU.css`, el **mismo hash byte a
byte** que el build local. Lo que pasaba eran dos cosas distintas:

1. **`site_config.site_logo` tenía una URL**, y `Navbar` hace
   `siteLogo ? <img> : <emblema + texto>`. La rama nueva **no se pintaba
   jamás**. Vaciado a petición suya.
2. **Los tokens estaban definidos y casi no se aplicaban.** El único sitio que
   usaba `.ref-card` era la rejilla de categorías, que queda por debajo de la
   primera pantalla. Era construir los cimientos y llamarlo casa. El panel del
   hero y las piezas del mosaico ya los usan.

- **No se borró la fila**, que es lo que lee `AdminPage` con `maybeSingle()`:
  se puso `url` a cadena vacía, que es lo que `useSiteConfig` comprueba
  (`row.value?.url`). La URL anterior queda en la **propia fila**, en
  `url_anterior`, con la fecha y el motivo. Restaurar es devolverla a `url`.
- **Es efectivo sin desplegar**: `site_config` se lee en caliente.
- Comprobado con `set local role anon`: el visitante lee la URL vacía y cae al
  respaldo.

## La pantalla de bienvenida, y por que va por capas (2/1/2027)
Encargo de la propietaria con su diseño adjunto: la pareja bailando, el
emblema circular, «Conecta · Aprende · Baila» y «Tu app de baile en un solo
lugar». Instrucción expresa: **no inventar otro logotipo ni sustituir la
pareja**. Una de las referencias que mandó después lleva un logotipo distinto
(una «b» morada); **se ignoró a propósito** y se usa el circular, que es el
que ella llamó oficial y el que ya está en la cabecera.

**Hay DOS pantallas y se relevan, no se suman:**

1. **La nativa de Android** (`assets/splash.png` / `splash-dark.png`), que es
   un PNG y por tanto **no se puede animar**. Sale del diseño oficial,
   recortando la pantalla de dentro del marco del móvil del mockup.
2. **La animada de la web** (`SplashBienvenida.tsx`), que se monta encima en
   cuanto React arranca y pide a Android que retire la suya.

- **`launchAutoHide` NO se toca.** La web pide retirar la nativa, pero si esa
  llamada falla o el plugin no está, los 2,5 s la quitan igual. El peligro
  documentado es el contrario: dejar la app congelada detrás de una pantalla
  que no se levanta. Y la de la web tiene **tope duro de 3,5 s**.
- **Va por capas porque un PNG no se anima.** Las piezas son las MISMAS del
  diseño: la foto recortada de él (`public/splash/fondo.webp`, cortada en
  y=470, justo encima del logotipo) y el emblema real. No se redibuja nada.
- **En la web solo sale una vez por sesión del navegador**; en la app,
  siempre. Taparle la portada a cada visita cuesta visitas.

### La zona segura está MEDIDA, y el generador pisaba la imagen
- `androidScaleType: CENTER_CROP` deja ver **solo el 45% central del ancho**
  en un móvil 1080x2400. Todo el contenido vive en 1366 ± 575. Comprobado
  simulando el recorte en móvil estrecho, 16:9 y tablet horizontal: nada se
  corta en ninguno.
- **`render-store-assets.mjs` regeneraba `assets/splash.png` desde un SVG.**
  Dejar ahí un PNG a mano habría funcionado hasta que alguien volviera a
  ejecutar ese script, que lo habría pisado **en silencio**. Las dos entradas
  del splash se quitaron de allí y ahora la fuente es
  `scripts/splash-bienvenida.mjs`, encadenado dentro de `npm run assets:android`.
  Es además la lección del 29/12: las pantallas anteriores no tenían fichero
  de origen y por eso no se podían regenerar.
- **Los recursos pasan de 11 MB a 29 MB** porque ahora es una foto y no un
  degradado plano. No es coste de descarga: el AAB reparte por densidad.

### Cuatro fallos que solo aparecieron ejecutándolo
- **La bienvenida se quedaba en el DOM para siempre.** El efecto tenía
  `saliendo` en sus dependencias: al ponerlo a true el efecto se reiniciaba,
  la limpieza borraba el temporizador que la desmonta y la pasada nueva salía
  antes por su propio guardia. El guardia pasó a un `ref`.
- **El brillo pintaba un RECTÁNGULO** sobre la foto: `mix-blend-mode` no
  recorta la caja. Se recorta con `mask-image` usando el propio logotipo.
- **La foto asomaba por debajo de su velo.** Al escalar con el zoom lento
  medía 620 px contra los 604 del velo, y esos 8 px daban una línea
  horizontal dura — visible solo MIENTRAS la animación corre, que es cuando
  se mira. La foto va ahora dentro de una caja con `overflow: hidden` y el
  zoom lo hace el pseudoelemento.
- **`margin-top: 40%` en un hijo de un flex en columna se resuelve contra el
  ANCHO**, no contra el alto: 40% de 412 px son 165 px, o sea un 18% de la
  pantalla. Por eso todo el bloque salía muy alto. En `vh` cae donde lo pone
  el diseño.

### Lo que NO se pudo comprobar aquí
El relevo entre la pantalla nativa y la de la web solo se ve en un móvil de
verdad: esta sesión no ejecuta Android. Lo que sí está probado en navegador es
que la de la web aparece, se va sola, **no deja ningún nodo** y no tapa la
página después. El workflow `android-arranca.yml` mide que el arranque no sale
en blanco, pero no distingue una pantalla de otra.

### Eran DOS banners seguidos, no un fallo de carga (2/1/2027)
La propietaria: *«cuando entra en la web, primero carga otro banner y luego
aparece el que finalmente está»*. No era carga diferida ni un salto de
maquetación: la portada montaba **dos bloques seguidos del mismo tamaño y la
misma intención** — un panel blanco con «Todo el baile latino, en un solo
lugar» y justo debajo `PremiumBanner`, negro, con «Esta noche hay dónde bailar
cerca de ti». Dos titulares gigantes y dos llamadas a la acción compitiendo.

- Ahora hay **uno**, con la pareja del diseño oficial. `PremiumBanner` y
  `HeroIlustracion` **siguen en el repositorio y sin tocar**; lo que cambia es
  que la portada ya no los monta.
- **El buscador de ciudad subió al banner** desde el hub de «Planes de baile».
  Es el mismo estado `homeCity` y sigue filtrando el mapa y los contadores de
  abajo; lo único que cambia es que está por donde se entra. Donde estaba
  queda una línea «Filtrando por X · Quitar», para que no parezca que faltan
  datos.
- `HeroMosaico` **no se elimina**: baja bajo las categorías, con su propio
  encabezado. Dentro del banner competía con el titular y con el buscador.

### La segunda versión del diseño es la buena: 852x1846
La primera venía **dentro del marco de un móvil** y la pantalla útil medía
547x1150. La propietaria mandó después el render a pantalla completa, de
**852x1846**: un 56% más de píxeles por lado y sin marco que recortar.

- **Las TRES piezas salen ahora del mismo fichero** y del mismo script
  (`scripts/splash-bienvenida.mjs`): las dos pantallas nativas de Android,
  `public/splash/fondo.webp` (la bienvenida animada de la web) y
  `public/banners/home.webp` (el banner de la portada). Tres recortes a mano
  por separado se separan en la primera edición.
- **Los límites se leyeron en los píxeles, no se estimaron**: la barra de
  estado falsa (9:41, cobertura, batería) ocupa hasta y=100 y se deja fuera
  —en un arranque real la pinta el sistema y habría dos relojes—, y el
  resplandor del logotipo empieza sobre y=760.
- **La banda de la web se estrecha a 612 px de ancho a propósito.** Con los
  852 completos, el recorte `cover` de una caja vertical se comía 163 px por
  lado y con ellos media pareja; a 612 se pierden 54.
- Recursos de Android: 29 -> **37 MB**. Es una foto, no un degradado plano. No
  es coste de descarga: el AAB reparte por densidad.

### El icono del arranque NO era un icono viejo: era otra pantalla (2/1/2027)
La propietaria lo dijo dos veces: «sigue apareciendo el icono anterior en el
inicio». La lectura facil es que el launcher quedo cacheado. **Es falso**, y se
vio leyendo el codigo del plugin, no suponiendolo:
`@capacitor/splash-screen/.../SplashScreen.java:99` llama a
`androidx.core.splashscreen.SplashScreen.installSplashScreen(activity)`.

Esa API es la pantalla de arranque **del sistema**, y en **Android 12 (API 31)
o superior** el `android:background` de `values/styles.xml` **se ignora**. O
sea que en casi todos los moviles de hoy **`assets/splash.png` NO se pinta
nunca**: lo que se ve es el **icono de la app sobre un color liso**, y despues
la bienvenida animada. Las 136 imagenes de splash solo las ve Android 11 o
anterior.

- Android **no deja poner una foto a sangre ahi**: su pantalla es siempre un
  icono centrado sobre un color. Lo unico que se puede hacer es que ese color
  sea el mismo con el que sigue la bienvenida, para que el salto no se note.
- Creado `android/app/src/main/res/values-v31/styles.xml` con
  `windowSplashScreenBackground`, `windowSplashScreenAnimatedIcon` y
  `postSplashScreenTheme`, y el color en `values/bn_splash.xml` (#F8F6FB) y
  `values-night/bn_splash.xml` (#291052), los dos de su paleta.
- **`cap sync` no toca `res/values`**, asi que esto no se pisa al regenerar,
  al contrario que el `inset` del icono adaptativo.
- **Lo que esto NO hace**: quitar el icono. No se puede. Lo que se quita es el
  salto de color entre las dos pantallas.

## Las cinco categorias de APRENDER, y las dos que salian iguales (2/1/2027)
La portada nombraba nueve categorias y **ninguna era de aprender**: el encargo
dice «no quiero que BailaNow parezca exclusivamente una aplicacion de
discotecas» y lo parecia. Entran **Academias, Profesores, Clases, Festivales**
y **Comunidad** sube de su seccion a la primera pantalla. `main` pasa de 9 a
**14** y `VISIBLES` de 9 a 14, porque dejarlo en 9 habria escondido justo lo
que se acababa de añadir.

**Cada ruta se comprobo contra la base de datos ANTES de crear la casilla**,
que es lo que evita una casilla que no lleva a ningun sitio:

| casilla | ruta | lo que hay |
|---|---|---|
| Academias | `/venues?type=Studio` | 2 |
| Profesores | `/artistas?tipo=instructor` | 4 |
| Clases | `/clases` | 6 en `class_offerings`, las 6 online |
| Festivales | `/eventos?cat=Festival` | varios |
| Comunidad | `/comunidad` | — |

- **`studio` no existia en NINGUN local.** Los tipos eran bar, club, lounge,
  rooftop y nulos, asi que «Academias» habria llevado a una pagina vacia. Se
  tipificaron los **dos** cuya propia nota de verificacion dice que son una
  escuela: **Bailongu** (desde 1989) y **Seven Dance**. Antilla, Mama Rumba,
  La Pachanga, Asucar, La 57 y Noches de Salsa **dan clases pero son salas**:
  marcarlas como academia seria decir algo que sus fuentes no dicen.
- **NO se crea «Cursos»**, aunque estaba en el encargo: `courses` tiene 3
  filas y **ninguna pagina publica las lista** — solo la leen paneles de
  administracion. Una casilla que no lleva a ningun sitio es peor que no
  tenerla. Para que exista hace falta una pagina de cursos.
- **`EventsPage` lee `?cat=`, no `?tipo=`.** Es el detalle que se habria
  comido el filtro sin dar ningun error: la pagina habria salido entera.

### Dos iconos salian IDENTICOS a otra categoria
Es literalmente la queja de «artistas, bailarines y DJs aparecen iguales», en
otro sitio. `iconoDeCategoria` resuelve por **expresion regular sobre la
ruta**, devolviendo **la primera que casa**, asi que `^\/artistas` se comia
`?tipo=instructor` (Profesores salia con el **microfono de Artistas**) y
`^\/eventos` se comia `?cat=Festival` (Festivales salia con **la entrada VIP
de Eventos**). `/clases` no casaba con nada y caia al emoji 💻 en crudo.

- Dibujados `IcAcademias` (birrete), `IcProfesores` (pizarra con la figura),
  `IcClases` (pantalla con el play) y `IcFestivales` (carpa con banderines),
  en el mismo estilo de volumen por degradado del resto.
- **Las entradas especificas van ANTES que las genericas** en `POR_RUTA`. Con
  el orden al reves no falla nada a la vista: simplemente sale el icono de
  otra categoria, que es como llego este fallo.

### Y la prueba de maquetacion daba rojos falsos que cambiaban de sitio
`final.cjs` medi­a el banner de «quien estuvo» con `naturalWidth>0` tras una
espera a ojo. Con la rejilla cinco filas mas alta, esa imagen —que va con
`loading="lazy"`— entra en pantalla mas tarde y el rojo aparecia en 3 o 4
combinaciones **distintas en cada pasada**.

**No se dio por sabido: se comprobo.** Una sonda aparte enseño que en las tres
que fallaban la imagen existe, es `lazy`, y **tras bajar carga** (452 px). O
sea que el defecto estaba en la prueba. Cambiada la espera a ojo por un
`waitForFunction` sobre `complete && naturalWidth>0`: **8 de 8**, y ya no se
mueve. Una prueba que da rojos falsos acaba en que nadie mira el verde.

## Pendiente de producto (no bloquea nada)
- **Play Store**: **ya está publicada en Alpha** desde el 30/12/2026 17:54 (ver
  «Enviada a revisión y PUBLICADA»). Del lado del código **no falta nada**. Lo
  único que marca el calendario son **los 12 testers durante 14 días seguidos**,
  que cuentan desde que cada uno **instala** (aceptar la invitación no basta).
- **AdMob** con consentimiento GDPR (SDK UMP, obligatorio en España) y exclusión de
  suscriptores: los tres planes prometen "Sin anuncios". El pre-roll VAST/IMA ya lo respeta.
- **BailaNow TV fase 1**: faltan SOLO los dos secretos `CF_ACCOUNT_ID` y
  `CF_STREAM_TOKEN` en Supabase. El SQL está aplicado y `tv-upload`/`tv-playback`
  desplegadas; sin los secretos ambas responden 503 y el estudio no deja subir.
- Antes de vender el primer plan de negocio: compra de prueba con tarjeta de test de Stripe,
  comprobando que la fila de `subscriptions` pasa de `pending` a `active`.

## Estructura crítica
- `src/pages/AdminPage.tsx` — panel superadmin (~3500 líneas), cada sección es un componente separado
- `src/components/VenueCheckIn.tsx` — presencia en un local, lista, match, bloqueo, reporte
- `src/components/VenuePresencePanel.tsx` — el dueño del local confirma quién estuvo
- `src/components/DirectThread.tsx` — chat uno a uno (solo con match)
- `src/components/DanceReviews.tsx` — reputación de baile + `ReputacionResumen`
- `src/components/ReportsAdminSection.tsx` — panel de reportes, suspensión y margen
- `src/pages/FeedPage.tsx` · `PostCard.tsx` · `PostComposer.tsx` · `ProfilePostsGrid.tsx` — el muro
- `src/lib/feed.ts` — capa de datos del muro (traduce las columnas heredadas de `posts`)
- `src/lib/businessPlans.ts` — contratar un plan de negocio (100/200/400 €)
- `supabase/functions/moderar-cuenta/` — bloquea el acceso en `auth` y cierra sus sesiones.
  Suspender tiene dos mitades: lo social en la BD y el acceso aquí. Si la segunda falla hay
  que decirlo, no dar la cuenta por cerrada.
- `src/store/appStore.ts` — stores Zustand (auth, UI, cart, wallet, siteConfig)
- `src/lib/supabase.ts` — cliente Supabase singleton
- `src/data/mockData.ts` — datos mock de fallback (reducir su uso progresivamente)
- `src/components/AdminEditModal.tsx` — modal edición genérica con `KEY_ALIASES` para mapear camelCase→snake_case

## Carpetas que NUNCA se deben tocar
- `node_modules/`, `dist/`, `.wrangler/`, `.vercel/` (heredada, ya sin uso), `android/` (Capacitor, solo tocar con comandos específicos)

## Convenciones de código
- Componentes: PascalCase, en `src/components/` o `src/pages/`
- Sin comentarios de código salvo WHY no obvio
- Sin datos mock nuevos — si una sección necesita datos, cargarlos de Supabase con estado loading + empty state honesto
- Antes de marcar tarea completa: `npx tsc --noEmit` y `npm run build` deben pasar sin errores

## Identidad visual
- **Colores reales** (`src/index.css`, editables en vivo desde SuperAdmin → Diseño Web):
  `--brand` **#D91177** rosa · `--brand-secondary` **#C026D3** fucsia ·
  `--brand-dark` **#831843**.
- **El rosa cambió el 30/12/2026 de #E5127D a #D91177, y NO es un cambio de
  marca**: mismo tono (329,6°) y misma saturación (85,4%), solo 1,5 puntos
  menos de luz — 12 unidades de rojo y 6 de azul, indistinguibles a simple
  vista. El motivo es medible: **#E5127D daba 4,455:1 contra blanco y 4,43:1
  contra `#f9fafb`, con el mínimo AA en 4,5.** Fallaba por centésimas en
  **todos** los botones rosas con texto blanco y en todo el rosa usado como
  texto. #D91177 da 4,89:1 con blanco encima y 4,68:1 como texto sobre
  `#f9fafb`.
  - **El fondo de referencia es `#f9fafb`, no blanco puro** — medir contra
    blanco da un número optimista y fue el error de mi primer cálculo.
    **CORREGIDO el 31/12/2026**: la frase que seguía aquí decía que #f9fafb es
    «la superficie clara más oscura del sistema y por tanto el caso peor», y
    **es falsa**. Medida en el navegador, la portada en claro lleva un lavado
    ROSA, `rgb(251,243,249)`, donde el rosa de marca como texto se queda en
    4,49:1. Ver «El fondo de referencia de la marca NO era #f9fafb».
  - **`--accent` va aparte y por tema.** Es el rosa cuando hace de TEXTO (menú
    activo, enlaces). En claro vale **#D01173** (era #D91177 hasta el
    31/12/2026, ver arriba); en **oscuro sube a #EF3895**,
    porque sobre fondo oscuro el rosa tiene que ir al revés: más claro, no más
    oscuro. El de marca daba ahí 3,69:1. Un comentario del CSS afirmaba que
    era «el mismo en ambos modos» y que «ya tiene contraste suficiente»: las
    dos cosas eran falsas.
  - **Para rellenos con texto blanco encima, usar `--brand`, no `--accent`.**
    En oscuro accent es claro y el blanco encima se queda en 3,70:1.
  - Si se vuelve a tocar, **recalcular**, no elegir a ojo.
- **Las plantillas de `send-email`, el icono y el splash conservan #E5127D.**
  La diferencia con #D91177 no se percibe y realinearlos obligaría a
  regenerar los gráficos y pasar otra revisión de Play. Si algún día se
  regeneran, igualarlos. El `brand-orange` **#F97316** que decía aquí es un
  **alias heredado** que en `tailwind.config.js` ya resuelve al rosa: usarlo de
  verdad pintaría la marca de un color que la app no tiene.
- Fuente display: **Montserrat** (`font-display font-black`); cuerpo, Inter.
  Las dos se cargan desde Google Fonts en `index.html`. **No es Nunito.**
- NO cambiar paleta de colores ni estructura de layout sin instrucción explícita

## Idioma
- Comunicación siempre en español
- Código y comentarios en inglés

## Compact Instructions
Cuando resumas esta conversación conserva:
- Todos los cambios de esquema de BD y su razón
- Errores de RLS y sus soluciones aplicadas
- Lista de archivos modificados en la sesión
- Estado de secciones admin: cuáles usan datos reales vs mock
- Credenciales y referencias mencionadas (PAT Supabase, ref proyecto)
- Decisiones de arquitectura y por qué se tomaron

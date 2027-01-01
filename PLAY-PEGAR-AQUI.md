# 📋 Play Console: la hoja de pegar

**Este documento es para tenerlo abierto al lado de Play Console.** Solo lleva
los valores: qué pantalla, qué campo, qué poner. Sin explicaciones.

El **porqué** de cada respuesta está en los otros documentos, y ahí hay que ir
si algo no cuadra o Google pregunta algo distinto:

| Documento | Para qué |
|---|---|
| `PUBLICAR-EN-PLAY.md` | Los pasos y el keystore, de principio a fin |
| `ENVIAR-A-PLAY.md` | Por qué cada respuesta de los formularios es la que es |
| `PLAY-STORE-LISTING.md` | Los textos, con su historial de cambios |
| `PRUEBA-CERRADA.md` | Los 12 testers y los 14 días |

> Si alguna vez un documento dice una cosa y este otra, **gana el otro**: este
> es una copia para teclear cómodo, no la fuente. En este proyecto ya pasó una
> vez que dos documentos de la ficha se contradijeran en el nombre de la app y
> en la categoría.

---

## 1 · Crear la aplicación

| Campo | Valor |
|---|---|
| Nombre de la aplicación | `BailaNow: Baila con IA` |
| Idioma predeterminado | Español (España) – es-ES |
| Aplicación o juego | **Aplicación** |
| Gratuita o de pago | **Gratuita** |

⚠️ **Gratuita no se puede cambiar a de pago después.** Al revés sí.

---

## 2 · Ficha de Play Store principal

**Nombre** (30 máx. — van 22)
```
BailaNow: Baila con IA
```

**Descripción breve** (80 máx. — van 76)
```
Dónde bailar esta noche, con quién y cómo: locales, eventos y clases con IA.
```

**Descripción completa** → cópiala de `PLAY-STORE-LISTING.md`, del bloque
«Descripción completa». Son 2362 caracteres de 4000.

**Gráficos** — los ficheros están listos, solo se suben:

| Campo de Play | Fichero |
|---|---|
| Icono de la aplicación | `store-assets/android/icono-512.png` |
| Gráfico destacado | `store-assets/android/cabecera-1024x500.png` |
| Capturas de teléfono | 8 PNG de `store-assets/capturas/` — **todos menos `5-planes.png`** |

> **Los nombres de los dos gráficos están en español.** Hasta el 30/12/2026 aquí
> y en `PLAY-STORE-LISTING.md` ponía `icon-512.png` y `feature-1024x500.png`,
> que **no existen**: buscarlos en la carpeta no habría dado nada.
>
> **Son 9 capturas y Play admite 8.** Este documento decía 6, de cuando aún no
> estaban las tres de producción. Se deja fuera `5-planes.png`, que repite el
> tema de `4-membresias.png` (lo razona `store-assets/capturas/README.md`).

---

## 3 · Configuración de la tienda

| Campo | Valor |
|---|---|
| Categoría de la aplicación | **Estilo de vida** |
| Etiquetas | baile, salsa, bachata, ocio nocturno, eventos |
| Correo electrónico (se publica) | `hola@bailanow.com` |
| Teléfono | *dejar vacío* (es opcional y se publica) |
| Sitio web | `https://www.bailanow.com` |

---

## 4 · Política de privacidad

**Política de la aplicación → Contenido de la aplicación → Política de privacidad**

```
https://www.bailanow.com/legal/privacidad
```

Con `www`. Comprobado en producción: responde 200 con título y canonical propios.

---

## 5 · Acceso a la aplicación

**Marca: «Todas o algunas funciones están restringidas»**

| Campo | Valor |
|---|---|
| Nombre de las instrucciones | `Cuenta de demostración` |
| Nombre de usuario | *(el correo de la cuenta demo)* |
| Contraseña | *(la que elegiste al crearla)* |

**Instrucciones** (pegar tal cual):
```
Inicia sesión en la app con el correo y la contraseña indicados.
Esa cuenta tiene preparado:
- Un match con conversación abierta, en la pestaña de chat. El chat de
  BailaNow solo se abre cuando dos personas se dan "me gusta" mutuamente,
  por eso la cuenta ya viene emparejada.
- Presencia activa en un local de Madrid, para ver la lista social.
- Una publicación en el muro.
Todo lo demás (locales, eventos, artistas, mapa, radio) se ve sin iniciar sesión.
```

---

## 6 · Anuncios

**¿Tu aplicación contiene anuncios?** → **SÍ**

---

## 7 · Compras

**¿Tu aplicación tiene compras en la aplicación?** → **NO**

Desde el 29/12/2026 los seis caminos de pago están cortados en la app Android.
En la app no se compra nada.

---

## 8 · Público objetivo

| Campo | Valor |
|---|---|
| Franjas de edad | **18 y más** |
| ¿Atrae a menores? | **No** |

**No marques 12 o menos**: eso mete la app en Families Policy, que exige cosas
que BailaNow no cumple.

---

## 9 · Clasificación de contenido

| Pregunta | Respuesta |
|---|---|
| ¿Los usuarios interactúan o se comunican entre sí? | **Sí** |
| ¿Comparten contenido creado por ellos? | **Sí** |
| ¿Comparten su ubicación con otros usuarios? | **Sí** |
| ¿Compras digitales? | **No** |
| ¿Hace **hincapié en la promoción o venta** de artículos con restricción de edad? | **No** |
| ¿Hace **hincapié en la promoción** de alcohol o tabaco? | **No** |
| Violencia | **No** |
| Contenido sexual | **No** |
| Lenguaje soez | **No** |
| Apuestas | **No** |
| Drogas | **No** |
| ¿Hay moderación y forma de denunciar? | **Sí** |

> **IARC no pregunta si la app MENCIONA alcohol, sino si hace HINCAPIÉ en
> promocionarlo o venderlo.** Es la diferencia que decide la respuesta, y este
> documento llegó a decir lo contrario durante un rato el 30/12/2026: ponía
> «referencias a alcohol → Sí», que con la redacción real del cuestionario da
> **PEGI 18 / Solo adultos** y el descriptor *«objetivo principal de la
> promoción de alcohol»*. Eso es falso sobre BailaNow y además espanta.
>
> **La exactitud corta en los dos sentidos.** Declarar de más es tan inexacto
> como declarar de menos, y aquí pegaría a la ficha una etiqueta que no
> describe el producto.
>
> Lo que sí hay, por si alguna vez Google pregunta de otra forma o el
> cuestionario cambia: la app nombra alcohol en **21 de 1008 textos**. Casi
> todo son descripciones de bares escritas por terceros (2 locales visibles y 2
> eventos mencionan cócteles), pero **una la escribe la app**:
> `EventTicketModal`, abierto desde `/eventos`, define dos entradas de respaldo
> para los eventos que no traen las suyas, y sus ventajas dicen «Barra libre
> 2h» y «1 consumición incluida». Es incidental, no es el objeto de la app, y
> por eso la respuesta sigue siendo No.
>
> **No persigas una etiqueta concreta.** Aquí ponía «resultado esperado: PEGI
> 12»: era una predicción, no un requisito. El nivel lo calcula IARC con las
> respuestas; lo que se controla es que sean ciertas. Con estas, sale **PEGI 3
> más los descriptores de interacción**, que es lo normal en un directorio con
> parte social, y convive sin problema con el público objetivo 18+, que es una
> declaración aparte.

---

## 10 · Seguridad de los datos

**Preguntas generales**

| Pregunta | Respuesta |
|---|---|
| ¿Recopila datos de usuario? | **Sí** |
| ¿Se cifran en tránsito? | **Sí** |
| ¿Se puede solicitar su eliminación? | **Sí** → `hola@bailanow.com` |
| ¿Se venden a terceros? | **No** |

**Tipos de datos** — marca solo estos:

| Dato | Recogido | Compartido | Obligatorio | Fines que hay que marcar |
|---|---|---|---|---|
| Nombre | Sí | Sí | Sí | Funciones de la app · Gestión de la cuenta |
| Dirección de correo | Sí | No | Sí | Funciones de la app · Gestión de la cuenta · Comunicaciones del desarrollador |
| Ubicación aproximada | Sí | Sí | No | Funciones de la app |
| Fotos | Sí | Sí | No | Funciones de la app |
| Vídeos | Sí | **No** | No | Funciones de la app |
| Grabaciones de audio | Sí | **No** | No | Funciones de la app |
| Mensajes en la aplicación | Sí | No | No | Funciones de la app |
| Historial de compras | Sí | No | No | Funciones de la app · Gestión de la cuenta |
| ID de usuario | Sí | No | Sí | Funciones de la app · Gestión de la cuenta |
| **Interacciones con la app** | Sí | No | **Sí** | **Estadísticas** |

**Ninguno lleva «Publicidad o marketing» ni «Personalización».** Los anuncios
se sirven desde el servidor (`tv_servir_anuncio`) y **no se segmentan con datos
del usuario**: el sorteo va por peso de campaña, superficie y categoría del
título. Marcar «Publicidad» aquí describiría una app distinta.

**Dos huecos que tenía esta tabla, los dos encontrados comprobando el código
el 30/12/2026, no leyéndolo:**

- **Faltaba «Interacciones con la app».** `src/lib/analytics.ts` inserta en
  `page_views` una fila por cada navegación, **siempre y sin forma de
  desactivarlo**, así que es *obligatorio* en el sentido del formulario: la
  persona no puede elegir. Lleva `path`, `referrer` y un `session_id` de
  `localStorage`. Comprobado contra la base de datos: **4662 filas y 0 con
  `user_id`**, o sea que no se ata a ninguna persona — por eso va sin
  compartir y solo con fin estadístico.
- **NO hay que declarar registros de fallos ni diagnósticos.** Es el error que
  casi se comete: Sentry está en el código y activo en la **web**, pero
  `VITE_SENTRY_DSN` **no está entre las variables de `android-release.yml`**,
  así que el AAB se construye sin DSN y `initSentry()` sale sin hacer nada.
  **El formulario describe la app, no la web.** Si algún día se añade ese
  secreto al workflow, hay que volver aquí y declarar *Registros de fallos* y
  *Diagnósticos* — y mirar bien el replay, que hoy va con `maskAllText: false`.

**Tres trampas:**

- **Vídeo y audio SÍ se recogen.** El estudio coreográfico graba con micrófono
  y sube el fichero. Son privados, pero *privado* no es *no subido*. Declarar
  que no se suben y subirlos es motivo de retirada.
- **Ubicación precisa: NO se recoge.** La app lee el GPS para ordenar lo que ya
  tiene cargado, pero esa posición **no sale del móvil**. Para Google
  «recopilar» es que el dato salga del dispositivo. Lo que sí se guarda es la
  **ciudad**, que es ubicación aproximada y va marcada arriba.
- **Información de pago: NO.** La manejan Stripe y PayPal; no pasa por los
  servidores de BailaNow.

---

## 11 · Declaraciones restantes

| Declaración | Respuesta |
|---|---|
| Aplicaciones de noticias | No |
| COVID-19 | No |
| Aplicaciones financieras | No |
| Seguimiento de la salud | No |
| Gobierno | No |

---

## 12 · La versión

**Prueba cerrada → Crear nueva versión**

| Campo | Valor |
|---|---|
| Firma de aplicaciones | **Dejar que Google gestione la clave** (Play App Signing) |
| Fichero | `app-release.aab`, del artefacto `bailanow-android` |
| Nombre de la versión | `1.0` |

**Notas de la versión** → cópialas de `PLAY-STORE-LISTING.md`.

---

## Lista de control

- [ ] 1 · Aplicación creada
- [ ] 2 · Ficha: textos y los 3 gráficos
- [ ] 3 · Categoría y contacto
- [ ] 4 · Política de privacidad
- [ ] 5 · Acceso a la aplicación (cuenta demo)
- [ ] 6 · Anuncios: Sí
- [ ] 7 · Compras: No
- [ ] 8 · Público: 18+
- [ ] 9 · Clasificación de contenido
- [ ] 10 · Seguridad de los datos
- [ ] 11 · Declaraciones restantes
- [ ] 12 · AAB subido a prueba cerrada
- [ ] Testers añadidos y enlace enviado → empiezan los 14 días

---

## Versión 1.0.1 (versionCode 3) — 30/12/2026

AAB firmado construido por el workflow **Android Release**, ejecución #17, con
`versionCode 3` y `versionName 1.0.1`. Artefacto `bailanow-android`.

**Por qué esta versión y no esperar**: los arreglos son de móvil y los testers
de Alpha están en móvil. El peor, el de los botones flotantes, se ve en cuanto
se abre la app en un teléfono con navegación por gestos.

### Pasos en Play Console

1. Descargar el artefacto `bailanow-android` de la ejecución #17 (pestaña
   Actions del repositorio) y descomprimirlo. Dentro va el `.aab`.
2. Play Console → **Pruebas** → **Prueba cerrada** → pestaña **Alpha** →
   **Crear nueva versión**.
3. Subir el `.aab` (el `.apk` del zip **no** vale para Play: es el de probar a
   mano).
4. Pegar las notas de abajo en **Notas de la versión** (`es-ES`).
5. **Guardar** → **Revisar versión** → **Iniciar lanzamiento en Alpha**.

Los 24 testers que ya tengan instalada la versión 2 reciben esta por
actualización automática de Play. **No reinicia los 14 días**: el reloj corre
por persona desde que instala la primera vez, no por versión.

### Notas de la versión (pegar tal cual)

```
Mejoras de uso en el móvil:

• Los botones flotantes ya no tapan la barra de navegación de abajo.
• El botón "Bailar esta noche" ya no se parte en dos líneas.
• El buscador de la cabecera ya no se recorta cuando has iniciado sesión.
• El aviso de cookies ya no ocupa media pantalla al entrar.
• Los nombres del mosaico de la portada ya no se cortan a media palabra.
• Iconos del menú lateral unificados y textos pequeños agrandados.
• Más contraste en varias etiquetas que costaba leer.
```


---

## Version 1.0.2 (versionCode 4) — 31/12/2026

**Sustituye a la 1.0.1, que nunca llegó a subirse.** Lleva todo lo de la 1.0.1
más el contraste y el catálogo verificado. Sube solo esta.

Artefacto: ejecución **#18** de «Android Release» → artefacto `bailanow-android`.

1. Play Console → **Prueba cerrada** → **Alpha** → **Crear nueva versión**
2. Sube el `.aab` del artefacto
3. Pega las notas de abajo en **Notas de la versión** (es-ES)
4. **Guardar** → **Revisar versión** → **Iniciar lanzamiento en Alpha**

No reinicia el reloj de los 14 días: ese corre por persona desde que cada una
instala, no desde la versión.

```
<es-ES>
Mejoras de legibilidad y de ajuste en pantallas pequeñas.

- Todos los textos y botones cumplen ya el contraste mínimo de accesibilidad.
- Los botones flotantes ya no tapan la barra inferior en móviles con
  navegación por gestos.
- El buscador y los botones de la portada caben bien en pantallas estrechas.
- Catálogo de locales revisado: direcciones y horarios corregidos, y
  retiradas las fichas que no corresponden a ningún local real.
</es-ES>
```

---

## Version 1.0.4 (versionCode 6) — 31/12/2026 · SUPERADA POR LA 1.0.5

**Sustituye a la 1.0.1, la 1.0.2 y la 1.0.3. Ninguna de las tres se subió
nunca**, así que sus secciones de arriba se quedan solo como historial: no
hace falta subirlas ni en orden ni por separado. Esta lleva todo lo de las
tres más los arreglos de la zona inferior y los kilómetros del mapa.

Se saltan los versionCode 3, 4 y 5 a propósito: ya existen como artefactos
construidos y reutilizar uno dejaría dos ficheros distintos con el mismo
número. Play solo exige que el que se sube sea mayor que el último **subido**,
que es el **2**.

Artefacto: ejecución **#21**. **No hace falta subirla**: la 1.0.5 la incluye entera.

1. Play Console → **Pruebas** → **Prueba cerrada** → pestaña **Alpha** →
   **Crear nueva versión**
2. Sube el `.aab` del artefacto (el `.apk` del zip **no** vale para Play: ese
   es el de instalar a mano para probar)
3. Pega las notas de abajo en **Notas de la versión** (`es-ES`)
4. **Guardar** → **Revisar versión** → **Iniciar lanzamiento en Alpha**

Quien ya tenga instalada la versión 2 la recibe por actualización automática.
**No reinicia los 14 días**: el reloj corre por persona desde que se apunta a
la prueba, no por versión.

```
<es-ES>
Mejoras de uso en el móvil.

- Los botones flotantes ya no se montan unos encima de otros ni tapan la
  barra de navegación de abajo.
- En el mapa ya se ve la barra inferior, y cada local dice a cuántos
  kilómetros está de ti.
- En "Cerca de mí" las distancias se leen mejor: 900 m en vez de 0,9 km.
- Todos los textos y botones cumplen el contraste mínimo de accesibilidad.
- El buscador y los botones de la portada caben bien en pantallas estrechas.
- Catálogo de locales revisado: direcciones y horarios corregidos, y
  retiradas las fichas que no corresponden a ningún local real.
</es-ES>
```

**La distancia es en línea recta, no por carretera**, y por eso la app no
promete un tiempo de viaje. Darlo exigiría contratar un servicio de rutas.

---

## Version 1.0.6 (versionCode 8) — 1/1/2027 · SUBIDA Y EN REVISION

**Subida el 1/1/2027** a Prueba cerrada - Alpha con `bailanow-1.0.6-8.aab`,
notas `es-ES` pegadas, lanzamiento completo. Play muestra «1 cambio enviado a
revisión». **Nada en produccion.** La version que tenian los testers hasta
ahora era la `2 (1.0)` del 30/12.

El `.aab` sigue descargable en la Release `aab-v1.0.6-8` del repositorio, que
es prerelease y no caduca como los artefactos de Actions (esos se borran a los
90 dias).


Contiene todo lo de la 1.0.5 **más** lo del 1/1/2027: la flecha de las filas de
filtros (en «Cerca de mí» y en el mapa se veían 3 de 7 y nada decía que hubiera
más), el mapa sin la tarjeta duplicada y rota al tocar un pin, y los cuatro
arreglos de clases y reservas.

**Se sube aunque la prueba cerrada esté en marcha**: subir una versión nueva al
canal Alpha **NO reinicia los 14 días**, porque el reloj cuenta desde que cada
persona aceptó, no desde la versión. Los testers reciben la actualización y
opinan sobre la app ya arreglada, que es lo que interesa.

**No pide ningún permiso nuevo** y la declaración de Seguridad de Datos **no
cambia**.

Artefacto: ejecución **#23** de «Android Release» → artefacto `bailanow-android`
(29,3 MB, con el `.aab` firmado y un `.apk` de prueba). Los 19 pasos en verde,
comprobación de firma incluida. Construida desde `c21758f`.

1. Play Console → **Pruebas** → **Prueba cerrada** → pestaña **Alpha** →
   **Crear nueva versión**
2. Sube el `.aab` del artefacto (el `.apk` del zip **no** vale para Play)
3. Pega las notas de abajo en **Notas de la versión** (`es-ES`)
4. **Guardar** → **Revisar versión** → **Iniciar lanzamiento en Alpha**

**Nada de producción.**

**Play corta las notas en 500 caracteres** y la primera redacción se fue a 645:
se habría pegado a medias. Esta va a **488**, contados. Si se editan, volver a
contarlos. Y en el campo del panel se pega **solo el texto**: las etiquetas
`<es-ES>` son del formato de la API, no del formulario.

```
<es-ES>
Mejoras de uso en el móvil.

- Los filtros de "Cerca de mí" y del mapa ya no se cortan: una flecha lleva a los que quedaban escondidos.
- Al tocar un local en el mapa se abre una sola ficha, completa y bien colocada.
- Los botones flotantes ya no se montan unos encima de otros.
- Cada local dice a cuántos kilómetros está de ti.
- Reservar una clase avisa al profesor y controla las plazas.
- Vibración al pulsar y sonido al llegar un aviso.
- Mejor contraste en textos y botones.
</es-ES>
```

---

## Version 1.0.5 (versionCode 7) — 31/12/2026 · SUPERADA POR LA 1.0.6

Lo mismo que la 1.0.4 **más** la respuesta al tacto: vibración al pulsar y
sonido cuando llega un aviso con la app abierta. Se construyó aparte porque
esos cambios entraron después de compilar la 1.0.4; subir las dos no aporta
nada, esta las contiene.

**No pide ningún permiso nuevo.** La vibración la da `@capacitor/haptics`, que
ya estaba instalado y cuyo permiso `VIBRATE` ya viajaba dentro del APK sin que
lo usara nadie. La declaración de Seguridad de Datos **no cambia**.

Artefacto: ejecución **#22** de «Android Release» → artefacto `bailanow-android`.

1. Play Console → **Pruebas** → **Prueba cerrada** → pestaña **Alpha** →
   **Crear nueva versión**
2. Sube el `.aab` del artefacto (el `.apk` del zip **no** vale para Play)
3. Pega las notas de abajo en **Notas de la versión** (`es-ES`)
4. **Guardar** → **Revisar versión** → **Iniciar lanzamiento en Alpha**

```
<es-ES>
Mejoras de uso en el móvil.

- Los botones flotantes ya no se montan unos encima de otros ni tapan la
  barra de navegación de abajo.
- En el mapa ya se ve la barra inferior, y cada local dice a cuántos
  kilómetros está de ti.
- En "Cerca de mí" las distancias se leen mejor: 900 m en vez de 0,9 km.
- La app responde al tacto: vibración corta al pulsar, y los avisos suenan
  y vibran al llegar.
- Todos los textos y botones cumplen el contraste mínimo de accesibilidad.
- Catálogo de locales revisado: direcciones y horarios corregidos, y
  retiradas las fichas que no corresponden a ningún local real.
</es-ES>
```

### Lo que estas notas NO prometen, y por qué
- **No hay tiempo estimado de viaje.** La distancia es en línea recta; darlo
  por carretera exige contratar un servicio de rutas de pago.
- **Los avisos solo suenan con la app abierta.** Que el móvil avise con la app
  cerrada necesita Firebase Cloud Messaging, y eso son credenciales de una
  cuenta de Firebase que no existe todavía. Ver «Avisos al móvil» en CLAUDE.md.

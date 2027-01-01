# Prueba cerrada: 12 testers, 14 días — el guion completo

## ESTADO: el reloj arrancó el 1/1/2027 — 12 testers aceptados

| | |
|---|---|
| Publicada en Alpha | 30/12/2026, 17:54 · versión 2 (1.0) |
| **12 testers aceptados** | **1/1/2027** |
| 1.0.6 (versionCode 8) subida a Alpha | 1/1/2027 · en revisión |
| 14 días seguidos se cumplen | **15/1/2027** |
| Se puede pedir producción | **a partir del 15/1/2027** |

**Con 12 justos no hay margen.** Si uno se sale el día 13, esa persona no
cuenta y hay que esperar a que otra complete sus propios 14 días: la cuenta es
**por persona**, no del grupo. Conviene llegar a 14-16 y dejar que sobren.

**Lo que hay que hacer durante estos 14 días, y no después**: recoger
comentarios. Google pide un **resumen de las opiniones de los testers** para
conceder producción, y no vale con enseñar el número de instalaciones. Primera
pieza ya en la mano: la reseña de 5 estrellas de Jhon Contreras del 1/1/2027
(*«La mejor app para encontrar donde bailar musica latina en el mundo»*).
Se leen en Play Console → Monitorizar y mejorar → Valoraciones y reseñas →
**Comentarios de pruebas**; lo que llegue por WhatsApp también sirve, pero hay
que guardarlo según llega.

**Dónde se mira el número**: Play Console → Prueba cerrada → **Alpha** →
pestaña **Testers**. Ojo: los miembros del grupo de Google **no** son el
número. El grupo solo da permiso; cuenta quien abre
`play.google.com/apps/testing/com.bailanow.app` y acepta.


Comprobado el 30/12/2026 leyendo la página viva de Google
(*«Requisitos de pruebas de aplicaciones para las nuevas cuentas personales de
desarrollador»*), no de memoria.

## Por qué te aplica

La cuenta de BailaNow es **personal** y se crea en diciembre de 2026, o sea
después del **13 de noviembre de 2023**. Para esas cuentas, Google exige:

> *«una prueba cerrada de su aplicación con un mínimo de **12 testers** que
> hayan participado de forma **continua durante al menos 14 días**»*

**Esto, y no el keystore, es lo que marca el calendario.** El keystore se
resuelve en diez minutos; los 14 días no se pueden acelerar con nada. Empieza a
reunir a la gente **hoy**, en paralelo a todo lo demás.

## Las tres trampas

### 1. Los 14 días son SEGUIDOS, y quien se sale resetea

Literal de la página de Google:

> *«Los testers que se unan a las pruebas, participen durante menos de 14 días y
> las abandonen **no se tendrán en cuenta**.»*
>
> *«Si un tester abandona la prueba y vuelve a unirse más tarde, los 14 días
> deben ser consecutivos.»*

Y el recuento se mira **hacia atrás desde el día que pides producción**: tiene
que haber 12 que lleven dentro los **últimos** 14 días.

**Consecuencia práctica: no apuntes a 12, apunta a 16 o 18.** Siempre hay quien
cambia de móvil, se queda sin espacio o desinstala sin avisar. Si te quedas en
11 el día 14, vuelves a empezar con esa persona.

### 2. Hay que RESUMIR los comentarios de los testers

Esto es lo que casi nadie espera. Al final no basta con que hayan tenido la app
instalada:

> *«Debes resumir los comentarios de las pruebas cuando solicites acceso a
> producción.»*

Y antes:

> *«Resuelve los errores identificados.»*

O sea que **tienes que recoger opiniones de verdad** durante esos 14 días, no
solo contar instalaciones. Si llegas al día 14 sin nada que resumir, la
solicitud se puede denegar y vuelta a empezar.

**Monta la recogida el primer día**, no el último. Lo más simple que funciona:
un grupo de WhatsApp con los testers y, cada pocos días, una pregunta concreta
(«¿va fluido el mapa?», «¿encontraste tu ciudad?»). Ve apuntando lo que salga en
un documento según ocurra.

### 3. Las pruebas abiertas no están disponibles todavía

> *«Las pruebas abiertas estarán disponibles cuando obtengas acceso a
> producción.»*

Así que no hay atajo por ahí: el camino es prueba interna → prueba cerrada →
producción.

---

## Paso a paso

### Antes de empezar: prueba interna (no cuenta, pero hazla)

Sube el primer AAB a **Prueba interna** e instálalo tú. Es inmediato, no tiene
revisión larga y sirve para cazar lo que no se ve en un emulador. **Los días de
la prueba interna NO cuentan** para los 14.

### 1. Crear la prueba cerrada

Play Console → tu app → **Probar y publicar → Pruebas → Pruebas cerradas** →
crea una versión y sube el AAB.

### 2. Montar la lista de testers

Dos formas; la segunda es mejor para esto:

- **Lista de correos**: pegas las direcciones de Gmail a mano. Cada cambio lo
  haces tú en Play Console.
- **Grupo de Google** (recomendado): creas un grupo en
  `groups.google.com` y en Play Console pones solo la dirección del grupo.
  Luego añades y quitas gente desde el grupo, sin tocar Play Console.

**Tienen que ser cuentas de Google** (Gmail o cuenta de Google con otro correo).
Un correo que no sea cuenta de Google **no funciona**, y es el fallo más común.

### 3. Mandarles el enlace

Play Console te da un **enlace de participación** (opt-in). Cada tester:

1. Abre el enlace **con el móvil** y con la misma cuenta de Google que diste.
2. Acepta ser tester.
3. Instala desde Play. **No sirve** que le pases el APK por WhatsApp: eso no lo
   cuenta Google.
4. **La deja instalada 14 días seguidos.**

### 4. Contar los días

Apunta en algún sitio la fecha en que **cada uno** se unió. El reloj de cada
persona empieza el día que acepta, no el día que tú creaste la prueba. Cuando
los 12 más lentos cumplan 14 días, puedes pedir producción.

### 5. Pedir acceso a producción

Play Console → **Panel de control** → **Solicitar acceso a producción**.
Te hará preguntas sobre cómo fueron las pruebas, sobre la app y sobre si está
lista, y ahí es donde va el resumen de comentarios del punto 2.

> ⚠️ Aviso literal de Google: *«Si haces clic en Descartar o sales sin solicitar
> acceso a producción, los cambios no se guardarán.»* Ten el resumen escrito
> **antes** de abrir ese formulario y pégalo; no lo redactes dentro.

---

## Mensaje 1: pedirles el correo (antes de tener el enlace)

> ¡Hola! Estoy a punto de publicar **BailaNow** en Google Play: la app para
> encontrar dónde bailar salsa y bachata, con locales, eventos y artistas de más
> de 20 ciudades.
>
> Google me pide 12 personas que la prueben durante 14 días antes de dejarme
> publicarla. ¿Me echas una mano? Es poca cosa:
>
> 1. Dime **con qué cuenta de Gmail** usas el móvil (la necesito para darte
>    acceso).
> 2. Te paso un enlace: lo abres **en el móvil**, aceptas y la instalas desde
>    Play.
> 3. **Déjala instalada 14 días.** Si la desinstalas antes, no cuenta y tengo
>    que empezar de cero contigo.
> 4. Ábrela de vez en cuando y dime qué te parece: qué no entiendes, qué falla,
>    qué echas en falta. Eso también me lo pide Google.
>
> Gracias de verdad 💃

---

## Mensaje 2: el enlace — YA SE PUEDE MANDAR

**APROBADA el 30/12/2026 a las 17:54**, el mismo día que se envió. La versión
2 (1.0) está **publicada** en Prueba cerrada - Alpha, canal **Activo**, con los
24 usuarios de la lista «Testers Alpha», y el enlace ya ofrece «Conviértete en
probador». (Reportado por el propietario desde Play Console; no verificado
desde la sesión.)

El aviso previo sin enlace **ya no toca**: se manda directamente este.

El enlace es el mismo para los 24 y no caduca:
`https://play.google.com/apps/testing/com.bailanow.app`

> ¡Ya está! 🎉 BailaNow ya se puede instalar. Son **2 pasos** y se tarda un
> minuto:
>
> **1.** Abre este enlace **en el móvil**:
> https://play.google.com/apps/testing/com.bailanow.app
> y pulsa donde dice que aceptas ser tester.
>
> **2.** En esa misma página, pulsa **«Download it on Google Play»** e
> **instálala desde Play**, como cualquier otra app.
>
> ⚠️ Importante: tiene que ser **con la misma cuenta de Gmail que me pasaste**.
> Si tu móvil tiene varias cuentas, mira que esté puesta esa; con otra te dirá
> que la app no existe.
>
> ⚠️ Y **no la desinstales durante 14 días**. Google cuenta los días que la
> tienes puesta: si la quitas antes, no cuenta y tengo que empezar de cero
> contigo.
>
> Ábrela de vez en cuando, mira locales de tu ciudad, y cuéntame lo que sea:
> qué no se entiende, qué falla, qué te gustaría que tuviera. **Eso también me
> lo pide Google**, así que hasta las quejas me sirven 😄
>
> Gracias de verdad, sin vosotros esto no sale 💃

### Si alguien dice «no me aparece» o «dice que no existe»

Casi siempre es una de estas tres, por este orden:

1. **Cuenta distinta.** Abrió el enlace con otra cuenta de Google, o el móvil
   tiene varias. Que mire qué cuenta usa Play.
2. **No completó el paso 2.** Aceptó y cerró. Aceptar no instala nada: hay que
   volver a entrar y pulsar el botón de descarga.
3. **Lo abrió en el ordenador.** Funciona, pero la instalación hay que hacerla
   en el móvil.

**Nunca mandarles el APK por WhatsApp para arreglarlo**: eso no lo cuenta
Google, y además deja de ser la versión de Play.

### Recordatorio para el día 3

> ¿Qué tal con BailaNow? 🙌 Dos cosas rápidas:
> — Dime si **te llegó a instalar** o se te quedó a medias, que algunos me
> aparecen sin instalar.
> — Y cualquier cosa que hayas visto rara, por tonta que parezca.

### Recordatorio para el día 10

> Vamos por la recta final de la prueba 💪 Recordatorio: **no la desinstaléis
> todavía**, quedan unos días para que Google me deje publicarla. Y si me
> podéis decir en una línea qué es lo que más os ha gustado y lo que menos, me
> viene genial — es justo lo que Google me pide por escrito.

---

## Lista de control

- [ ] 16-18 personas comprometidas (no 12: margen para bajas)
- [ ] Todas con cuenta de Google, y apuntada cuál
- [ ] Grupo de Google creado y puesto en Play Console
- [ ] AAB subido a prueba cerrada
- [ ] Enlace de participación enviado
- [ ] Fecha de alta anotada **por persona**
- [ ] Grupo de WhatsApp para recoger comentarios, desde el día 1
- [ ] Documento con los comentarios, escrito sobre la marcha
- [ ] Día 14 con 12 o más dentro → resumen escrito → solicitar producción


---

## BailaNow NO sale buscando en Play, y eso es CORRECTO (31/12/2026)

Buscar «bailanow» en Play Store no la encuentra. **No es un fallo ni se la han
quitado**: una app en prueba cerrada no se puede buscar, y no va a poder hasta
que haya producción.

Comprobado contra la documentación viva de Google y contra las propias URLs,
no de memoria:

```
play.google.com/apps/testing/com.bailanow.app          -> 200  el enlace existe
play.google.com/store/apps/details?id=com.bailanow.app -> 404  la app no es publica
```

Y la página de ayuda de Play Console dice que aparecer en Google Play es lo que
distingue a la prueba **ABIERTA**: *«Crea una versión de prueba abierta para
hacer una prueba con un grupo amplio de usuarios y que aparezca en Google
Play»*. Las abiertas solo se habilitan **después** de tener producción, así que
no hay atajo.

**Ese 404 es la prueba de que está bien configurada.** La app existe solo para
las cuentas invitadas.

### El fallo que van a tener los testers, y es siempre el mismo

**Ese mismo 404 es lo que ve un tester que tiene Play abierto con OTRA cuenta
de Google.** La mayoría de móviles tiene varias. Cuando alguien diga «me sale
que no existe» o «no la encuentro», lo primero no es revisar la lista de
testers: es que Play está usando la cuenta equivocada.

Lo que hay que decirles, en este orden:

1. Abrir **el enlace**, nunca buscar «bailanow» en Play.
2. Comprobar que Play está con **la misma cuenta Gmail que recibió la
   invitación** (foto de perfil arriba a la derecha).
3. «Conviértete en probador» y, debajo, el enlace de descarga.
4. **Instalar de verdad.** Aceptar no cuenta para los 14 días.
5. No desinstalarla en 14 días seguidos.

### Un dato de plazos que no se ve venir

Google avisa de que **el enlace de prueba puede tardar varias horas en estar
disponible** tras publicar por primera vez, y lo mismo con cada cambio. Si un
tester entra justo después de una versión nueva y le sale raro, esperar antes
de tocar nada.

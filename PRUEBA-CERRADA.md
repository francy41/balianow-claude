# Prueba cerrada: 12 testers, 14 días — el guion completo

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

## Mensaje listo para mandar a los testers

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

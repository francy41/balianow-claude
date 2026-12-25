# Match en el local + economía de puntos — especificación

> **Estado: construido y aplicado en producción el 25/12/2026.** Las tres
> decisiones marcadas abajo están tomadas (se eligió en los tres casos la
> opción recomendada) y el código está en `supabase/match-puntos-y-pantalla.sql`,
> `src/lib/matchPuntos.ts`, `src/pages/PantallaLocalPage.tsx`,
> `src/components/PuntosMatchPanel.tsx` y `src/components/BarraEscanerPanel.tsx`.
> Este documento se conserva porque explica **por qué** está hecho así.
>
> Lo único que falta: la recarga con tarjeta (Edge Function
> `create-points-checkout` + rama en el webhook de Stripe). En barra y con vale
> ya funciona.

---

## 0. El caso de uso, en una frase

Has bailado toda la noche con alguien, te da vergüenza pedirle el Instagram, y te
vas sin saber cómo se llama. BailaNow resuelve eso **solo para la gente que estaba
en ese local esa noche**, y solo si el interés es mutuo.

Eso tiene dos consecuencias que mandan sobre todo lo demás:

1. **No es Tinder.** Tinder es un catálogo global y anónimo. Aquí la lista de
   candidatos es "quién estuvo físicamente a tu lado hace dos horas". Eso es
   infinitamente más sensible: es el historial de ubicación de personas reales.
2. **El fallo no es un bug, es un acosador.** Si alguien se cuela en la lista sin
   haber estado, no has perdido datos: has puesto a una persona en contacto con
   alguien que la estaba buscando. Por eso todas las reglas viven en el RLS de
   Postgres y ninguna en el cliente.

La buena noticia: **esto ya está construido** (`venue_checkins`, `partner_likes`,
`messages`, `user_blocks`, `presencia_valida`, `hay_match`, `quien_estuvo`…). Lo
que falta es el QR de entrada, la pantalla del DJ y la economía de puntos.

---

## 1. DECISIÓN 1 — cobrar solo a los hombres es ilegal en España

Lo pides así: los hombres necesitan puntos para dar like y para seguir
conversando; las mujeres no tienen ninguna restricción.

**Eso es discriminación directa por razón de sexo en el acceso a un servicio.**
No es una interpretación forzada: la Directiva 2004/113/CE prohíbe expresamente
tratar distinto por sexo en el suministro de bienes y servicios, y la Ley 15/2022
de igualdad de trato lo recoge en España. Es el mismo motivo por el que las
"noches de chicas gratis" han terminado en sanción y en prensa. Con un producto
que además guarda ubicación de personas, es el titular que menos te conviene.

### La alternativa que consigue exactamente lo mismo

Lo que de verdad quieres frenar no es "que los hombres hablen". Es **el
escopetazo**: la persona que entra y da like a cuarenta perfiles sin mirar. Pues
cobra eso, que es conducta, no sexo:

| Acción | Coste |
|---|---|
| Like a alguien que **ya te dio like** (cerrar un match) | **0 puntos** — gratis siempre |
| Primer like del día | 0 puntos (franquicia diaria) |
| Likes 2.º a 5.º del día | 1 punto |
| Like 6.º en adelante **en la misma noche** | 3 puntos, subiendo |
| Abrir conversación nueva tras match | 0 puntos |
| Mensaje a partir del nº 30 en una conversación | 1 punto cada 10 mensajes |

Resultado práctico: **quien busca a la persona concreta con la que bailó no paga
nunca**. Quien dispara a todo lo que se mueve, paga. Y paga igual sea hombre o
mujer. Estadísticamente los que pagarán serán sobre todo hombres — pero porque es
lo que hacen, no porque la regla lo diga. Eso es defendible; lo otro no.

**Además es mejor producto**: la regla por género castiga al hombre tímido que da
dos likes, que es justo tu caso de uso, y deja barra libre a una mujer que hiciese
spam.

> Si aun así quieres la regla por género, se implementa con un interruptor en
> `site_config` (`puntos_exentos_genero`) y queda cambiable sin tocar código. Pero
> que conste por escrito que te lo he desaconsejado.

---

## 2. DECISIÓN 2 — la pantalla del DJ puede sacar a alguien del armario

"Hay un nuevo match, un aplauso" funciona de maravilla… hasta la noche en que
sale en pantalla el nombre de alguien que ha ido con su pareja, o de dos personas
del mismo sexo en un sitio donde no les apetece anunciarlo, o de una persona a la
que su ex está buscando.

**Regla: la pantalla nunca muestra identidad sin consentimiento explícito de las
dos partes, pedido en ese momento.**

Tres niveles, configurables por local:

1. **Anónimo (por defecto).** "💃 ¡MATCH! Alguien acaba de encontrarse." + contador
   de la noche. Cero datos. El aplauso funciona igual.
2. **Nombres de pila.** Solo si **ambos** pulsan "Sí, que se vea" en los 60 s
   siguientes al match. Si uno no contesta, se queda en anónimo.
3. **Con foto.** Mismo doble consentimiento, y además caduca: la tarjeta
   desaparece de la pantalla a los 30 s y no se puede recuperar.

Y un **botón de pánico**: cualquiera de los dos puede retirar su match de la
pantalla desde el móvil al instante.

---

## 3. DECISIÓN 3 — tu tabla de puntos premia pagar en vez de consumir

Tal y como la has descrito:

- Cerveza → 5 puntos · Copa → 10 puntos · Botella → 30 puntos
- Recarga de 10 € → "x" puntos

Si una cerveza son ~5 € y das 5 puntos, el bar paga **1 punto por euro**. Si una
botella son ~90 € y das 30 puntos, son **0,33 puntos por euro**: cuanto más gasta
el cliente, peor le sale. Y si una recarga de 10 € diese 100 puntos, pagar con
tarjeta sería **10 veces mejor negocio** que consumir en la barra — justo lo
contrario de lo que quieres, que es que la gente consuma.

### Tarifa propuesta (coherente y con el incentivo en el sitio correcto)

**Consumir en el local siempre renta más que recargar.** Esa es la regla.

| Origen | Puntos |
|---|---|
| Consumición en el local | **2 puntos por cada euro** |
| Recarga con tarjeta | **1 punto por euro** |

Lo que da, con precios típicos:

| Consumición | Precio | Puntos |
|---|---|---|
| Cerveza | 5 € | 10 |
| Copa | 10 € | 20 |
| Botella | 90 € | 180 |

| Recarga | Puntos | |
|---|---|---|
| 10 € | 100 | |
| 20 € | 220 | +10 % |
| 50 € | 600 | +20 % |

Con la tarifa de likes de arriba, 100 puntos son muchísimas noches para un uso
normal. Eso es deliberado: **el que paga tiene que ser el que abusa**, no el
usuario corriente, o la app se percibe como una trampa y se desinstala.

### Dos reglas que no son opcionales

- **Los puntos NO son dinero y no se mezclan con `wallet_balance`.** Tabla
  aparte. Si se pudieran convertir en euros o retirar, estarías emitiendo dinero
  electrónico y eso lo regula el Banco de España.
- **Los puntos comprados con dinero caducan como mínimo a los 12 meses**, nunca
  esa misma noche, y hay que poder reembolsarlos sin usar: es una compra
  anticipada y el derecho de desistimiento aplica. Los puntos **regalados** por
  consumición sí pueden caducar al final de la noche.

---

## 4. La pregunta que me haces: el código de un solo uso en la factura

Me preguntas cómo hacer que el código de barras de la factura valga **una sola
vez**. Te doy las tres formas, de mejor a peor, y por qué.

### ❌ Por qué la factura con código impreso es la peor opción

Un código impreso en papel es un billete al portador. Problemas que no se
arreglan con criptografía:

- La factura se queda en la mesa. El siguiente que se sienta la coge.
- Se fotografía y se manda por WhatsApp. Si la foto llega antes que tú al móvil,
  los puntos son de otro.
- Las cuentas de grupo: una factura de 300 €, ocho personas, un solo código.
- El TPV del local (Glop, Camarero10, Revo, Ágora…) tendría que imprimir algo que
  le dé BailaNow. Integrar ocho TPV distintos es un proyecto, no una tarde.

### ✅ Opción A — RECOMENDADA: el camarero escanea al cliente, no al revés

**Le das la vuelta al flujo.** Nada impreso, nada que se pueda copiar.

1. El cliente abre BailaNow → **"Recargar en barra"** → el móvil muestra un QR.
2. Ese QR **cambia cada 30 segundos**. Codifica `usuario + local + nonce + firma`,
   como una tarjeta de embarque. Una captura de pantalla caduca sola.
3. El camarero abre **BailaNow Barra** (la app del local, con su cuenta
   nominal), escanea, teclea el importe de la consumición y confirma.
4. El servidor comprueba: el QR no ha caducado, no se ha usado, el cliente tiene
   presencia válida en ESE local ahora mismo, y el camarero trabaja ahí. Acredita
   los puntos y lo registra.

Ventajas: no hay nada que robar, no toca el TPV, funciona desde la primera noche
y **cada recarga queda firmada por un camarero concreto**.

> El riesgo aquí no es el cliente: es el camarero que le regala 500 puntos a sus
> amigos cada noche. Por eso la cuenta es nominal, hay tope por camarero y turno,
> y el dueño ve un informe diario. Sin esto, el sistema se vacía por dentro en
> dos semanas.

### 🟡 Opción B — vales de un solo uso, si el local quiere papel

Para locales que insistan en el papel, o para promociones.

1. El local genera desde su panel un lote de vales (p. ej. 200 de 10 puntos).
2. Cada vale es un **token aleatorio de 128 bits**. En la base de datos se guarda
   solo su **hash**, nunca el código: si alguien se lleva la tabla, no se lleva
   los vales.
3. Se imprimen como pegatinas, o el TPV los imprime al pie de la factura.
4. Al canjear:
   - El canje es **un solo `UPDATE ... WHERE estado = 'sin_usar'`**. Lo que
     decide no es leer y luego escribir — eso se puede ganar por carrera con dos
     móviles a la vez— sino **cuántas filas ha afectado**: 1 = tuyo, 0 = ya estaba
     usado. Atómico, sin posibilidad de doble canje.
   - El vale **solo vale en ese local** y **solo con presencia válida esa noche**.
     La foto por WhatsApp a un amigo que está en casa no sirve de nada.
   - **Caduca en 3 horas** desde que se emite. El papel de ayer no vale hoy.
   - Tope de vales por persona y noche.

Con esas cuatro restricciones, el papel robado de la mesa solo lo puede usar
alguien que ya está dentro del local esa noche. El daño queda acotado a una
consumición.

### 🔵 Opción C — integración con el TPV (a futuro)

Lo ideal: el TPV avisa a BailaNow por webhook al cerrar la cuenta, con el importe
y el identificador de mesa; el cliente lo reclama desde la app. Cero fricción.
Requiere integrar cada TPV uno a uno. **Para la fase 1, no.**

### Recomendación

**Opción A como estándar** y **Opción B para quien quiera papel**. La A se puede
tener funcionando para el primer local sin hablar con ningún fabricante de TPV.

---

## 5. Protecciones que no se negocian

Todo esto vive en el RLS de Postgres, igual que el módulo actual.

| Riesgo | Defensa |
|---|---|
| Entrar en la lista sin haber ido | Presencia verificada por QR de la puerta o a mano por el local |
| Ver quién estuvo sin haber estado | Reciprocidad: solo ve la lista quien también está en ella |
| Perfil falso para acosar | Foto obligatoria + presencia verificada + `solo_verificados` por defecto |
| Hablar sin match | `messages` ya exige like mutuo y ausencia de bloqueo |
| Crear 20 cuentas | Un dispositivo solo puede tener una presencia activa por local y noche |
| Insistir tras un "no" | El bloqueo corta en los dos sentidos y es irreversible esa noche |
| Camarero que regala puntos | Cuenta nominal, tope por turno, informe diario al dueño |
| Rastrear a alguien por sus salidas | La presencia caduca a las 12 h y se borra a los 7 días |
| Menores | Verificación de edad en la puerta, igual que la entrada física |

**Y una que falta y hay que añadir:** hoy la presencia la marca el propio usuario.
Para el QR de la puerta, la presencia debe nacer **ya verificada** cuando el
escaneo lo hace el personal del local. Es la diferencia entre "digo que estoy" y
"el local confirma que estoy".

---

## 6. Esquema propuesto (resumen)

Tablas nuevas:

- `match_puntos` — saldo por usuario. Separado de `wallet_balance`.
- `match_puntos_mov` — libro mayor: cada suma y cada resta, con motivo. Append-only.
- `local_personal` — quién puede escanear en cada local, con su tope por turno.
- `recarga_qr` — los QR rotatorios del cliente (nonce, caducidad, usado).
- `vales_local` — los vales de papel (hash, puntos, local, caducidad, estado).
- `match_eventos` — matches de la noche para la pantalla del DJ, con el
  consentimiento de cada parte y su caducidad.
- `tarifa_puntos` — el precio de cada acción, editable desde el panel. **Nunca
  en el código del cliente**, por lo mismo que los precios de pago: el navegador
  dice qué hace, el servidor dice cuánto cuesta.

Funciones (todas `security definer`, todas comprueban por dentro):

`abrir_qr_recarga()`, `canjear_qr_recarga(qr, importe)`, `canjear_vale(codigo)`,
`gastar_puntos(accion, destino)`, `dar_like(destino)`, `consentir_pantalla(match)`,
`matches_para_pantalla(local)`.

---

## 7. Orden de construcción sugerido

1. **Puntos y libro mayor** — sin esto no hay nada que gastar.
2. **QR rotatorio + app de barra** (Opción A) — es la que desbloquea el negocio.
3. **Tarifa de likes** conectada al módulo de match que ya existe.
4. **Pantalla del DJ** con consentimiento doble.
5. **Vales de papel** (Opción B) solo si algún local lo pide.
6. **Integración TPV** — fase 2, cuando haya varios locales.

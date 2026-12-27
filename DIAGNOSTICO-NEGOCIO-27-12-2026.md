# BailaNow · Diagnóstico de negocio y matriz de prioridades
**27/12/2026** — Entregables 1, 2 y 3 del plan maestro empresarial.

Todo lo que sigue está medido contra la base de datos de producción, no
estimado. Donde no hay dato, se dice.

---

## 1. El diagnóstico en una línea

> **BailaNow tiene 20 modelos de negocio empezados y 0 € facturados. El cuello
> de botella no es el producto: es que no hay oferta ni clientes todavía.**

### Los números reales de hoy

| Operación | Filas |
|---|---|
| Transacciones | **0** |
| Suscripciones | **0** |
| Entradas vendidas | **0** |
| Reservas de local | **0** |
| Donaciones | **0** |
| Contrataciones de artista | **0** |
| Escrows | **0** |
| Retiros | **0** |
| Pedidos de servicio | 1 |
| Reservas de clase | 1 |

| Oferta y demanda | Cantidad |
|---|---|
| Perfiles registrados | **18** |
| Locales en el catálogo | 139 |
| …de ellos **reclamados por su dueño** | **1** |
| Eventos futuros | **6** |
| Partners de ciudad | **1** |
| Suscriptores de newsletter | **0** |
| Campañas publicitarias activas | **0** |

**Nunca se ha completado un solo cobro de extremo a extremo.** Eso no es un
fallo: es el punto de partida real, y cualquier plan que no parta de ahí
construye sobre una suposición.

### Lo que esto significa, dicho sin rodeos

La plataforma técnica está **muy por delante** del negocio. Hay código de
calidad para marketplace, entradas, escrow, reparto de ingresos a creadores,
puntos, TV, afiliados y partners — y **ninguno tiene todavía un cliente que lo
use**. El riesgo no es técnico, es construir el modelo 21 antes de validar el
primero.

Dos datos lo resumen: **1 de 139 locales ha reclamado su ficha**, y **6 eventos
futuros**. Un portal de eventos con 6 eventos no tiene nada que vender, por
bien hecho que esté el carrito.

---

## 2. Lo que BLOQUEA cobrar hoy

Esto es lo primero, porque sin ello los 20 modelos valen lo mismo: cero.

| Bloqueo | Estado | Quién lo resuelve |
|---|---|---|
| **No se puede facturar** | **No existe ninguna tabla de facturas, ni numeración, ni IVA.** En España no se puede cobrar a un profesional sin factura | Decisión tuya + integración (yo) |
| Cobro con tarjeta nunca probado | El código de Stripe está bien y lee el precio del servidor, pero **no se ha hecho ni una compra de prueba** | Tú (tarjeta de test) + yo |
| `PAYPAL_ENV` | Sin `production`, las donaciones van al **sandbox**: dinero de mentira | Tú (panel de Supabase) |
| Textos legales | Existen, **sin revisión jurídica** | Abogado (no yo) |
| Dinero de terceros | Vender entradas significa **cobrar por cuenta del organizador**. Eso tiene obligaciones (liquidaciones, DAC7, servicios de pago) | Asesoría antes de desarrollar |

**El de facturación es el que de verdad corta.** Cobrar 9 € sin emitir factura
es un problema con Hacienda, no un detalle. Y afecta a *todos* los modelos.

---

## 3. Matriz de prioridades de los 20 modelos

Ingresos = potencial · Coste = esfuerzo de desarrollo restante · Tiempo = hasta
el primer euro · Legal = riesgo regulatorio.

| # | Modelo | Ingresos | Coste | Tiempo | Legal | Ya construido | Veredicto |
|---|---|---|---|---|---|---|---|
| 5 | **Eventos destacados** | Medio | **Muy bajo** | **Días** | **Bajo** | Patrocinadores y destacados ya existen | 🟢 **EMPEZAR AQUÍ** |
| 15 | **Perfiles premium / verificados** | Medio | **Muy bajo** | **Días** | Bajo | Planes y cobro ya montados | 🟢 **EMPEZAR AQUÍ** |
| 4 | Suscripciones profesionales | **Alto** (recurrente) | Bajo | Semanas | Medio (factura) | `plan_prices`, Stripe, webhook | 🟢 Segundo |
| 6 | Publicidad y patrocinios | Medio | Bajo | Semanas | Bajo | Servida desde el servidor desde hoy | 🟡 Falta inventario |
| 16 | Partners por ciudad | Medio | Medio | Semanas | Medio | Panel y comisiones existen | 🟡 Depende de personas |
| 3 | **Venta de entradas** | **El más alto** | **Alto** | Meses | **El más alto** | Tablas sí, flujo no | 🔴 No todavía |
| 7 | Marketplace productos | Alto | Alto | Meses | Alto (envíos, desistimiento) | Carrito y escrow | 🔴 No todavía |
| 8 | Reservas de clases | Medio | Medio | Semanas | Medio | `class_offerings`, `class_bookings` | 🟡 Falta oferta |
| 11 | Contratación de artistas | Medio | Medio | Meses | Medio | `contracts` vacía, `create-checkout` retirada | 🔴 No todavía |
| 12 | BailaNow TV | Medio | **Ya hecho** | Bloqueado | **Alto (derechos musicales)** | Todo, menos 2 secretos | 🟡 Desbloquear |
| 14 | Formación online | Alto | Medio | Meses | Medio | `courses`, TV | 🟡 Tras TV |
| 9 | SaaS para academias | **Alto** (recurrente) | **Muy alto** | Meses | Medio | Casi nada | 🔴 Fase 5 |
| 10 | Reservas de locales | Medio | Medio | Meses | Medio | `reservations` vacía | 🔴 Fase 4 |
| 17 | Newsletter | Bajo | Bajo | Semanas | Bajo | Tabla, **0 suscriptores** | 🟡 Captar antes |
| 18 | Servicios de marketing | Medio | **Ninguno** | **Inmediato** | Bajo | No necesita plataforma | 🟢 **Caja rápida** |
| 19 | Patrocinios grandes | Alto | Bajo | Meses | Bajo | Falta audiencia | 🔴 Sin tráfico, no hay |
| 13 | Viajes | Bajo | Alto | Meses | **Muy alto (agencia)** | Nada | 🔴 Descartar por ahora |
| 20 | Datos e informes | Bajo | Medio | Meses | Alto (RGPD) | Nada | 🔴 Sin datos, no hay |
| 21 | Licencias a terceros | Medio | Alto | Años | Medio | Nada | 🔴 Fase 5 |
| 22 | Afiliación | Bajo | Bajo | Semanas | Bajo | `affiliate_referrals` | 🟡 Sin nada que vender |

---

## 4. Recomendación: el modelo inicial

**Ninguno de los 20 es el primer paso. El primer paso es conseguir oferta.**

Con 6 eventos futuros y 1 local reclamado de 139, cualquier modelo de ingresos
fracasa por falta de inventario, no por falta de código. Vender «evento
destacado» cuando hay 6 eventos no tiene comprador.

### El orden que recomiendo

**Paso 0 · Oferta (semanas 1-4, sin escribir código).** Conseguir que 20-30
locales reclamen su ficha y que haya 50+ eventos futuros. Las herramientas ya
están hechas y sin usar: las invitaciones a reclamar perfil están en el
Superadmin, y el correo **ya sale** desde `hola@bailanow.com`. Este paso es
comercial, no técnico, y es el que más valor crea.

**Paso 1 · Facturación (en paralelo, yo).** Sin esto no se puede cobrar
legalmente a un profesional. Es el único desarrollo que recomiendo empezar ya.

**Paso 2 · Primer euro: eventos destacados + perfil premium.** Son los dos de
menor coste, menor riesgo legal y menor tiempo hasta cobrar, y **la
infraestructura ya existe**: `plan_prices`, Stripe, el webhook y los destacados
del Home. Falta conectar y probar con una tarjeta de test.

**Paso 3 · Suscripciones profesionales.** Es el ingreso recurrente, que es lo
que convierte esto en empresa. Pero recurrente solo funciona si el profesional
recibe valor cada mes — y hoy ese valor es visibilidad, que depende del Paso 0.

**Lo que NO haría ahora**: entradas y marketplace. Son los de mayor potencial y
también los que obligan a **manejar dinero de terceros**, con liquidaciones,
reembolsos, DAC7 y obligaciones de servicios de pago. Hacerlos mal es un
problema serio; hacerlos bien son meses. Primero hay que tener organizadores.

### Una advertencia sobre los precios actuales

`/subscripciones` y `/membresias` venden productos que **se solapan**: Básico
9 € contra Individual 10 €, Estándar 20 € contra Familiar 22 €. Hoy da igual
porque no hay clientes; el día que los haya, confunde a quien compra y obliga a
migrar suscripciones vivas. **Conviene unificarlo antes del primer cliente, no
después.**

---

## 5. Lo que ya está hecho y es aprovechable

Para que el plan no suene a empezar de cero. Esto existe, funciona y está
probado:

- **El precio nunca viaja del cliente.** Las cuatro funciones de cobro leen el
  precio de la base de datos con la clave de servicio.
- **El webhook de Stripe** gestiona altas, renovaciones y bajas por
  `client_reference_id`, y es idempotente.
- **Comisiones configurables** (15 % general, 20 % cursos, 10 % propinas).
- **Reparto de ingresos a creadores** por minutos vistos, con cierre de periodo
  congelado.
- **Publicidad servida desde el servidor** con vale de un solo uso (desde hoy).
- **Registro de auditoría** sobre 16 tablas (desde hoy).
- **161 claves foráneas** e integridad referencial (desde hoy).
- **SEO**: 272 URLs, prerenderizado, JSON-LD, canonical.
- **RLS en 134 de 134 tablas**, 343 políticas.

---

## 6. Lo que no entrego aquí, y por qué

El plan pide 13 entregables. Entrego los tres primeros porque son los que se
pueden fundamentar en datos. Los demás **dependen de decisiones que no son
mías**:

- **Plan financiero con escenarios** (entregable 9): necesita precios validados
  y coste de adquisición real. Hoy serían números inventados, y el propio plan
  prohíbe inventar resultados.
- **Plan legal** (entregable 11): el propio documento dice que no se redacten
  textos legales como validación jurídica. **No lo haré**: necesitas un abogado
  para facturación, dinero de terceros y licencias musicales.
- **Investigación de palabras clave con volúmenes**: no tengo acceso a una
  herramienta de volúmenes, y el plan prohíbe inventarlos.
- **Validación de mercado** (Fase 1): son entrevistas con organizadores y
  academias. Eso lo haces tú, y es lo que más determina todo lo demás.

---

## 7. Lo siguiente, concretamente

Mi recomendación para que yo siga mientras tú haces el Paso 0:

1. **Sistema de facturación** — tablas, numeración correlativa, IVA, PDF y
   enganche al webhook de Stripe. Es el único bloqueo legal para cobrar.
2. **Unificar los planes** de `/subscripciones` y `/membresias` antes de que
   haya un cliente al que migrar.
3. **Compra de prueba de extremo a extremo** con tarjeta de test, comprobando
   que `subscriptions` pasa de `pending` a `active`. Hasta hacerlo, **no se
   puede afirmar que BailaNow cobra**.

Y lo que te toca a ti y vale más que cualquier módulo: **conseguir los primeros
30 locales y 50 eventos**. Sin eso, lo demás es infraestructura esperando.

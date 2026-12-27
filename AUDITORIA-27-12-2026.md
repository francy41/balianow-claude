# Auditoría técnica de BailaNow — 27/12/2026

Diagnóstico previo pedido en las instrucciones maestras. **No se ha modificado
nada para escribirlo.** Todo lo que se afirma aquí está comprobado contra la
base de datos o contra el código; lo que no se ha podido comprobar se dice.

---

## 0. Resumen en una página

BailaNow **no es un proyecto a medio hacer con agujeros por todas partes**. Es
una plataforma grande (134 tablas, 72 rutas, 45 secciones de administración) con
una capa de seguridad sorprendentemente sólida y un problema distinto y
recurrente: **piezas terminadas que no están enchufadas**, y **afirmaciones en la
documentación que no se correspondían con el código**.

El patrón se ha repetido seis veces en las últimas 48 horas y es el hallazgo
central de esta auditoría:

| Caso | La pieza | Lo que fallaba |
|---|---|---|
| Donaciones | Botón en toda la web | Las dos funciones nunca se desplegaron → 404 |
| Bandeja social | 3 Edge Functions | Consultaban columnas inexistentes; el error salía como dato normal |
| `transactions` | Webhook de Stripe | La tabla no admitía las columnas que le mandaban; 0 filas contables |
| Avatar 3D | MediaPipe→Kalidokit→VRM | Nadie pasaba nunca el modelo |
| «En directo» | `/live` completo | El Home no lo nombraba |
| Planes 9/20/50 € | Cobro por Stripe | Ningún camino del código les daba acceso |

**Nada de esto se detecta leyendo el código**: cada pieza, mirada por separado,
parece correcta. Se detecta ejecutándola o cruzando dos fuentes.

**Prioridad absoluta**: nada de lo pendiente bloquea tanto como los **secretos
que faltan**, porque sin ellos hay módulos enteros que no pueden funcionar por
mucho código que se escriba.

---

## 1. Lo que está MEJOR de lo que cabría esperar

Conviene decirlo primero, porque condiciona el plan: **no hay que rehacer la
seguridad, hay que terminarla.**

| Comprobación | Resultado |
|---|---|
| Tablas en `public` | **134** |
| Tablas **sin RLS** | **0** |
| Políticas RLS | **343** |
| Rutas definidas | **72** |
| Enlaces internos distintos (literales) | **157** |
| Enlaces internos **rotos** | **0** |
| Secciones del Superadmin | **45** |

- **RLS al 100 %.** No hay una sola tabla sin RLS activo. Las 10 que el linter
  marca con «RLS sin políticas» son deliberadas: solo clave de servicio.
- **Cero enlaces rotos** entre los 157 destinos literales y las 72 rutas.
  *Salvedad honesta*: esto cubre enlaces escritos como texto; los construidos
  con plantilla (`` `/venues/${id}` ``) no entran en la comprobación estática.
- **El precio nunca viaja del cliente.** Ya está cerrado en las cuatro funciones
  de cobro.
- Las 3 vistas `security definer` que marca el linter son **falsos positivos
  comprobados**, no deuda.

---

## 2. Arquitectura de datos — el modelo YA existe, la integridad no

De las 26 entidades conceptuales del documento, **15 existen con ese nombre** y
la mayoría del resto **existe con otro**, que es lo correcto según la propia
instrucción de no duplicar:

| Entidad pedida | Dónde está realmente |
|---|---|
| djs, dancers, teachers | `artists.type` ∈ {band, dancer, dj, instructor, singer} |
| classes | `class_offerings` + `class_bookings` + `class_reviews` |
| products | `venue_products` |
| services | `services`, `platform_services`, `promo_services`, `service_orders` |
| videos | `tv_titles`, `tv_lessons` |
| payments | `transactions` (+ `paypal_order_breakdown`) |
| advertisements | `video_ads` |
| tickets | `tickets`, `live_tickets` |

**Faltan de verdad, sin equivalente**: `academies`, `organizers`,
`marketplace_categories`.

### El problema real: integridad referencial

- **119 claves foráneas** en total.
- **59 tablas de 134 no tienen NI UNA.**

Eso es casi la mitad del esquema sin integridad declarada. No es cosmético: sin
FK, borrar una fila deja huérfanas las que la referenciaban, y nada lo impide.
Es la causa estructural de la familia de fallos «la columna no existe / la fila
no existe y el error se traga».

### Contenido real hoy

| | Filas |
|---|---|
| Locales | 139 |
| Eventos | 66 |
| Artistas | 52 |
| Ciudades | 23 |
| Estilos de baile | 17 |
| Servicios | 13 |
| Clases | 6 |
| Suscripciones | **0** |
| `audit_logs` | **0** |

**`audit_logs` existe y está vacía**: hay tabla de auditoría, no hay sistema de
auditoría. El punto 10 del documento (registrar quién modifica qué) **no está
implementado**.

---

## 3. Roles — el enum va muy por delante del uso

- El enum `user_role` tiene **20 valores**: user, artist, business, admin,
  dancer, dj, promoter, superadmin, venue, instructor, partner, band, musician,
  animador, singer, organizer, vendor, moderator, support, assistant.
- En `profiles.role` solo se usan **9**: admin, artist, business, dancer, dj,
  promoter, superadmin, user, venue.
- **`user_roles` no tiene ni una fila con `partner`**. La identidad de partner
  vive en la tabla `partners`, no en el rol.

Consecuencia práctica: los paneles por rol que pide el documento (organizador,
propietario de local, profesor, academia, vendedor) **no tienen rol que los
active**. No es que falte el panel: falta decidir cómo se asigna el rol.

*Nota de coherencia detectada hoy*: la exclusión de anuncios que se añadió esta
mañana comprueba `profiles.role = 'partner'`, mientras que el cliente
comprobaba `user_roles`. Hoy ninguna de las dos encuentra nada, así que no hay
diferencia observable, pero las dos fuentes deberían unificarse.

---

## 4. Seguridad — lo que queda abierto

Todo lo grave encontrado en esta sesión está **cerrado y probado**. Lo que sigue
en pie:

| Aviso | Estado real |
|---|---|
| `auth_leaked_password_protection` | **Pendiente.** No se puede por SQL: panel de Supabase → Authentication → Password |
| 3 vistas `security definer` | Falsos positivos comprobados. **No tocar** |
| 10 tablas «RLS sin políticas» | Deliberado: solo clave de servicio |
| 82 funciones ejecutables por `anon` | El número no es el dato. El cruce peligroso (escribe **y** no comprueba al llamante) está revisado y cerrado |

**Riesgo abierto que no es un aviso de linter**: contar impresiones de anuncios
desde el cliente sigue siendo aproximado para visitantes **sin sesión**. Está
acotado por topes, pero la solución real exige decidir si una impresión anónima
cuenta para facturar. **Decidir antes de vender la primera campaña.**

---

## 5. Lo que NO puede funcionar hoy, haga lo que haga el código

Esto es lo que más bloquea, y nada de ello se arregla programando:

| Módulo | Qué falta | Dónde se pone |
|---|---|---|
| **App en Google Play** | `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` | Secretos de GitHub. El keystore debe nacer en tu PC |
| **BailaNow TV (subir vídeo)** | `CF_ACCOUNT_ID`, `CF_STREAM_TOKEN` | Supabase. Sin ellos responde 503 |
| **Bandeja social** | `GHL_WEBHOOK_SECRET`, `META_APP_SECRET`, `META_VERIFY_TOKEN` + tokens reales | Supabase + cuentas de Meta/GoHighLevel |
| **Traducción** | `DEEPL_API_KEY` o `GOOGLE_TRANSLATE_KEY` | Supabase. Sin ellos devuelve el original |
| **Donaciones PayPal** | `PAYPAL_ENV = production` | Supabase. **Sin esto el dinero es de mentira (sandbox)** |
| **Avatar 3D** | Un `.vrm` con licencia comercial | Encargarlo o comprarlo. Hoy usa un modelo de muestra ajeno |
| **Indexación en Google** | Alta en Search Console | Tu cuenta de Google |

---

## 6. Carencias funcionales frente al documento

Ordenadas por lo que cuesta y lo que aporta:

1. **Sistema de publicación (punto 10).** No existe el flujo
   draft→pending→approved→published→rejected→suspended→archived de forma
   homogénea. Hay `status` en varias tablas, cada una con sus valores.
2. **Auditoría (punto 8.30).** Tabla vacía, sin escritores.
3. **Buscador global (punto 11).** Hay buscadores por sección; no hay uno que
   cruce los diez tipos de contenido.
4. **Paneles por rol (punto 7).** Faltan los roles que los activarían, antes que
   los paneles.
5. **Integridad referencial.** 59 tablas sin FK.
6. **Páginas SEO por ciudad+estilo** (`/eventos/bachata-madrid`). Hoy hay 272
   URLs en el sitemap y prerenderizado; falta esta familia combinada.
7. **Secciones de administración que el documento pide y no están por nombre**:
   SEO, Auditoría, Notificaciones, Entradas, Estilos de baile.

---

## 7. Lo que esta auditoría NO ha podido comprobar

Importante para no dar por bueno lo que no se ha visto:

- **Las 12 pruebas de extremo a extremo del punto 16 no se han ejecutado.** El
  contenedor donde trabajo **no tiene salida de red hacia `bailanow.com` ni
  hacia `*.supabase.co`** (403 del proxy, comprobado). Puedo probar la base de
  datos directamente y la interfaz contra un build local sin datos, pero no el
  recorrido completo con datos reales en un navegador.
- **Responsive en móvil y tablet**: no verificado en dispositivos reales.
- **Que los formularios guarden**: no verificado de extremo a extremo.
- **Enlaces construidos con plantilla**: fuera de la comprobación estática.

Para cubrir esto hace falta una sesión con acceso a producción, o que tú ejecutes
el recorrido y me digas dónde se rompe.

---

## 8. Plan de ejecución por prioridades

**Fase 0 — Desbloquear (tú, sin código).** Los secretos de la sección 5. Sin
esto hay cuatro módulos que no pueden probarse. Es lo que más valor libera por
tiempo invertido.

**Fase 1 — Integridad y auditoría (yo).** Claves foráneas en las 59 tablas que
no tienen, por grupos y comprobando antes que no haya huérfanos; y escritores
reales para `audit_logs`. Es la base que evita que se repita el patrón de los
seis casos de la portada.

**Fase 2 — Estados de publicación (yo).** Unificar el ciclo de vida del
contenido y que lo pendiente no se vea en público.

**Fase 3 — Roles y paneles (decisión tuya + yo).** Primero decidir cómo se
asigna cada rol; después los paneles.

**Fase 4 — Buscador global (yo).**

**Fase 5 — SEO por ciudad y estilo (yo).** Solo donde haya contenido real: una
página vacía indexada perjudica.

**Fase 6 — Pruebas de extremo a extremo.** Requiere acceso a producción.

Cada fase: digo antes qué toco, qué tablas y qué riesgo; y después ejecuto las
pruebas y documento lo que funciona y lo que no.

---

## 9. Recomendación

**Empezar por la Fase 0 hoy mismo**, y en paralelo dejarme la **Fase 1**. No
recomiendo tocar el Home ni el diseño: están bien y el documento también pide no
rediseñar lo que funciona. El problema de BailaNow no es cómo se ve, es que hay
piezas terminadas que nadie ha enchufado — y eso se arregla con integridad,
auditoría y pruebas, no con pantallas nuevas.

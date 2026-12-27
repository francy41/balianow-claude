# Auditoría de seguridad y SEO — 27/12/2026

Diagnóstico de los dos protocolos maestros (ciberseguridad y SEO), hecho antes
de implementar, como los dos piden. Todo lo que se afirma está comprobado
ejecutando algo. Lo que no se ha podido comprobar se dice.

Complementa a `AUDITORIA-27-12-2026.md` (arquitectura), cuya Fase 1 —
integridad referencial — ya está aplicada.

---

# PARTE A · SEGURIDAD

## A.0 Veredicto

**No hay que construir la seguridad de BailaNow: ya existe y es buena. Hay que
terminarla y hacerla visible.** El protocolo pide 25 bloques; la mayor parte
del trabajo duro está hecho y probado. Lo que falta son **tres cosas concretas
y una ausente del todo**.

Y hay un resultado que conviene decir alto, porque es el riesgo que más
destruye un proyecto y aquí **no se ha materializado**:

> **Ninguna clave de servicio ha estado nunca en el repositorio.** Comprobado
> decodificando todos los JWT del historial completo de git: el único que ha
> existido es `"role":"anon"`, que es pública por diseño y viaja en el paquete
> del navegador. La única mención a `service_role` en el frontend es un
> comentario explicando por qué no está ahí.

## A.1 Lo que ya está hecho y probado

| Control que pide el protocolo | Estado |
|---|---|
| RLS en todas las tablas expuestas | **134 de 134.** 343 políticas |
| Políticas UPDATE/DELETE abiertas | **0** |
| `SECURITY DEFINER` con `search_path` fijo | Hecho y verificado |
| Restringir EXECUTE en funciones sensibles | Hecho (`from public, anon, authenticated`) |
| El precio nunca lo pone el cliente | Hecho en las 4 funciones de cobro |
| Idempotencia en operaciones financieras | Hecho (índice único + 23505 detectado) |
| Webhooks verificados por firma | Hecho (HMAC de Meta, secreto en tiempo constante) |
| URLs firmadas con caducidad | Hecho (`tv-playback`, `choreo-moves`) |
| Rate limiting | Hecho (`limitar_ritmo`, y en `translate` tras la auditoría) |
| Escapado de salida en correos | Hecho (`esc`/`escTexto`) |
| No confiar en `verify_jwt` | Hecho: el usuario se comprueba dentro de la función |
| Integridad referencial | **Hecho hoy**: 161 claves foráneas, 0 sin índice |

## A.2 Lo que falta — por orden de gravedad

### 1. MFA: **cero factores verificados en toda la plataforma** ⚠️ CRÍTICO

El protocolo lo pide como punto 3.1, obligatorio para el Superadmin. Hoy:

- `auth.mfa_factors` con estado verificado: **0**
- Usuarios totales: 18 · Administradores: **2**

La cuenta que controla toda la plataforma está protegida **solo por una
contraseña**. Y el aviso `auth_leaked_password_protection` de Supabase —que
rechaza contraseñas aparecidas en filtraciones conocidas— **también sigue
desactivado**. Son las dos capas que faltan, y ninguna de las dos se puede
activar desde SQL: viven en el panel de Supabase.

**Lo que puedo hacer yo**: la pantalla de alta de MFA, el bloqueo del panel de
administración para quien no lo tenga, y la reautenticación para operaciones
críticas. **Lo que no puedo**: inscribir tu factor. El código QR lo tienes que
escanear tú.

### 2. Auditoría: la tabla existe y está vacía

`audit_logs`: **0 filas**. El protocolo dedica un bloque entero (punto 15) a
esto y pide registrar accesos, cambios de rol, acciones del Superadmin,
suspensiones y reembolsos. Hoy **no se registra nada**, así que tampoco hay
nada que alimente las alertas del punto 14 ni el panel del punto 20.

Es la pieza que más desbloquea: sin ella, el Centro de Seguridad sería un panel
con ceros.

### 3. `artists.email` es legible por cualquiera

Un local es un negocio y su correo de contacto es público a propósito. **Un
artista es una persona.** La columna `email` de `artists` tiene política
`using (true)` y permiso para `anon`.

**Hoy no filtra nada: 0 artistas tienen correo relleno.** Pero es un arma
cargada — el día que un artista rellene ese campo, su correo pasa a ser público
y recolectable. Se arregla quitando el permiso de columna, sin tocar la ficha.

### 4. Lo que NO es un problema (comprobado, para que no se persiga)

- **Los cinco buckets públicos** (`avatars`, `covers`, `gallery`, `media`,
  `dance-videos`) contienen **39 objetos** y todos son material del sitio:
  portadas, logos, imágenes de módulos y muestras de servicios. **No** son
  grabaciones personales, que es lo que hacía grave el caso de `choreo-moves`.
- **`profiles`**: `anon` **no tiene permiso** sobre la tabla. Los correos y
  WhatsApp de los usuarios no son legibles sin sesión.
- **Las 53 políticas `SELECT` abiertas** son catálogos públicos (locales,
  eventos, artistas, ciudades). De todas ellas, la única con dato personal
  expuesto es la de `artists` del punto 3.
- **El keystore cifrado que estuvo commiteado** sigue en el historial (repo
  público), pero **no firma ninguna app publicada** —`android-release` tiene 0
  ejecuciones— y el plan ya era generar uno nuevo fuera del repositorio. Queda
  como anécdota, no como riesgo vivo.

## A.3 Lo que no he podido comprobar

- **Las cabeceras de seguridad que sirve producción** (CSP, HSTS,
  `frame-ancestors`). Están escritas en `vercel.json`, pero este contenedor
  **no puede alcanzar bailanow.com** (403 del proxy). Verificarlas exige
  `curl -I https://bailanow.com` desde fuera.
- **Copias de seguridad y su restauración** (punto 16). Supabase las hace, pero
  el protocolo dice —con razón— que *una copia no es válida hasta haber probado
  la restauración*, y eso no se ha probado nunca.
- **Pruebas de penetración reales** (punto 19). Lo hecho son pruebas de RLS y
  de permisos contra la base de datos, que es mucho, pero no es un pentest.

---

# PARTE B · SEO

## B.0 Veredicto

Igual que en seguridad: **la base técnica está puesta y es sólida**. Hay
sitemap automático con 272 URLs, prerenderizado real (HTML estático, no un
truco), canonical, JSON-LD por entidad, migas de pan y metadatos dinámicos
desde Supabase.

**Pero había un fallo que anulaba parte del trabajo, y ya está corregido.**

## B.1 El fallo encontrado: robots.txt invitaba a Google al panel de administración

El fichero tenía esto:

```
User-agent: Googlebot
Allow: /
Allow: /artistas/
...
User-agent: Bingbot
Allow: /
```

Un rastreador obedece **únicamente al grupo más específico que le encaja**, y
no acumula las reglas del grupo `*`. Esos dos grupos **no tenían ni un
`Disallow`**, así que Google y Bing se saltaban entero el bloque de arriba: los
`Disallow` de `/admin`, `/dashboard`, `/wallet`, `/chat`, `/auth` y `/perfil`
**no les aplicaban**. El comentario decía «Allow Google to index everything
public» y conseguía justo lo contrario.

- **No hubo fuga de datos**: esas rutas están detrás de `ProtectedRoute` y
  devuelven la pantalla de login, no contenido privado. El daño es indexar
  basura y contradecir la política declarada.
- **Corregido** quitando los dos grupos, con el porqué escrito en el fichero:
  sin ellos, Google y Bing caen en `*`, que ya permite lo público y bloquea lo
  privado.

## B.2 Lo que ya está hecho

| Control | Estado |
|---|---|
| Sitemap XML automático | **272 URLs**, generado en cada build |
| Prerenderizado para redes y primera pasada | HTML estático, 66 páginas fijas + fichas |
| Canonical absoluto y coherente | Hecho (y arreglado el fallo que lo congelaba en la portada) |
| Metadatos únicos por ficha desde Supabase | Hecho |
| JSON-LD por entidad + migas de pan | Hecho |
| `aggregateRating` solo con reseñas reales | Hecho, y fue grave: había notas inventadas |
| Rutas gemelas con canonical | Hecho (`/negocios`→`/precios`, `/u/`→`/p/`) |
| robots.txt | **Corregido hoy** |

## B.3 Lo que falta — por orden de valor

1. **Páginas ciudad + estilo** (`/eventos/bachata-madrid`). Es la estrategia
   principal del documento y la que más tráfico puede traer. Hay 23 ciudades y
   17 estilos en la base de datos, **pero solo 66 eventos**: la mayoría de las
   391 combinaciones estarían vacías, y el propio documento prohíbe indexar
   ciudades sin resultados. Hay que generarlas **solo donde haya contenido
   real**, con un umbral mínimo.
2. **Alta en Google Search Console.** El hueco de verificación ya está en
   `index.html`. **Requiere tu cuenta de Google**: yo no puedo verificar la
   propiedad ni enviar el sitemap, y el documento prohíbe afirmar que está
   enviado si no lo está. **No lo está.**
3. **`hreflang` y SEO internacional**: no existe nada. Correcto de momento —
   el documento dice que no se creen páginas de países sin contenido real, y
   hoy el contenido es español.
4. **Panel SEO en el Superadmin** (punto 18): no existe.
5. **Contenido editorial** (guías, agenda, entrevistas): no existe.

## B.4 Lo que no he podido comprobar

- **Si alguna URL está indexada hoy.** Hace falta Search Console o una consulta
  a Google, y este contenedor no tiene salida a internet hacia esos destinos.
  **No afirmo que nada esté indexado.**
- **Core Web Vitals reales** (LCP, INP, CLS): se miden sobre producción.
- **Que el sitemap servido sea el esperado**: recordatorio de que
  `bailanow.com/sitemap.xml` sale del **build**, no de la Edge Function.

---

# Plan propuesto

Ordenado por lo que más protege y más tráfico trae, antes que por el orden de
los documentos:

| # | Qué | Quién |
|---|---|---|
| 1 | **MFA del Superadmin** + protección de contraseñas filtradas | Panel de Supabase (**tú**) + pantallas y bloqueo (yo) |
| 2 | **Registro de auditoría vivo**: triggers que escriban en `audit_logs` | Yo |
| 3 | Quitar el permiso sobre `artists.email` | Yo |
| 4 | **Centro de Seguridad y Confianza** en el Superadmin, sobre datos reales | Yo |
| 5 | Denuncias, sanciones graduales y apelaciones | Yo |
| 6 | Páginas ciudad + estilo, solo donde haya contenido | Yo |
| 7 | Alta en Search Console y envío del sitemap | **Tú** |
| 8 | Panel SEO en el Superadmin | Yo |

**Los puntos 1 y 7 son tuyos y son los dos que más valen.** Sin el 1, todo lo
demás protege una cuenta que se abre con una sola contraseña. Sin el 7, el
trabajo de SEO ya hecho no tiene por dónde llegar a Google.

**No afirmo que BailaNow esté protegida.** Afirmo lo que está comprobado, que
es bastante, y lo que falta, que está arriba.

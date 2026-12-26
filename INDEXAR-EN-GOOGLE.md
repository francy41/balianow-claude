# Indexar bailanow.com en Google

Todo lo técnico está hecho y verificado en producción. Queda **un paso que
necesita tu cuenta de Google** y que nadie puede dar por ti.

---

## Lo que ya está funcionando (comprobado en producción, no "debería")

| Qué | Estado |
|---|---|
| `https://bailanow.com/sitemap.xml` | 200 · **267 URLs** · se regenera solo |
| `robots.txt` | permite el rastreo y apunta al sitemap |
| Fichas de local (77) | título, descripción, canonical y JSON-LD `NightClub` **servidos por el servidor** |
| Fichas de artista (43) | ídem, con `Person` / `MusicGroup` |
| Eventos futuros | ídem, con `Event` y fecha |
| Páginas fijas (14) | título y canonical propios (clases, marketplace, mapa, radio…) |
| Vistas previas de WhatsApp | correctas: el título va en el HTML, no en el JavaScript |

---

## El paso que te toca: Search Console (10 minutos)

Google **no indexa un sitio nuevo porque sí**. Hay que presentárselo.

### 1. Da de alta el dominio

Entra en <https://search.google.com/search-console> con tu cuenta de Google y
pulsa **Añadir propiedad**.

Elige **Dominio** (la opción de la izquierda) y escribe `bailanow.com`. Es mejor
que la opción de URL porque cubre `www`, sin `www`, http y https de una vez.

### 2. Verifica que el dominio es tuyo

Google te dará un **registro TXT**. Lo añades en Cloudflare, que es donde sigue
el DNS aunque la web la sirva Vercel:

1. Cloudflare → dominio `bailanow.com` → **DNS** → **Add record**
2. Tipo `TXT`, Name `@`, Content: el valor que te dé Google
3. Guardar y pulsar **Verificar** en Search Console

> **No toques nada más del DNS.** Los `CNAME` de `bailanow.com` y `www` tienen
> que seguir en **nube GRIS (DNS only)** apuntando a `cname.vercel-dns.com`. Si
> alguien los pone en naranja, la web vuelve a caerse en España durante LaLiga.
> Los registros MX de correo tampoco se tocan.

*Alternativa si el TXT se te atraganta:* en `index.html` hay preparado un hueco
comentado para la etiqueta `google-site-verification`. Pásame el código que te
dé Google y lo dejo puesto en un minuto.

### 3. Envía el sitemap

En Search Console → **Sitemaps** → escribe `sitemap.xml` → **Enviar**.

Debería decir "Correcto" y detectar 267 URLs. Si dice "No se ha podido obtener",
espera unas horas y vuelve a enviarlo: a veces tarda.

### 4. Pide la indexación de las páginas que más te importan

En la barra de arriba (**Inspección de URLs**) pega una URL, por ejemplo:

```
https://bailanow.com/venues/fec72196-a519-488b-a6ce-335160c84656
```

y pulsa **Solicitar indexación**. Hazlo con la portada y con 5 o 10 fichas que
te interesen. Hay un límite diario, así que no las pidas todas: el sitemap se
encarga del resto.

---

## Cuánto tarda y qué esperar

Sé honesto contigo mismo con los plazos:

- **Días**: Google empieza a rastrear y aparecen las primeras páginas.
- **2-6 semanas**: se indexa la mayor parte del catálogo.
- **Meses**: posicionar por términos competidos ("discotecas Madrid").

**Nadie puede garantizarte las primeras posiciones, y quien te lo prometa te
está vendiendo humo.** Estar indexado es condición *necesaria*, no suficiente.
Lo que sí ha cambiado es que hasta ahora Google **no tenía forma de descubrir**
tus 77 locales: el sitemap los dejaba fuera por un fallo de una palabra.

Dónde sí puedes ganar rápido: **"dónde bailar bachata en \<tu ciudad\>"** y
nombres propios de local. Son búsquedas con poca competencia y el sitio ya
genera 78 páginas de ese tipo.

---

## Lo que de verdad mueve la aguja a partir de aquí

El código ya no es el cuello de botella. Lo que falta es contenido y señales:

1. **Fotos reales de los locales.** Varias fichas usan imágenes genéricas de
   archivo (un pantano, un edificio, una cascada). Google y las personas
   penalizan eso igual: nadie hace clic en una discoteca con foto de embalse.
2. **Descripciones escritas.** Las fichas sin descripción usan una frase
   generada. Está bien como suelo, pero un párrafo real posiciona mucho mejor.
3. **Enlaces desde fuera.** Que los locales y academias enlacen su ficha de
   BailaNow desde su Instagram o su web. Es la señal que más pesa y la única
   que no se puede programar.
4. **Reseñas reales.** El `aggregateRating` solo se marca cuando hay reseñas de
   verdad — inventarlas es motivo de penalización manual de Google. Con reseñas
   reales, el resultado sale con estrellas y el clic se multiplica.

---

## Si algo deja de funcionar

- **El sitemap sale vacío o con menos URLs**: mira los logs de la Edge Function
  `sitemap` en Supabase. Ahora registra cada consulta que falla, con la ruta y
  el código. Antes se las tragaba en silencio y por eso el fallo duró meses.
- **Una ficha vuelve a enseñar el título genérico**: mira la salida del build en
  Vercel. Si pone `[prerender] AVISO`, no pudo descargar los datos y el build
  siguió adelante a propósito. Vuelve a desplegar.

# Anuncios pre-roll de Google (VAST / IMA)

BailaNow ya reproduce anuncios pre-roll de Google con el **IMA SDK**. Solo tienes
que pegar una **etiqueta VAST** en el panel. Conviven con los anuncios propios.

## Cómo activarlo
1. Panel superadmin → **Publicidad (Vídeo)** → **Nuevo anuncio**.
2. Elige el proveedor **"Google (VAST)"**.
3. Pega tu **etiqueta VAST (adTagUrl)** y elige las categorías donde aparece.
4. Publícalo. Al entrar en esa categoría (usuarios no Premium), Google servirá el pre-roll.

> El tiempo de "saltar", el relleno de inventario y el cobro los gestiona Google.
> Nosotros contamos también impresiones/clics para tu panel.

## Probar YA sin cuenta (etiqueta de muestra de Google)
Usa esta etiqueta VAST oficial de Google para ver el pre-roll funcionando:

```
https://pubads.g.doubleclick.net/gampad/ads?iu=/21775744923/external/single_ad_samples&sz=640x480&cust_params=sample_ct%3Dlinear&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&impl=s&correlator=
```

Crea un anuncio "Google (VAST)", pega esa URL, categoría "Todas", guárdalo y entra
en `/eventos` (sin ser Premium). Debe reproducirse un anuncio de muestra.

## Antes de Google: véndelo tú
Con poco tráfico, una red publicitaria paga calderilla y puede que ni te apruebe.
Tu inventario vale mucho más para una marca de baile que para Google, porque tu
audiencia es 100% bailarines y eso Google no lo sabe segmentar. Marcas de zapatos
de baile, congresos, festivales y academias de otras ciudades son los anunciantes
naturales. Ese inventario se sirve desde `video_ads` con proveedor propio, sin
intermediarios y sin `ads.txt`.

## Para anuncios REALES de Google (ingresos)
1. Crea una cuenta de **Google Ad Manager** (o **AdSense for video**).
2. Google revisa el sitio (necesita tráfico y el archivo **`/ads.txt`** con tu línea
   de editor — el fichero está en `public/ads.txt` con las instrucciones dentro;
   hay que descomentar la línea y poner tu `pub-`).
3. **CMP certificado, obligatorio.** Desde enero de 2024 Google exige un gestor de
   consentimiento certificado por Google e integrado con el TCF de IAB para servir
   anuncios en el EEE, Reino Unido y Suiza. Sin él solo sirve anuncios no
   personalizados o limitados, que pagan bastante menos. Lo más rápido es activar
   "Privacy & messaging" en el panel de Google, que ya viene certificado. El banner
   de cookies propio de BailaNow NO cumple este requisito.
4. Crea una unidad de anuncio de vídeo y copia su **etiqueta VAST**.
5. Pégala en el panel como se indica arriba.

## Notas técnicas
- El SDK se carga desde `https://imasdk.googleapis.com`. La CSP **ya no vive en
  `vercel.json`** (eso quedó de Vercel): está en `public/_headers`, que es lo que
  sirve Cloudflare. Al migrar se perdieron los dominios de anuncios y el pre-roll
  de Google habría fallado en silencio. Ya están puestos: `doubleclick.net` y
  `googlesyndication.com` con comodín en `frame-src`, porque el anuncio se pinta
  en un iframe y Google lo reparte entre muchos subdominios.
- Si Google no tiene inventario o el navegador bloquea el anuncio, el reproductor
  se cierra solo a los pocos segundos (nunca bloquea la navegación).
- Los bloqueadores de anuncios impedirán la carga (comportamiento normal).

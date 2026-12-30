# Capturas para la ficha de Google Play

Pantallas **reales** de la app, 1080x1920 (lo que pide Play). Nada de montajes:
Google exige que las capturas representen la app de verdad y rechaza las que no.

| Fichero | Pantalla | Modo |
|---|---|---|
| `1-inicio.png` | Portada | local |
| `2-secciones.png` | Rejilla de las 9 secciones | local |
| `3-menu.png` | Menú lateral | local |
| `4-membresias.png` | Planes de BailaNow TV | local |
| `5-planes.png` | Planes Pareja y Familiar | local |
| `6-unete.png` | Alta de artistas, locales y partners | local |
| `7-local.png` | Ficha de local: HOMERUN GALLERY DISCO | `--produccion` |
| `8-cerca.png` | «Cerca de mí»: locales y eventos de Madrid | `--produccion` |
| `9-mapa.png` | Mapa con 195 locales, eventos y artistas | `--produccion` |

**Son nueve y Play admite 8: hay que dejar una fuera al subir la ficha.** La
más prescindible es `5-planes.png`, que repite el tema de `4-membresias.png`.

## Las de catálogo no son /venues, /eventos ni /artistas

Es lo que parecería, y durante un tiempo el script las tenía apuntadas así. Se
miraron las tres en producción, con datos reales, **y ninguna sirve** — por
contenido, no por un fallo técnico que se pueda arreglar aquí:

- **El catálogo ilustra las fichas con fotos de stock aleatorias**
  (`picsum.photos`), sin relación con el local. En `/venues`, un club de Santo
  Domingo sale con una refinería francesa, otro con un pelícano en un muelle y
  otro con el cartel de Hollywood. En `/tv`, «Bachata sensual» se ilustra con un
  portátil sobre una mesa y «Salsa para principiantes» con un surfista.
- **Casi toda tarjeta lleva el badge «Ejemplo»** y el botón «¿Es tu perfil?
  Reclamarlo»: de los 77 locales **solo uno tiene dueño**.
- `/eventos` además **repite cada tarjeta dos veces** y enseña las etiquetas sin
  formatear, en JSON crudo: `{"Salsa","Online","Principiantes"}`.
- `/muro` está **vacío**: «Todavía no hay publicaciones».

Las tres elegidas son las únicas limpias:

- `7-local.png` — HOMERUN GALLERY DISCO, el **único local con dueño real**. Foto
  suya, horario real, biografía real, sin badge «Ejemplo». Se captura sin scroll
  a propósito: más abajo hay un hueco de vídeo de YouTube que no siempre carga.
- `8-cerca.png` — locales y eventos de Madrid con fotos coherentes de sala y de
  concierto. El scroll de 700 está medido para dejar fuera una tarjeta cuya foto
  está alojada en un dominio ajeno y falla.
- `9-mapa.png` — los 195 resultados sobre el mapa. La que mejor aguanta, porque
  no depende de las fotos de las fichas.

**El día que el catálogo tenga fotos propias esto se queda corto**: lo que hoy
impide capturar `/venues`, `/eventos` y `/artistas` es el contenido.

## Completar desde el móvil

Lo que mejor funciona en la ficha son capturas hechas **desde el móvil** con la
APK instalada (workflow «Build Android App»): se ve la app tal cual la usará la
gente. Buenas candidatas: el muro con publicaciones de verdad, una conversación
de chat y «quién estuvo aquí» con gente dentro.

## Regenerar

```bash
# 1-6, sirviendo dist/ en local
npm run build
node scripts/capturas-play.cjs

# 7-9, contra producción (necesitan datos reales)
node scripts/capturas-play.cjs --produccion
```

El modo `--produccion` necesita alcanzar `bailanow.com` y los hosts de sus
imágenes: `lpwwdjujxwxdvyoznehp.supabase.co`, `images.unsplash.com`,
`picsum.photos`, `fastly.picsum.photos`, `ui-avatars.com` y
`basemaps.cartocdn.com` (con los prefijos `a.`, `b.` y `c.`). Si alguno no
responde, la captura sale con huecos grises o con el icono de imagen rota:
**míralas antes de subirlas**, una foto a medio cargar es peor que no tenerla.

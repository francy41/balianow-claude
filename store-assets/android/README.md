# Material gráfico para Google Play

Lo que Play Console pide para publicar BailaNow en Android.

| Fichero | Tamaño | Para qué |
|---|---|---|
| `icono-512.png` | 512×512 | Icono de la ficha de la tienda |
| `cabecera-1024x500.png` | 1024×500 | Gráfico destacado (portada) |

Los mismos ficheros están en `store-assets/icon-512.png` y
`store-assets/feature-1024x500.png`.

## Cómo se regeneran

El diseño vive en SVG, en `store-assets/fuentes/`. Para rehacer los PNG:

```bash
node scripts/render-store-assets.mjs
```

Escribe de una vez el icono de la tienda, la portada y las tres capas que
necesita Android (`assets/icon.png`, `icon-foreground.png`,
`icon-background.png`). Después, para que la app recoja el icono nuevo:

```bash
npx @capacitor/assets generate --android \
  --iconBackgroundColor '#E5127D' --iconBackgroundColorDark '#831843'
```

**Ojo con el paso siguiente**: ese comando reescribe
`android/app/src/main/res/mipmap-anydpi-v26/ic_launcher*.xml` poniendo
`inset="16.7%"` en las DOS capas. Hay que quitarlo del `<background>` a mano —
el motivo está comentado dentro de esos XML.

## Por qué se renderiza con Chromium

ImageMagick sin librsvg rasteriza los SVG con su propio motor y se come los
degradados. Chromium dibuja lo mismo que se ve en un navegador, que es donde
se diseñó. El script apunta al Chromium del entorno porque la versión de
Playwright del proyecto no coincide con la descargada.

## Decisiones de diseño que no son gusto

- **El icono de la tienda va en cuadrado completo, sin esquinas redondeadas ni
  sombra.** Play aplica él la máscara; si llega ya redondeado, se redondea dos
  veces y se ve un marco raro. El `icon-512.png` anterior tenía las esquinas
  transparentes.
- **El primer plano del icono adaptativo cabe entero en la zona segura** (el
  círculo central del 66 %). Comprobado midiendo la distancia al centro de cada
  píxel dibujado: máximo 326 px sobre un límite de 338.
- **La portada no repite el icono.** Play ya enseña el icono al lado; duplicarlo
  gastaba media imagen.
- **La portada no lleva botón.** La versión anterior tenía un "Empieza gratis"
  con forma de botón de reproducción: Play desaconseja los reclamos que imitan
  sus propios controles, y no sirve para nada porque no se puede pulsar.
- **Los colores salen de `tailwind.config.js` y `src/index.css`**, no de la
  memoria: `#E5127D` rosa de marca, `#C026D3` fucsia del degradado, `#831843`
  oscuro. El `brand-orange` que menciona la documentación vieja es un alias
  heredado que hoy apunta al rosa.
- **La tipografía es Montserrat Black**, que es la `font-display` real del
  proyecto.

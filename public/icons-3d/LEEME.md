# Iconos 3D de las categorías del home

Deja aquí los assets finales con el nombre exacto de la ruta de su categoría,
en minúsculas y con guiones. Extensión **`.webp`**.

| categoría    | fichero                  |
|--------------|--------------------------|
| Cerca de mí  | `cerca.webp`             |
| Ciudades     | `ciudades.webp`          |
| Discotecas   | `venues.webp`            |
| Eventos      | `eventos.webp`           |
| Artistas     | `artistas.webp`          |
| DJs          | `artistas-tipo-dj.webp`  |
| Bailarines   | `artistas-tipo-dancer.webp` |
| Músicos      | `artistas-tipo-musician.webp` |
| Bandas       | `artistas-tipo-band.webp` |

El nombre sale de `slugDeRuta()` en `src/components/ui/Icono3D.tsx`: se coge
el `route` de la categoría, se le quitan las barras de los extremos y todo lo
que no sea letra o número pasa a guion. Para saber el nombre exacto de una
categoría nueva, mirar su `route` en el panel.

**Mientras un fichero no esté, no se rompe nada**: la casilla cae al icono SVG
ilustrado que ya tenía la app. No se ve un hueco ni una imagen rota.

## Dos avisos que cuestan caro si se olvidan

1. **`dist/` viaja DENTRO del APK.** Cada icono que se ponga aquí es peso en la
   descarga de la app y una petición de red al abrirla. Por eso el respaldo es
   el SVG y no al revés. Exportar a 128x128 y comprimir; nueve iconos pesados
   se notan.
2. **Fondo TRANSPARENTE.** El marco ya pinta su propia iluminación interior
   (`.cat-burbuja--3d`): un icono con su propio fondo blanco o de color se vería
   como un cuadrado pegado encima del marco.

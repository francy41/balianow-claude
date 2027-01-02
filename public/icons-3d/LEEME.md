# Iconos 3D de las casillas PRINCIPALES

Los nueve que hay salen de la **imagen de referencia del encargo**, recortados
con fondo transparente (`scripts/` no los genera: se extrajeron una vez).

## Cómo se elige el fichero

`src/components/ui/Icono3D.tsx` resuelve **por el NOMBRE de la categoría**, no
por su ruta. Se intentó por ruta y no valía: la lista por defecto manda
«Ciudades» a `/venues`, así que por ruta le tocaba el icono de la discoteca, y
además el superadmin puede reescribir las rutas desde el panel.

| nombre visible | fichero |
|---|---|
| Cerca de mí | `cerca.webp` |
| Ciudades | `ciudades.webp` |
| Discotecas · Locales | `discotecas.webp` |
| Eventos | `eventos.webp` |
| Artistas | `artistas.webp` |
| DJs | `djs.webp` |
| Bailarines | `bailarines.webp` |
| Músicos | `musicos.webp` |
| Bandas | `bandas.webp` |

Una categoría sin entrada en ese mapa **no se rompe**: cae al icono SVG que la
app ya tenía. Para añadir una, se pone el fichero aquí y su nombre en
`POR_NOMBRE`.

## Dos reglas al exportar uno nuevo

- **Fondo TRANSPARENTE.** `.cat-burbuja--3d` ya pinta la iluminación interior;
  un fondo propio la tapa y se ve un cuadrado dentro del cuadrado.
- **128×128 y comprimido.** `dist/` viaja DENTRO del APK, así que cada kB aquí
  es peso en la aplicación. Los nueve actuales suman 76 kB entre todos.

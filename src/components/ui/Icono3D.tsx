import React, { useState } from 'react';
import { IconoCategoria } from './IconosCategoria';

// ── Iconos 3D de las categorías del home ──────────────────────────────────
//
// Sirve un asset de `public/icons-3d/<fichero>.webp` y, si no existe o no
// carga, cae al icono SVG ilustrado que ya tenía la app. Nunca se ve una
// imagen rota ni un hueco: el respaldo es un icono real, no un marcador.
//
// POR QUÉ EL RESPALDO ES EL SVG Y NO AL REVÉS. `dist/` viaja DENTRO del APK,
// así que cada imagen es peso en la app y una petición más — el mismo motivo
// por el que los avatares de iniciales dejaron de pedirse a ui-avatars.com.
// Con esto, una categoría sin asset sigue exactamente como estaba.
//
// LA CLAVE ES EL NOMBRE, NO LA RUTA, y esto sí costó descubrirlo: la lista por
// defecto manda «Ciudades» a `/venues`, así que resolviendo por ruta le tocaba
// el icono de la discoteca. Además el superadmin puede reescribir las rutas
// desde el panel. El nombre es lo que el usuario ve y lo que define el dibujo;
// la ruta queda de segunda clave para las casillas que alguien renombre.
//
// Los nueve ficheros salen de la imagen de referencia del encargo, recortados
// con fondo transparente. NO llevan fondo propio: `.cat-burbuja--3d` ya pinta
// la iluminación interior y un fondo aquí la taparía.
//
// EL `onError` NO REESCRIBE `src`. Reasignar la URL dentro del manejador es el
// patrón habitual y hace un bucle de peticiones si el respaldo también falla;
// aquí el fallo se guarda en un estado y el render decide.

const POR_NOMBRE: Record<string, string> = {
  'cerca de mi': 'cerca',
  'cerca': 'cerca',
  'ciudades': 'ciudades',
  'discotecas': 'discotecas',
  'discotecas latinas': 'discotecas',
  'locales': 'discotecas',
  'eventos': 'eventos',
  'artistas': 'artistas',
  'djs': 'djs',
  'dj': 'djs',
  'bailarines': 'bailarines',
  'musicos': 'musicos',
  'bandas': 'bandas',
};

const POR_RUTA: Record<string, string> = {
  'cerca': 'cerca',
  'ciudades': 'ciudades',
  'venues': 'discotecas',
  'eventos': 'eventos',
  'artistas': 'artistas',
  'artistas-tipo-artist': 'artistas',
  'artistas-tipo-dj': 'djs',
  'artistas-tipo-dancer': 'bailarines',
  'artistas-tipo-musician': 'musicos',
  'artistas-tipo-band': 'bandas',
};

/** Sin tildes y en minúsculas: «Cerca de mí» → `cerca de mi`. */
function normalizar(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function slugDeRuta(route: string): string {
  return (route || '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase();
}

function ficheroDe(name?: string, route?: string): string | null {
  return POR_NOMBRE[normalizar(name || '')]
      || POR_RUTA[slugDeRuta(route || '')]
      || null;
}

interface Props {
  /** Ruta de la categoría — segunda clave, y la que respalda el SVG. */
  route: string;
  /** Nombre visible de la categoría — la clave principal. */
  name?: string;
  /** Emoji de `DEFAULT_HOME_CATEGORIES`; último respaldo del SVG. */
  emoji?: string;
  size?: number;
  className?: string;
}

const Icono3D: React.FC<Props> = ({ route, name, emoji, size = 52, className = '' }) => {
  const [falló, setFalló] = useState(false);
  const fichero = ficheroDe(name, route);

  if (!fichero || falló) {
    return <IconoCategoria route={route} emoji={emoji || ''} size={size} className={className} />;
  }

  return (
    <img
      src={`/icons-3d/${fichero}.webp`}
      // El nombre de la categoría ya se lee justo debajo del icono, así que
      // repetirlo aquí haría que un lector de pantalla lo dijera dos veces.
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFalló(true)}
      className={`object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

export default Icono3D;

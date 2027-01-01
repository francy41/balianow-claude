import React, { useState } from 'react';
import { IconoCategoria } from './IconosCategoria';

// ── Iconos 3D de las categorías del home ──────────────────────────────────
//
// Intenta servir un asset de `public/icons-3d/<slug>.webp` y, si no existe o
// no carga, cae al icono SVG ilustrado que ya tenía la app. Nunca se ve una
// imagen rota ni un hueco: el respaldo es un icono real, no un marcador.
//
// POR QUÉ EL RESPALDO ES EL SVG Y NO AL REVÉS. `dist/` viaja DENTRO del APK,
// así que cada PNG es una petición de red desde la app — el mismo motivo por
// el que los avatares de iniciales dejaron de pedirse a ui-avatars.com y por
// el que los iconos se dibujaron en SVG en línea. Con esto la app sigue
// funcionando igual de rápida mientras no haya assets, y el día que se
// exporten los 3D aparecen solos sin tocar una línea de código.
//
// EL `onError` NO REESCRIBE `src`. Reasignar la URL dentro del manejador es
// el patrón habitual y hace un bucle de peticiones si el respaldo también
// falla; aquí el fallo se guarda en un estado y el render decide.

/** Del `route` de la categoría al nombre del fichero. */
function slugDeRuta(route: string): string {
  return (route || '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase() || 'otros';
}

interface Props {
  /** Ruta de la categoría — decide qué asset se busca y qué SVG respalda. */
  route: string;
  /** Emoji de `DEFAULT_HOME_CATEGORIES`; último respaldo del SVG. */
  emoji?: string;
  size?: number;
  className?: string;
}

const Icono3D: React.FC<Props> = ({ route, emoji, size = 52, className = '' }) => {
  const [falló, setFalló] = useState(false);
  const slug = slugDeRuta(route);

  if (falló) {
    return <IconoCategoria route={route} emoji={emoji || ''} size={size} className={className} />;
  }

  return (
    <img
      src={`/icons-3d/${slug}.webp`}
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

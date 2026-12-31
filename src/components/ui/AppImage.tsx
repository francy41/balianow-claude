import React, { useState } from 'react';

// Fallback images by aspect ratio.
//
// WHY del propio dominio: antes eran cuatro URLs de Unsplash enlazadas en
// caliente. El respaldo de media web dependía de que un tercero las siguiera
// sirviendo, y el día que dejara de hacerlo no habría avisado nadie — el mismo
// problema que el modelo VRM de pixiv. Se generan con
// `node scripts/render-placeholders.mjs`.
const FALLBACKS = {
  landscape: '/placeholder/landscape.svg',
  portrait:  '/placeholder/portrait.svg',
  square:    '/placeholder/square.svg',
  cover:     '/placeholder/cover.svg',
};

interface AppImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallback?: keyof typeof FALLBACKS | string;
}

/**
 * Drop-in replacement for <img> that shows a reliable Unsplash fallback
 * when the original source fails to load (picsum down, CORS, 404, etc.)
 */
const AppImage: React.FC<AppImageProps> = ({
  src,
  alt = '',
  fallback = 'landscape',
  className = '',
  ...props
}) => {
  const [failed, setFailed] = useState(false);

  const fallbackSrc = fallback in FALLBACKS
    ? FALLBACKS[fallback as keyof typeof FALLBACKS]
    : fallback;

  // Sin `src` se va directo al respaldo. Un `src=""` sí dispara `error` (está
  // comprobado en Chromium, no supuesto), así que acabaría aquí de todos
  // modos; lo que se evita es la petición de más y el parpadeo del hueco roto
  // antes de que el evento llegue.
  const vacio = !src || !String(src).trim();

  return (
    <img
      {...props}
      src={failed || vacio ? fallbackSrc : src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => {
        if (!failed) setFailed(true);
      }}
    />
  );
};

export default AppImage;

import React, { useId } from 'react';

// ── Iconos ilustrados de las categorias del home ──────────────────────────
//
// Sustituyen a los emoji (📍 🏙️ 🎫 …) de `DEFAULT_HOME_CATEGORIES`. El emoji
// NO se borra de la configuracion: sigue ahi y se sigue usando como respaldo
// para cualquier categoria que el administrador cree y que aqui no tenga
// dibujo. Asi esto no puede romper una categoria nueva.
//
// POR QUE SVG EN LINEA Y NO UN FICHERO EN `public/`:
//  1. Cada icono se pinta con el tono de SU categoria. Un PNG o un <img src>
//     no se puede recolorear; un SVG en linea si.
//  2. Cero peticiones de red. `dist/` viaja DENTRO del APK, asi que cada
//     fichero de icono seria una peticion desde la app. Es la misma razon por
//     la que los avatares de iniciales dejaron de pedirse a ui-avatars.com.
//  3. No hay dependencia de terceros en caliente, que es el problema que ya
//     dieron el modelo VRM de pixiv, el respaldo de AppImage y los iconos por
//     defecto de Leaflet enlazados desde unpkg.
//
// ESTILO: volumen por degradado, nunca por linea fina. Un trazo de 1 px se
// desintegra a 24 px y es lo que hace que un icono parezca barato. Cada forma
// lleva un degradado de dos tonos (claro arriba-izquierda, saturado
// abajo-derecha), un brillo blanco suave encima y una sombra del PROPIO color,
// no gris: una sombra gris sobre un color saturado lo ensucia.
//
// LOS `id` DE LOS DEGRADADOS VAN CON `useId()`. Sin eso, pintar nueve iconos
// en la misma pagina mete nueve `id="grad"` repetidos en el DOM; el navegador
// resuelve todos al primero y las nueve casillas saldrian del mismo color.

/** Tono de cada icono. `c` claro, `o` oscuro, `a` acento (detalle). */
export interface TonoIcono { c: string; o: string; a: string }

interface PropsIcono {
  /** Lado en px. El grid del home los pinta a 34; aqui por defecto 32. */
  size?: number;
  className?: string;
}

// Paleta de los iconos. Nueve tonos bien separados para que la rejilla se lea
// de un vistazo, anclados en el rosa de marca (#D91177) y el fucsia
// (#C026D3). Sustituye a `TONOS_CATEGORIA`, que arrastraba dos colores que no
// son de la marca: el naranja heredado #F97316 y el rosa de Tailwind #EC4899,
// los dos ya barridos del resto de la aplicacion.
export const TONOS: Record<string, TonoIcono> = {
  rosa:    { c: '#F472B6', o: '#D91177', a: '#FBCFE8' },
  fucsia:  { c: '#E879F9', o: '#C026D3', a: '#F5D0FE' },
  violeta: { c: '#A78BFA', o: '#7C3AED', a: '#DDD6FE' },
  indigo:  { c: '#818CF8', o: '#4F46E5', a: '#E0E7FF' },
  cielo:   { c: '#38BDF8', o: '#0284C7', a: '#BAE6FD' },
  verde:   { c: '#34D399', o: '#0D9488', a: '#CCFBF1' },
  ambar:   { c: '#FBBF24', o: '#D97706', a: '#FEF3C7' },
  rojo:    { c: '#FB7185', o: '#DC2626', a: '#FEE2E2' },
  lima:    { c: '#4ADE80', o: '#16A34A', a: '#DCFCE7' },
};

/** Envoltorio comun: define el degradado y el brillo, y da el `uid`. */
const Lienzo: React.FC<{
  t: TonoIcono;
  size: number;
  className?: string;
  children: (uid: string) => React.ReactNode;
}> = ({ t, size, className, children }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width={size} height={size} viewBox="0 0 48 48"
      className={className} aria-hidden="true" focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={t.c} />
          <stop offset="1" stopColor={t.o} />
        </linearGradient>
        <linearGradient id={`${uid}h`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* Sombra del propio color, no gris: una sombra gris sobre un color
            saturado lo apaga y es lo que delata un icono pegado encima. */}
        <filter id={`${uid}s`} x="-40%" y="-20%" width="180%" height="170%">
          <feDropShadow dx="0" dy="2.2" stdDeviation="2" floodColor={t.o} floodOpacity=".38" />
        </filter>
      </defs>
      <g filter={`url(#${uid}s)`}>{children(uid)}</g>
    </svg>
  );
};

// ── Cerca de mi ───────────────────────────────────────────────────────────
// Un pin con su onda. La onda va detras y translucida: da el "estoy aqui"
// sin añadir una forma que compita con el pin.
export const IcCerca: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.rosa} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="40" rx="13" ry="4.2" fill={TONOS.rosa.o} opacity=".18" />
        <circle cx="24" cy="40" r="6.5" fill="none" stroke={TONOS.rosa.c} strokeWidth="2.6" opacity=".45" />
        <path
          d="M24 5c-7.2 0-13 5.7-13 12.8 0 8.9 10.4 19 12.2 20.7a1.2 1.2 0 0 0 1.6 0C26.6 36.8 37 26.7 37 17.8 37 10.7 31.2 5 24 5Z"
          fill={`url(#${uid}g)`}
        />
        <path d="M24 5c-6 0-11.1 4-12.6 9.4C14.3 10.9 18.8 9 24 9s9.7 1.9 12.6 5.4C35.1 9 30 5 24 5Z" fill={`url(#${uid}h)`} />
        <circle cx="24" cy="17.6" r="5.4" fill="#fff" />
        <circle cx="24" cy="17.6" r="2.4" fill={TONOS.rosa.o} opacity=".55" />
      </>
    )}
  </Lienzo>
);

// ── Ciudades / Locales ────────────────────────────────────────────────────
// La fachada de un club de noche: dos volumenes, ventanas encendidas y el
// rotulo. No un rascacielos de oficinas, que es lo que dice el emoji 🏙️ y no
// es de lo que va esto.
export const IcCiudades: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.fucsia} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41.5" rx="16" ry="3.4" fill={TONOS.fucsia.o} opacity=".18" />
        {/* bola de espejos: es lo que dice "aqui se baila" en una sola forma */}
        <path d="M24 3v4" stroke={TONOS.fucsia.o} strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="24" cy="11.5" r="5" fill={TONOS.fucsia.a} />
        <path d="M24 6.5a5 5 0 0 1 0 10Z" fill={TONOS.fucsia.c} />
        <g stroke={TONOS.fucsia.o} strokeWidth=".9" opacity=".55">
          <path d="M19.2 10h9.6M19.2 13h9.6M24 6.5v10" />
        </g>
        {/* fachada del local con su marquesina y la puerta encendida */}
        <rect x="8" y="22" width="32" height="18" rx="3.4" fill={`url(#${uid}g)`} />
        <path d="M6.5 18.5h35a1.6 1.6 0 0 1 1.4 2.4L41.5 23h-35l-1.4-2.1a1.6 1.6 0 0 1 1.4-2.4Z" fill={`url(#${uid}h)`} />
        <path d="M6.5 18.5h35a1.6 1.6 0 0 1 1.4 2.4L41.5 23h-35l-1.4-2.1a1.6 1.6 0 0 1 1.4-2.4Z" fill={TONOS.fucsia.o} opacity=".35" />
        <path d="M19.5 40V31a4.5 4.5 0 0 1 9 0v9Z" fill="#FEF3C7" />
        <g fill="#FEF3C7" opacity=".6">
          <rect x="11" y="27" width="5" height="5" rx="1.4" />
          <rect x="32" y="27" width="5" height="5" rx="1.4" />
        </g>
      </>
    )}
  </Lienzo>
);

// ── Eventos ───────────────────────────────────────────────────────────────
// Una entrada con su muesca y el troquelado. La muesca es lo que hace que se
// lea como entrada y no como tarjeta.
export const IcEventos: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.ambar} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="39.5" rx="15" ry="3.4" fill={TONOS.ambar.o} opacity=".2" />
        <path
          d="M8 13.5A3.5 3.5 0 0 1 11.5 10h25a3.5 3.5 0 0 1 3.5 3.5v4.3a4.2 4.2 0 0 0 0 8.4v4.3a3.5 3.5 0 0 1-3.5 3.5h-25A3.5 3.5 0 0 1 8 30.5v-4.3a4.2 4.2 0 0 0 0-8.4Z"
          fill={`url(#${uid}g)`}
        />
        <path d="M11.5 10h25a3.5 3.5 0 0 1 3.5 3.5V16H8v-2.5A3.5 3.5 0 0 1 11.5 10Z" fill={`url(#${uid}h)`} />
        <path d="M24 16.6v10.8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="2.4 3.2" opacity=".85" />
        <circle cx="16" cy="22" r="3.4" fill="#fff" opacity=".95" />
        <path d="M32 18.8l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5Z" fill="#fff" opacity=".9" />
      </>
    )}
  </Lienzo>
);

// ── Artistas ──────────────────────────────────────────────────────────────
export const IcArtistas: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.violeta} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41.5" rx="11" ry="3.2" fill={TONOS.violeta.o} opacity=".2" />
        <rect x="17.5" y="4" width="13" height="21" rx="6.5" fill={`url(#${uid}g)`} />
        <rect x="17.5" y="4" width="13" height="10" rx="6.5" fill={`url(#${uid}h)`} />
        <g stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".55">
          <path d="M19.8 10h8.4M19.8 14h8.4M19.8 18h8.4" />
        </g>
        <path d="M12.5 20.5a11.5 11.5 0 0 0 23 0" fill="none" stroke={TONOS.violeta.o} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M24 32v6" stroke={TONOS.violeta.o} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M18 39.5h12" stroke={TONOS.violeta.o} strokeWidth="3.4" strokeLinecap="round" />
      </>
    )}
  </Lienzo>
);

// ── Bailarines ────────────────────────────────────────────────────────────
// La pareja de la marca: la misma silueta del icono de la app y del splash,
// no un dibujo nuevo. Es lo que mantiene el conjunto reconocible.
export const IcBailarines: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.rosa} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="42" rx="14" ry="3.2" fill={TONOS.rosa.o} opacity=".2" />
        {/* el */}
        <circle cx="16" cy="9.5" r="4.6" fill={`url(#${uid}g)`} />
        <path
          d="M16 15.2c-3.6 0-6 2.3-6.4 5.6L8 29.4a1.8 1.8 0 0 0 3.4 1l2-5.2V31l-3.6 9.2a2 2 0 0 0 3.7 1.5l4-9.4 3.1 9.3a2 2 0 0 0 3.8-1.3l-3.6-10.7v-7.4l3.6 3.4a1.8 1.8 0 0 0 2.5-2.6l-5.3-5.1a6.6 6.6 0 0 0-4.6-1.7Z"
          fill={`url(#${uid}g)`}
        />
        {/* ella */}
        <circle cx="33" cy="8" r="4.3" fill={TONOS.fucsia.o} />
        <path
          d="M33 13.4c-3 0-5 1.7-5.7 4.3l-2.6 7.6a1.7 1.7 0 0 0 3.1 1.3l1.9-4v4.2l-3.3 5h13.2l-3.4-5v-5.3l2.6 3.6a1.7 1.7 0 0 0 2.8-2l-3.4-5.4a6.2 6.2 0 0 0-5.2-4.3Z"
          fill={TONOS.fucsia.o}
        />
        {/* la falda, que es lo que la hace legible a 24 px */}
        <path d="M26.4 31.8h13.2l2.4 8.6a1.6 1.6 0 0 1-1.6 2H25.6a1.6 1.6 0 0 1-1.5-2Z" fill={TONOS.fucsia.c} />
        <path d="M26.4 31.8h13.2l.8 2.8H25.6Z" fill="#fff" opacity=".35" />
      </>
    )}
  </Lienzo>
);

// ── Marketplace ───────────────────────────────────────────────────────────
export const IcMarketplace: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.verde} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="42" rx="14" ry="3.2" fill={TONOS.verde.o} opacity=".2" />
        <path d="M17 17v-4a7 7 0 0 1 14 0v4" fill="none" stroke={TONOS.verde.o} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M10.6 17h26.8a2.4 2.4 0 0 1 2.4 2.7l-2.4 18A4 4 0 0 1 33.4 41H14.6a4 4 0 0 1-4-3.3l-2.4-18A2.4 2.4 0 0 1 10.6 17Z" fill={`url(#${uid}g)`} />
        <path d="M10.6 17h26.8a2.4 2.4 0 0 1 2.4 2.7L39.3 23H8.7l-.5-3.3A2.4 2.4 0 0 1 10.6 17Z" fill={`url(#${uid}h)`} />
        {/* Una etiqueta de precio, NO la carita de la bolsa de la compra: dos
            ojos y una sonrisa es el topico de cualquier icono de tienda y
            resta justo lo que se busca aqui. */}
        <path d="M27 25.5h7.4a1.8 1.8 0 0 1 1.8 1.8v4.4L28.6 37a1.8 1.8 0 0 1-2.5-.5l-3.4-5a1.8 1.8 0 0 1 .5-2.5Z" fill="#fff" opacity=".95" />
        <circle cx="32.6" cy="29" r="1.5" fill={TONOS.verde.o} />
      </>
    )}
  </Lienzo>
);

// ── Promocionate ──────────────────────────────────────────────────────────
export const IcPromociona: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.cielo} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41.5" rx="14" ry="3.2" fill={TONOS.cielo.o} opacity=".2" />
        <path d="M11 20.5h6.5l16-9.6a2 2 0 0 1 3 1.7v22.8a2 2 0 0 1-3 1.7l-16-9.6H11a4 4 0 0 1-4-4v-1a4 4 0 0 1 4-4Z" fill={`url(#${uid}g)`} />
        <path d="M33.5 10.9a2 2 0 0 1 3 1.7v4.9l-19.5 2v-2.5Z" fill={`url(#${uid}h)`} />
        <path d="M15 27.5h6l1.6 10.3a2.2 2.2 0 0 1-2.2 2.5h-2.1a2.2 2.2 0 0 1-2.2-1.8Z" fill={TONOS.cielo.o} />
        <g stroke={TONOS.ambar.c} strokeWidth="2.6" strokeLinecap="round">
          <path d="M40.5 19.5h3.5M40 13.5l3-2.2M40 25.5l3 2.2" />
        </g>
      </>
    )}
  </Lienzo>
);

// ── En directo ────────────────────────────────────────────────────────────
export const IcDirecto: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.rojo} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41" rx="13" ry="3.2" fill={TONOS.rojo.o} opacity=".2" />
        {/* Emision, no reproductor. El rectangulo rojo con el triangulo blanco
            se lee como el boton de YouTube; unas ondas saliendo de un punto se
            leen como "esta pasando AHORA", que es lo que dice la seccion. */}
        <g fill="none" stroke={`url(#${uid}g)`} strokeLinecap="round">
          <path d="M14.5 13.5a15 15 0 0 0 0 21" strokeWidth="3.6" opacity=".45" />
          <path d="M33.5 13.5a15 15 0 0 1 0 21" strokeWidth="3.6" opacity=".45" />
          <path d="M19.6 19.4a8 8 0 0 0 0 9.2" strokeWidth="3.6" />
          <path d="M28.4 19.4a8 8 0 0 1 0 9.2" strokeWidth="3.6" />
        </g>
        <circle cx="24" cy="24" r="6.4" fill={`url(#${uid}g)`} />
        <path d="M24 17.6a6.4 6.4 0 0 1 6.2 4.8 6.4 6.4 0 0 0-12.4 0A6.4 6.4 0 0 1 24 17.6Z" fill={`url(#${uid}h)`} />
        <circle cx="24" cy="24" r="2.3" fill="#fff" opacity=".95" />
      </>
    )}
  </Lienzo>
);

// ── Comunidad ─────────────────────────────────────────────────────────────
export const IcComunidad: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.indigo} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41.5" rx="14" ry="3.2" fill={TONOS.indigo.o} opacity=".2" />
        <path d="M24.5 6h13A5.5 5.5 0 0 1 43 11.5v8a5.5 5.5 0 0 1-5.5 5.5H34l-5 5v-5h-4.5A5.5 5.5 0 0 1 19 19.5v-8A5.5 5.5 0 0 1 24.5 6Z" fill={TONOS.violeta.c} opacity=".9" />
        <path d="M10.5 15h13a5.5 5.5 0 0 1 5.5 5.5v8a5.5 5.5 0 0 1-5.5 5.5H19l-5 5v-5h-3.5A5.5 5.5 0 0 1 5 28.5v-8A5.5 5.5 0 0 1 10.5 15Z" fill={`url(#${uid}g)`} />
        <path d="M10.5 15h13a5.5 5.5 0 0 1 5.5 5.5V22H5v-1.5A5.5 5.5 0 0 1 10.5 15Z" fill={`url(#${uid}h)`} />
        <g fill="#fff">
          <circle cx="12.5" cy="24.5" r="2" />
          <circle cx="19" cy="24.5" r="2" />
          <circle cx="25.5" cy="24.5" r="2" />
        </g>
      </>
    )}
  </Lienzo>
);

// ── Resolucion ────────────────────────────────────────────────────────────
// Se busca por RUTA, no por nombre: el administrador puede renombrar
// "Bailarines" a "Bailarinas y bailarines" y el icono debe seguirle. La ruta
// dice a donde lleva la casilla, que es lo que el icono representa.
//
// Si no casa ninguna, se devuelve null y quien llama pinta el emoji. Una
// categoria nueva nunca se queda sin nada.
// ── Academias ─────────────────────────────────────────────────────────────
// Un birrete, no otro edificio. `/venues?type=Studio` casa con `^\/venues`,
// asi que sin una entrada propia ANTES de esa, Academias pintaria el mismo
// dibujo que Discotecas: justo la queja de "todas las categorias iguales".
export const IcAcademias: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.indigo} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41" rx="12" ry="3.4" fill={TONOS.indigo.o} opacity=".2" />
        <path d="M24 9 44 18.5 24 28 4 18.5 24 9Z" fill={`url(#${uid}g)`} />
        <path d="M24 9 44 18.5 24 23 4 18.5 24 9Z" fill={`url(#${uid}h)`} />
        <path d="M12 23v8.5c0 3.6 5.4 6.5 12 6.5s12-2.9 12-6.5V23l-12 5.6L12 23Z" fill={TONOS.indigo.o} />
        <path d="M12 23v3.4c0 3.6 5.4 6.5 12 6.5s12-2.9 12-6.5V23l-12 5.6L12 23Z" fill="#fff" opacity=".16" />
        <path d="M41 20v9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".9" />
        <circle cx="41" cy="30.6" r="2.4" fill="#fff" />
      </>
    )}
  </Lienzo>
);

// ── Profesores ────────────────────────────────────────────────────────────
// Pizarra con la figura que explica. NO un microfono: `/artistas?tipo=...`
// caia en IcArtistas y Profesores salia identico a Artistas.
export const IcProfesores: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.verde} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41.5" rx="13" ry="3.4" fill={TONOS.verde.o} opacity=".2" />
        <rect x="9" y="6" width="30" height="21" rx="3" fill={`url(#${uid}g)`} />
        <rect x="9" y="6" width="30" height="9" rx="3" fill={`url(#${uid}h)`} />
        <g stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".75">
          <path d="M14 13h13M14 18h9" />
        </g>
        <path d="M31.5 19.5a3.5 3.5 0 1 1 0-.01Z" fill="#fff" opacity=".85" />
        <circle cx="18" cy="31.5" r="4.2" fill={TONOS.verde.o} />
        <path d="M11.5 41.5v-3.2a6.5 6.5 0 0 1 13 0v3.2Z" fill={TONOS.verde.o} />
        <path d="M26 33.5 35 28" stroke={TONOS.verde.o} strokeWidth="2.8" strokeLinecap="round" />
      </>
    )}
  </Lienzo>
);

// ── Clases ────────────────────────────────────────────────────────────────
// Pantalla con el boton de reproducir: las 6 de `class_offerings` son online.
export const IcClases: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.cielo} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41" rx="14" ry="3.2" fill={TONOS.cielo.o} opacity=".2" />
        <rect x="6" y="8" width="36" height="24" rx="3.5" fill={`url(#${uid}g)`} />
        <rect x="6" y="8" width="36" height="10" rx="3.5" fill={`url(#${uid}h)`} />
        <rect x="9.5" y="11.5" width="29" height="17" rx="1.8" fill="#fff" opacity=".2" />
        <path d="M21 15.5 30.5 20 21 24.5Z" fill="#fff" />
        <path d="M14 38h20" stroke={TONOS.cielo.o} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M24 32v6" stroke={TONOS.cielo.o} strokeWidth="3.4" strokeLinecap="round" />
      </>
    )}
  </Lienzo>
);

// ── Festivales ────────────────────────────────────────────────────────────
// Carpa con banderines. NO una entrada: `/eventos?cat=Festival` casa con
// `^\/eventos` y saldria el mismo boleto VIP que Eventos.
export const IcFestivales: React.FC<PropsIcono> = ({ size = 32, className }) => (
  <Lienzo t={TONOS.ambar} size={size} className={className}>
    {uid => (
      <>
        <ellipse cx="24" cy="41" rx="14" ry="3.2" fill={TONOS.ambar.o} opacity=".2" />
        <path d="M24 5v5" stroke={TONOS.ambar.o} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24" cy="4.5" r="2.4" fill={TONOS.ambar.a} />
        <path d="M24 9 43 24v14H5V24L24 9Z" fill={`url(#${uid}g)`} />
        <path d="M24 9 43 24H5L24 9Z" fill={`url(#${uid}h)`} />
        <path d="M24 9 33 24h-6l-3 14-3-14h-6L24 9Z" fill="#fff" opacity=".28" />
        <path d="M18 38V26a6 6 0 0 1 12 0v12Z" fill={TONOS.ambar.o} />
        <path d="M18 38V28a6 6 0 0 1 12 0v10Z" fill="#fff" opacity=".18" />
        <g fill={TONOS.ambar.a}>
          <circle cx="9.5" cy="30" r="2" /><circle cx="38.5" cy="30" r="2" />
        </g>
      </>
    )}
  </Lienzo>
);

const POR_RUTA: Array<[RegExp, React.FC<PropsIcono>]> = [
  [/^\/cerca/,                   IcCerca],
  [/^\/mapa/,                    IcCerca],
  // Las entradas MAS ESPECIFICAS van primero: el bucle devuelve la primera
  // que casa, asi que `^\/venues` se comeria `/venues?type=Studio` y
  // `^\/artistas` se comeria `?tipo=instructor`.
  [/^\/venues\?type=Studio/i,    IcAcademias],
  [/^\/venues/,                  IcCiudades],
  [/^\/eventos\?cat=Festival/i,  IcFestivales],
  [/^\/eventos/,                 IcEventos],
  [/^\/artistas\?tipo=dancer/,   IcBailarines],
  [/^\/artistas\?tipo=instructor/, IcProfesores],
  [/^\/artistas/,                IcArtistas],
  [/^\/clases/,                  IcClases],
  [/^\/marketplace/,             IcMarketplace],
  [/^\/promocionate/,            IcPromociona],
  [/^\/live/,                    IcDirecto],
  [/^\/comunidad/,               IcComunidad],
  [/^\/muro/,                    IcComunidad],
  [/^\/chat/,                    IcComunidad],
];

export function iconoDeCategoria(route: string): React.FC<PropsIcono> | null {
  const r = (route || '').trim();
  for (const [patron, Icono] of POR_RUTA) if (patron.test(r)) return Icono;
  return null;
}

/** Pinta el icono ilustrado de la categoria, o el emoji si no tiene. */
export const IconoCategoria: React.FC<{
  route: string;
  emoji: string;
  size?: number;
  className?: string;
}> = ({ route, emoji, size = 32, className }) => {
  const Icono = iconoDeCategoria(route);
  if (!Icono) return <span className={className} style={{ fontSize: size * 0.72, lineHeight: 1 }}>{emoji}</span>;
  return <Icono size={size} className={className} />;
};

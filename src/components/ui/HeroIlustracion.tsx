import React, { useId } from 'react';

// ── Ilustracion del hero del home ─────────────────────────────────────────
//
// La referencia que pidio la propietaria pone una escena ilustrada bajo el
// titular. Aqui la escena es la nuestra: el skyline de noche de un barrio de
// clubes y la pareja de la marca bailando delante. Ni coches ni un parque de
// dia, que es lo que trae la referencia y no es de lo que va esto.
//
// VA DEBAJO DEL TITULAR, NO DETRAS, y es una decision, no una casualidad.
// Poner una ilustracion detras del texto es justo lo que baja el contraste sin
// que se note, que en este proyecto ya ha pasado varias veces. Como banda
// inferior no puede tocar la legibilidad del titular: no hay texto encima.
//
// La pareja es LA MISMA del icono de la app y del splash. No se dibuja una
// nueva: es lo que mantiene el conjunto reconocible de la tienda a la portada.
//
// En SVG y no PNG: es un degradado con siluetas, asi que en PNG pesaria cientos
// de kB y haria falta la version @2x para pantallas retina. Es el mismo criterio
// que `public/placeholder/`.

export const HeroIlustracion: React.FC<{ className?: string }> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 400 110" preserveAspectRatio="xMidYMax slice"
      className={className} aria-hidden="true" focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}cielo`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand-secondary))" stopOpacity=".00" />
          <stop offset="1" stopColor="rgb(var(--brand-secondary))" stopOpacity=".20" />
        </linearGradient>
        <linearGradient id={`${uid}lejos`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand-secondary))" stopOpacity=".30" />
          <stop offset="1" stopColor="rgb(var(--brand-secondary))" stopOpacity=".14" />
        </linearGradient>
        <linearGradient id={`${uid}cerca`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--brand))" stopOpacity=".55" />
          <stop offset="1" stopColor="rgb(var(--brand))" stopOpacity=".30" />
        </linearGradient>
        <radialGradient id={`${uid}foco`} cx=".5" cy="1" r=".75">
          <stop offset="0" stopColor="rgb(var(--brand))" stopOpacity=".28" />
          <stop offset="1" stopColor="rgb(var(--brand))" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="400" height="110" fill={`url(#${uid}cielo)`} />

      {/* skyline lejano */}
      <g fill={`url(#${uid}lejos)`}>
        <rect x="4"   y="46" width="26" height="64" rx="2" />
        <rect x="34"  y="62" width="18" height="48" rx="2" />
        <rect x="56"  y="38" width="30" height="72" rx="2" />
        <rect x="120" y="54" width="22" height="56" rx="2" />
        <rect x="146" y="42" width="28" height="68" rx="2" />
        <rect x="246" y="50" width="24" height="60" rx="2" />
        <rect x="274" y="36" width="20" height="74" rx="2" />
        <rect x="330" y="58" width="26" height="52" rx="2" />
        <rect x="360" y="44" width="34" height="66" rx="2" />
      </g>

      {/* ventanas encendidas: lo que convierte una silueta en "de noche" */}
      <g fill="#FDE68A" opacity=".55">
        {[
          [9, 54], [18, 54], [9, 66], [18, 72], [61, 46], [70, 46], [78, 58],
          [61, 66], [126, 62], [135, 74], [151, 50], [160, 62], [168, 50],
          [251, 58], [260, 70], [279, 44], [288, 56], [279, 68],
          [335, 66], [344, 78], [365, 52], [375, 64], [385, 52],
        ].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="5" height="6" rx="1" opacity={i % 3 === 0 ? 1 : 0.55} />
        ))}
      </g>

      {/* el foco del escenario, que es lo que junta la escena */}
      <ellipse cx="200" cy="110" rx="108" ry="58" fill={`url(#${uid}foco)`} />

      {/* fachadas cercanas, a los lados, para que la pareja quede en el centro */}
      <g fill={`url(#${uid}cerca)`}>
        <rect x="92"  y="72" width="24" height="38" rx="3" />
        <rect x="178" y="80" width="18" height="30" rx="3" opacity=".5" />
        <rect x="300" y="68" width="26" height="42" rx="3" />
      </g>

      {/* la pareja de la marca */}
      <g fill="rgb(var(--brand))" opacity=".92">
        {/* el */}
        <circle cx="186" cy="52" r="6" />
        <path d="M186 59.5c-4.6 0-7.7 2.9-8.3 7.2l-2.1 11.4a2.3 2.3 0 0 0 4.4 1.2l2.6-6.7v8.2l-4.7 19a2.6 2.6 0 0 0 4.8 1.9l5.2-13 4 12.8a2.6 2.6 0 0 0 4.9-1.7l-4.6-19v-11l5 5.2a2.3 2.3 0 0 0 3.3-3.3l-7.1-7.3a8.5 8.5 0 0 0-7.4-4.9Z" />
        {/* ella */}
        <circle cx="215" cy="49" r="5.6" />
        <path d="M215 56c-3.9 0-6.5 2.2-7.4 5.6l-3.4 9.9a2.2 2.2 0 0 0 4 1.7l2.5-5.2v7.3h10v-8.8l3.4 4.7a2.2 2.2 0 0 0 3.6-2.6l-4.4-7a8 8 0 0 0-6.8-5.6Z" />
        <path d="M210.7 75.3h10l4.6 15.2a2 2 0 0 1-1.9 2.6h-15.4a2 2 0 0 1-1.9-2.6Z" />
      </g>
      <path d="M210.7 75.3h10l1 3.4h-12Z" fill="#fff" opacity=".3" />
    </svg>
  );
};

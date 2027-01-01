import L from 'leaflet';

// Pines del mapa, dibujados en SVG.
//
// Antes se hacían con dos rotaciones CSS encajadas: el contenedor giraba −45º
// para formar la gota y la foto giraba +45º dentro para volver a estar
// derecha, todo con overflow:hidden. El navegador tiene que rasterizar y
// remuestrear esa imagen dos veces, y ahí se perdía la nitidez: las caras
// salían emborronadas y los bordes dentados. La sombra, que giraba con el
// contenedor, caía en diagonal y dejaba esas manchas negras alrededor.
//
// En SVG no gira nada. La gota es un trazado, la foto va recortada con un
// clipPath circular, y el navegador rasteriza una sola vez a la densidad real
// de la pantalla. La sombra es un drop-shadow sobre un elemento sin rotar, así
// que cae hacia abajo como debe.
//
// El emoji se dibuja SIEMPRE debajo de la foto. Si la imagen no carga —enlace
// roto, dominio caído— no hace falta ningún onerror: simplemente se ve el
// emoji que ya estaba detrás.
//
// La sombra es suave a propósito. En una ciudad con muchos locales los pines
// caen unos encima de otros, y una sombra marcada se suma consigo misma hasta
// formar un borrón negro alrededor del grupo. Floja, un montón de pines sigue
// leyéndose como un montón de pines.

let secuencia = 0;

export interface OpcionesPin {
  color: string;
  emoji?: string;
  /** Iniciales o número, para pines sin foto que tampoco llevan emoji. */
  texto?: string;
  foto?: string;
  seleccionado?: boolean;
  /** Clase extra para el contenedor, por si hace falta animarlo. */
  clase?: string;
}

export function pinMapa(o: OpcionesPin): L.DivIcon {
  const sel = !!o.seleccionado;
  // Subidos de 38/46 a 44/58 el 1/1/2027. A 38 px la foto del local queda en
  // 26 px reales y no se distingue de quien sea; el salto al seleccionar era
  // ademas de solo 8 px, o sea casi invisible. Ahora el elegido destaca.
  const ancho = sel ? 58 : 44;
  const alto = Math.round(ancho * (56 / 44));
  const id = `bnpin${++secuencia}`;

  // El trazado vive en un lienzo de 44 × 56. La punta está en (22, 55) y el
  // círculo de la cabeza tiene centro (22, 21) y radio 19.
  const gota = 'M22 55C22 55 41 33.5 41 21A19 19 0 1 0 3 21C3 33.5 22 55 22 55Z';

  const centro = o.foto
    ? `<image href="${o.foto}" x="7" y="6" width="30" height="30"
         clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice" />
       <circle cx="22" cy="21" r="15" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" />`
    : '';

  const bajoLaFoto = o.texto
    ? `<text x="22" y="21" text-anchor="middle" dominant-baseline="central"
         font-family="Nunito, system-ui, sans-serif" font-weight="800"
         font-size="${o.texto.length > 2 ? 11 : 14}" fill="#fff">${o.texto}</text>`
    : `<text x="22" y="21" text-anchor="middle" dominant-baseline="central"
         font-size="16">${o.emoji || '📍'}</text>`;

  return L.divIcon({
    className: `bn-pin ${o.clase || ''}`,
    html: `<svg width="${ancho}" height="${alto}" viewBox="0 0 44 56"
        xmlns="http://www.w3.org/2000/svg"
        style="display:block;filter:drop-shadow(0 2px 2.5px rgba(0,0,0,.26));overflow:visible">
        <defs><clipPath id="${id}"><circle cx="22" cy="21" r="15"/></clipPath></defs>
        <path d="${gota}" fill="${o.color}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
        ${bajoLaFoto}
        ${centro}
      </svg>`,
    iconSize: [ancho, alto],
    iconAnchor: [ancho / 2, alto],
    popupAnchor: [0, -alto + 6],
  });
}

export default pinMapa;

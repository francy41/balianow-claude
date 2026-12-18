// Mosaicos del mapa — MapTiler.
//
// Hasta ahora los cuatro mapas de la web tiraban de CARTO sin clave. CARTO ya
// la exige: los mosaicos siguen llegando, pero con un "API KEY REQUIRED"
// estampado encima. No es que el mapa se rompa, es que sale marcado, que para
// una web comercial es peor.
//
// La clave NO va en el código. Se lee de `VITE_MAPTILER_KEY`, que vive en el
// panel de Cloudflare (Settings → Environment variables) igual que el resto de
// variables `VITE_`. Vite la incrusta en el bundle al construir, así que es una
// clave pública por definición: hay que restringirla por dominio en el panel de
// MapTiler (Account → Keys → allowed origins), no confiar en que nadie la vea.
//
// Sin clave NO se cae nada: se vuelve a CARTO, que es exactamente lo que hay
// hoy. Así el día que se ponga la variable el mapa se limpia solo, y mientras
// tanto no hay ninguna regresión.

const CLAVE = (import.meta.env.VITE_MAPTILER_KEY as string | undefined)?.trim() || '';

export const hayClaveMapa = CLAVE.length > 0;

// `dataviz` y `dataviz-dark` son los estilos sobrios de MapTiler, los que menos
// compiten con los marcadores; son los parientes directos de los `voyager` y
// `dark_all` de CARTO que había antes, así que los mapas no cambian de carácter.
const ESTILOS = { claro: 'dataviz', oscuro: 'dataviz-dark' } as const;

export type TonoMapa = keyof typeof ESTILOS;

const RESPALDO: Record<TonoMapa, string> = {
  claro: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  oscuro: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
};

export function urlMosaicos(tono: TonoMapa = 'claro'): string {
  if (!hayClaveMapa) return RESPALDO[tono];
  // {r} es el sufijo de pantalla retina que pone Leaflet ("@2x"); MapTiler lo
  // sirve, así que en móviles buenos el mapa no se ve borroso.
  return `https://api.maptiler.com/maps/${ESTILOS[tono]}/{z}/{x}/{y}{r}.png?key=${CLAVE}`;
}

// La atribución es obligatoria en las condiciones de ambos proveedores, y la de
// OpenStreetMap lo es siempre porque los datos vienen de ahí.
export const ATRIBUCION_MAPA = hayClaveMapa
  ? '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  : '&copy; <a href="https://carto.com/" target="_blank" rel="noopener">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

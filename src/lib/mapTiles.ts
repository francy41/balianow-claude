import { useState as useReactState, useEffect as useReactEffect } from 'react';
import { supabase } from './supabase';

// Mosaicos del mapa. Admite DOS proveedores, y el orden importa.
//
// CARTO exige clave para las teselas raster desde el 25/09/2026: los mosaicos
// siguen llegando, pero con un "API KEY REQUIRED" estampado encima. No es que
// el mapa se rompa, es que sale marcado, que para una web comercial es peor.
//
// **CARTO es la vía recomendada aquí, no MapTiler.** El plan gratuito de
// MapTiler es **solo para uso NO comercial**, y BailaNow es un negocio: usarlo
// gratis incumpliría sus condiciones. La clave de CARTO, en cambio, es gratis,
// **no hace falta crear cuenta** (se pide en carto.com/basemaps/apikey y llega
// por correo), y su tramo gratuito **comercial** es de 1 millón de teselas al
// mes. Con el tráfico de hoy eso no se roza. MapTiler se deja soportado por si
// algún día se contrata su plan de pago.
//
// Ninguna clave va en el código. Se leen de `VITE_CARTO_KEY` y
// `VITE_MAPTILER_KEY`, que viven en **Vercel** (Settings → Environment
// Variables), que es quien sirve bailanow.com — NO en el panel de Cloudflare,
// que solo construye el despliegue de respaldo. Vite las incrusta en el bundle
// al construir, así que son públicas por definición: hay que restringirlas por
// dominio en el panel del proveedor, no confiar en que nadie las vea.
//
// Sin ninguna clave NO se cae nada: se sirve CARTO sin clave, o sea el mapa
// marcado que hay hoy. Es feo a propósito y no se disimula — no hay ninguna
// alternativa sin clave cuyas condiciones permitan un uso comercial como este.

const CLAVE_MAPTILER = (import.meta.env.VITE_MAPTILER_KEY as string | undefined)?.trim() || '';
const CLAVE_CARTO = (import.meta.env.VITE_CARTO_KEY as string | undefined)?.trim() || '';

export const hayClaveMapa = CLAVE_MAPTILER.length > 0 || CLAVE_CARTO.length > 0;

// `dataviz` y `dataviz-dark` son los estilos sobrios de MapTiler, los que menos
// compiten con los marcadores; son los parientes directos de los `voyager` y
// `dark_all` de CARTO que había antes, así que los mapas no cambian de carácter.
const ESTILOS = { claro: 'dataviz', oscuro: 'dataviz-dark' } as const;

export type TonoMapa = keyof typeof ESTILOS;

// Estilos de CARTO equivalentes a los de MapTiler, para que el mapa tenga el
// mismo carácter con cualquiera de los dos proveedores.
const ESTILOS_CARTO: Record<TonoMapa, string> = { claro: 'rastertiles/voyager', oscuro: 'dark_all' };

// La clave de CARTO también se puede guardar en `site_config.mapa_carto_key`,
// y esa es la vía pensada para el propietario: pegarla en el panel y listo,
// sin tocar Vercel y sin volver a desplegar. La variable de entorno tiene
// preferencia si existe. No es menos seguro guardarla aquí: la clave acaba en
// el navegador de cualquier modo (quien protege es la restricción por dominio
// del panel de CARTO), y `site_config` ya sirve otros valores públicos.
let claveGuardada = '';
const oyentes = new Set<() => void>();
let yaPedida = false;

async function pedirClaveGuardada() {
  if (yaPedida) return;
  yaPedida = true;
  try {
    const { data } = await supabase
      .from('site_config').select('value').eq('key', 'mapa_carto_key').maybeSingle();
    const v = typeof data?.value === 'string' ? data.value : ((data?.value as any)?.v ?? '');
    claveGuardada = String(v || '').trim();
  } catch {
    claveGuardada = '';
  }
  if (claveGuardada) oyentes.forEach(avisar => avisar());
}

export function urlMosaicos(tono: TonoMapa = 'claro'): string {
  // {r} es el sufijo de pantalla retina que pone Leaflet ("@2x"); los dos
  // proveedores lo sirven, así que en móviles buenos el mapa no se ve borroso.
  if (CLAVE_MAPTILER) {
    return `https://api.maptiler.com/maps/${ESTILOS[tono]}/{z}/{x}/{y}{r}.png?key=${CLAVE_MAPTILER}`;
  }
  // La URL que documenta CARTO para raster con clave no lleva `{s}` ni `{r}`.
  // De los dos que arrastrábamos se quitó uno y se conservó el otro:
  //
  // - `{s}` FUERA. Repartía las peticiones entre a./b./c., un apaño para el
  //   límite de conexiones por dominio de HTTP/1 que con HTTP/2 no aporta nada.
  // - `{r}` SE QUEDA, pero solo porque está comprobado. Leaflet lo expande a
  //   "@2x" siempre que la pantalla sea retina (leaflet-src.js:12201), sin
  //   depender de `detectRetina`, que aquí no se usa. O sea que si el endpoint
  //   con clave no sirviera @2x, el mapa se rompería en los MÓVILES y se vería
  //   perfecto en un escritorio. Probado contra CARTO pidiendo las dos teselas:
  //   normal 5641 bytes · @2x 14641 bytes · sin clave 2049 bytes con cabecera
  //   `retry-after` (esa es la tesela con la marca "API KEY REQUIRED"). Las dos
  //   con clave responden de verdad, así que el móvil las ve nítidas.
  //
  // Si algún día el mapa sale en blanco solo en móviles, esto es lo primero
  // que hay que mirar: quitar `{r}` deja teselas normales en todas partes.
  const base = `https://basemaps.cartocdn.com/${ESTILOS_CARTO[tono]}/{z}/{x}/{y}{r}.png`;
  const clave = CLAVE_CARTO || claveGuardada;
  return clave ? `${base}?key=${clave}` : base;
}

// Úsalo en lugar de `urlMosaicos` dentro de un componente: devuelve la misma
// URL, pero vuelve a pintar cuando llega la clave guardada en `site_config`.
// Como todo hook, va en la PRIMERA línea del componente, nunca después de un
// `return` condicional — este proyecto ya se cayó entero por eso una vez.
export function useUrlMosaicos(tono: TonoMapa = 'claro'): string {
  const [, repintar] = useReactState(0);
  useReactEffect(() => {
    if (CLAVE_MAPTILER || CLAVE_CARTO) return;
    const avisar = () => repintar(n => n + 1);
    oyentes.add(avisar);
    void pedirClaveGuardada();
    return () => { oyentes.delete(avisar); };
  }, []);
  return urlMosaicos(tono);
}

// La atribución es obligatoria en las condiciones de los dos proveedores, y la
// de OpenStreetMap lo es siempre porque los datos vienen de ahí.
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
export const ATRIBUCION_MAPA = CLAVE_MAPTILER
  ? `&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">MapTiler</a> ${OSM}`
  : `&copy; <a href="https://carto.com/" target="_blank" rel="noopener">CARTO</a> ${OSM}`;

// Tono del mapa según el tema de la app. `html.dark` es la fuente de verdad
// (la pone DarkModeToggle y también el store), así que se observa esa clase en
// vez de duplicar el estado: así el mapa cambia en el mismo instante que el
// resto de la página, sin recargar.
export function useTonoMapa(): TonoMapa {
  const leer = (): TonoMapa =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? 'oscuro' : 'claro';
  const [tono, setTono] = useReactState<TonoMapa>(leer);
  useReactEffect(() => {
    const obs = new MutationObserver(() => setTono(leer()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setTono(leer());
    return () => obs.disconnect();
  }, []);
  return tono;
}

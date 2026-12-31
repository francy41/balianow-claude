/**
 * HomeDiscoverMap — el mapa de fondo de "Planes de baile" en la portada.
 *
 * Vive en su propio fichero para poder cargarse con `React.lazy`. El motivo es
 * medido, no estético: `react-leaflet` + `leaflet` pesan **152 kB** y se
 * descargaban SIEMPRE al entrar en la portada, que es por donde entra casi
 * todo el mundo — un 18% del JavaScript de esa página, para un mapa que aquí
 * es decoración de fondo detrás de un degradado y de un bloque de texto.
 *
 * Se puede diferir sin que se note porque **el respaldo ya existía y es el
 * mismo**: cuando no hay pines, la portada pinta ese degradado en lugar del
 * mapa. Así que mientras el trozo se descarga se enseña exactamente lo que ya
 * se enseñaba en ese caso, no un hueco ni un esqueleto nuevo.
 *
 * Todo lo que depende de Leaflet tiene que estar DENTRO de este fichero
 * (los iconos de pin incluidos, que llaman a `L.divIcon`): si algo de esto se
 * queda en `HomePage.tsx`, el import vuelve al trozo principal y el diferido
 * deja de servir para nada, sin que nada falle a la vista.
 */
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useUrlMosaicos, ATRIBUCION_MAPA } from '../lib/mapTiles';
import MapErrorBoundary from './MapErrorBoundary';
import MapaFondoFallback from './MapaFondoFallback';

export interface HomeMapPin {
  id: string;
  lat: number;
  lng: number;
  kind: 'plan' | 'venue' | 'evento' | 'vivo';
  route: string;
}

// Un pin distinto (color + alarma parpadeante) por categoría, para que se
// reconozcan a simple vista con los mismos colores que las insignias.
const discoverPin = (ringClass: string, gradClass: string) => L.divIcon({
  className: '',
  html: `<div class="relative w-4 h-4"><span class="animate-ping absolute inline-flex h-full w-full rounded-full ${ringClass} opacity-80"></span><span class="relative inline-flex rounded-full h-4 w-4 bg-gradient-to-br ${gradClass} ring-2 ring-white shadow-lg"></span></div>`,
  iconSize: [16, 16], iconAnchor: [8, 8],
});

const DISCOVER_PIN_ICON: Record<HomeMapPin['kind'], L.DivIcon> = {
  plan:   discoverPin('bg-pink-300', 'from-brand to-brand-secondary'),
  venue:  discoverPin('bg-rose-300', 'from-rose-500 to-pink-700'),
  evento: discoverPin('bg-rose-300', 'from-rose-500 to-fuchsia-700'),
  vivo:   discoverPin('bg-red-300', 'from-red-500 to-rose-700'),
};

// Encuadra automáticamente TODOS los pines reales. Sin esto, si dos elementos
// están en ciudades lejanas (Madrid y La Habana), el centro medio con zoom fijo
// deja casi todos los pines fuera de la vista.
const FitDiscoverPins: React.FC<{ pins: { lat: number; lng: number }[] }> = ({ pins }) => {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize();
      if (pins.length === 1) map.setView([pins[0].lat, pins[0].lng], 12);
      else if (pins.length > 1) map.fitBounds(pins.map(p => [p.lat, p.lng]) as any, { padding: [28, 28], maxZoom: 11 });
    }, 150);
    return () => clearTimeout(t);
  }, [pins, map]);
  return null;
};

const HomeDiscoverMap: React.FC<{
  pins: HomeMapPin[];
  center: [number, number];
  onPinClick: (route: string) => void;
}> = ({ pins, center, onPinClick }) => {
  const urlMapa = useUrlMosaicos('oscuro');
  return (
    <MapErrorBoundary fallback={<MapaFondoFallback />}>
      {/* La atribución está encendida: CARTO y OpenStreetMap la exigen en sus
          condiciones, y este mapa sirve sus mosaicos aunque aquí haga de
          fondo. Es una línea diminuta en la esquina; apagarla sería usar el
          mapa fuera de licencia. */}
      <MapContainer center={center} zoom={pins.length > 1 ? 6 : 12} style={{ width: '100%', height: '100%' }}
        zoomControl={false} scrollWheelZoom={false}>
        <TileLayer key={urlMapa} url={urlMapa} attribution={ATRIBUCION_MAPA} />
        <FitDiscoverPins pins={pins} />
        {pins.map(p => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={DISCOVER_PIN_ICON[p.kind]}
            eventHandlers={{ click: () => onPinClick(p.route) }} />
        ))}
      </MapContainer>
    </MapErrorBoundary>
  );
};

export default HomeDiscoverMap;

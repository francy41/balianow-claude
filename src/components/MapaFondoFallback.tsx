import React from 'react';

/**
 * El degradado que hace de fondo donde iría un mapa: cuando no hay pines que
 * pintar, cuando el mapa falla, y mientras se descarga el trozo de Leaflet.
 *
 * Vive en su PROPIO fichero a propósito. Si se exportara desde
 * `HomeDiscoverMap.tsx`, importarlo en la portada metería ese módulo —y con él
 * los 152 kB de Leaflet— en el paquete principal otra vez, y la carga diferida
 * dejaría de servir para nada sin que nada fallara a la vista.
 */
const MapaFondoFallback: React.FC = () => (
  <div className="absolute inset-0 bg-gradient-to-br from-brand via-[#BE185D] to-brand-deep" />
);

export default MapaFondoFallback;

/**
 * Genera los marcadores de posición de las tarjetas (`public/placeholder/`).
 *
 * WHY existe: el respaldo de `AppImage` eran cuatro URLs de Unsplash enlazadas
 * en caliente. Funciona hasta que Unsplash deja de servirlas, y entonces se
 * queda sin imagen media web sin que nadie se entere — el mismo problema que
 * el modelo VRM de pixiv. Estas salen del propio dominio.
 *
 * WHY SVG y no PNG: esto es un degradado con una silueta encima. En PNG el
 * paisaje salía a 575 KB (el PNG comprime fatal los degradados suaves) y había
 * que generar el doble de tamaño para las pantallas retina; en SVG son 2 KB y
 * se ve nítido a cualquier tamaño. El resto de gráficos del proyecto van en
 * PNG porque Play Store lo EXIGE; aquí no lo exige nadie.
 *
 * WHY no afecta a WhatsApp: estas imágenes solo las pinta nuestra web en un
 * `<img>`. La vista previa al compartir usa `og-default.png`, que sigue en PNG
 * — ahí sí importa que cualquier rastreador lo sepa pintar.
 *
 * WHY sin texto: se ven a 150 px en una rejilla y la web está en varios
 * idiomas. Un rótulo ahí no se lee y además habría que traducirlo.
 *
 * WHY oscuro: las tarjetas pintan encima `bg-gradient-to-t from-black/55` y el
 * nombre del local en blanco. Sobre un fondo claro ese texto no se leería.
 *
 * El dibujo es el MISMO de `store-assets/fuentes/_pareja.svg`, que es el del
 * icono: no se inventa una ilustración nueva para esto.
 *
 * Uso: node scripts/render-placeholders.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const F = (p) => resolve(raiz, p);

// La pareja viene dibujada sobre un lienzo de 1024 y ocupa de ~282 a ~766 en X
// y de ~264 a ~744 en Y. Se centra por su caja real, no por la del lienzo, o
// queda descolgada hacia abajo.
const PAREJA = readFileSync(F('store-assets/fuentes/_pareja.svg'), 'utf8').trim();
const CAJA = { x: 282, y: 264, w: 484, h: 480 };

/** Un SVG para cualquier proporción, desde una sola fuente. */
function svg(w, h) {
  // La pareja ocupa el 46% del lado corto: lo justo para leerse como marca de
  // agua sin competir con el texto que la tarjeta pinta encima.
  const escala = (Math.min(w, h) * 0.46) / Math.max(CAJA.w, CAJA.h);
  const dx = w / 2 - (CAJA.x + CAJA.w / 2) * escala;
  const dy = h / 2 - (CAJA.y + CAJA.h / 2) * escala;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="BailaNow">
  <defs>
    <linearGradient id="f" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3B0A22"/>
      <stop offset=".55" stop-color="#27121C"/>
      <stop offset="1" stop-color="#1A0E16"/>
    </linearGradient>
    <radialGradient id="a" cx=".24" cy=".16" r=".85">
      <stop offset="0" stop-color="#D91177" stop-opacity=".30"/>
      <stop offset="1" stop-color="#D91177" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="b" cx=".86" cy=".92" r=".7">
      <stop offset="0" stop-color="#C026D3" stop-opacity=".22"/>
      <stop offset="1" stop-color="#C026D3" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#f)"/>
  <rect width="${w}" height="${h}" fill="url(#a)"/>
  <rect width="${w}" height="${h}" fill="url(#b)"/>
  <g transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)}) scale(${escala.toFixed(5)})" opacity=".13">
${PAREJA}
  </g>
</svg>
`;
}

// Las cuatro proporciones que pide `AppImage`. Al ser SVG el tamaño solo fija
// la proporción: se dibuja nítido a cualquier escala.
const TRABAJOS = [
  { f: 'public/placeholder/landscape.svg', w: 800, h: 450 },
  { f: 'public/placeholder/portrait.svg',  w: 400, h: 600 },
  { f: 'public/placeholder/square.svg',    w: 400, h: 400 },
  { f: 'public/placeholder/cover.svg',     w: 1200, h: 500 },
];

for (const t of TRABAJOS) {
  const contenido = svg(t.w, t.h);
  mkdirSync(dirname(F(t.f)), { recursive: true });
  writeFileSync(F(t.f), contenido);
  console.log(`  ${t.f}  ${t.w}x${t.h}  ${(contenido.length / 1024).toFixed(1)} KB`);
}

console.log('Listo.');

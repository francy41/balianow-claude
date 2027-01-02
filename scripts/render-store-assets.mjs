/**
 * Renderiza los SVG de store-assets/fuentes/ a PNG con Chromium.
 *
 * WHY Chromium y no ImageMagick: ImageMagick sin librsvg rasteriza los SVG con
 * su propio motor y pierde degradados y bordes suavizados. Chromium dibuja
 * exactamente lo que se ve en la web, que es donde se diseñó.
 *
 * Uso: node scripts/render-store-assets.mjs
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const F = (p) => resolve(raiz, p);

const TRABAJOS = [
  // `icono-tienda` lleva la pareja más grande: Play solo redondea las esquinas
  // del 512, no aplica la máscara adaptativa, así que ahí sobra margen.
  // `alfa` fuerza RGBA de 32 bits. Google lo exige LITERALMENTE para el icono
  // de la tienda: «Archivo PNG de 32 bits (con alfa)». Chromium escribe RGB de
  // 24 bits cuando la imagen sale totalmente opaca, que es justo el caso de
  // este icono, así que sin este paso el fichero incumple la especificación.
  // El canal se añade OPACO: no se redondean las esquinas ni se recorta nada,
  // porque la máscara la aplica Play. Un icono que llegue ya redondeado se
  // redondea dos veces (ver CLAUDE.md).
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'store-assets/icon-512.png',                 w: 512,  h: 512, alfa: true },
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'store-assets/android/icono-512.png',        w: 512,  h: 512, alfa: true },
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'assets/icon.png',                           w: 1024, h: 1024 },
  // El primer plano adaptativo SÍ respeta la zona segura (círculo central del
  // 66%): los lanzadores de Android recortan todo lo que sobresalga.
  { svg: 'store-assets/fuentes/icono-foreground.svg', png: 'assets/icon-foreground.png',                w: 1024, h: 1024 },
  { svg: 'store-assets/fuentes/icono-background.svg', png: 'assets/icon-background.png',                w: 1024, h: 1024 },
  // LAS PANTALLAS DE INICIO YA NO SE GENERAN AQUÍ (2/1/2027).
  //
  // Pasaron a ser una composición fotográfica —el diseño oficial que entregó
  // la propietaria, con la pareja y el logotipo— y eso no se dibuja en SVG.
  // Las hace `scripts/splash-bienvenida.mjs` desde
  // `store-assets/fuentes/bienvenida-oficial.jpg`.
  //
  // SI SE VUELVEN A PONER AQUÍ, se pisan: este script escribe
  // `assets/splash.png` y lo haría en silencio, sin error, y el arranque de la
  // app volvería al dibujo anterior sin que nadie se entere.
  //
  // `splash.svg` y `splash-oscuro.svg` se quedan en la carpeta a propósito,
  // por si hay que volver atrás; ya no los usa nadie.
  { svg: 'store-assets/fuentes/portada.svg',          png: 'store-assets/feature-1024x500.png',         w: 1024, h: 500 },
  { svg: 'store-assets/fuentes/portada.svg',          png: 'store-assets/android/cabecera-1024x500.png',w: 1024, h: 500 },
];

// El Chromium que trae el entorno. La versión de playwright del proyecto no
// coincide con la descargada, así que se apunta al binario directamente.
const CHROMIUM = '/opt/pw-browsers/chromium';
const navegador = await chromium.launch(
  existsSync(CHROMIUM) ? { executablePath: CHROMIUM, args: ['--no-sandbox'] } : {},
);
for (const t of TRABAJOS) {
  const svg = readFileSync(F(t.svg), 'utf8');
  const pagina = await navegador.newPage({
    viewport: { width: t.w, height: t.h },
    // deviceScaleFactor 1: Play pide pixeles exactos, no el doble.
    deviceScaleFactor: 1,
  });
  await pagina.setContent(
    `<!doctype html><html><body style="margin:0;width:${t.w}px;height:${t.h}px">
       <div style="width:${t.w}px;height:${t.h}px">${svg
         .replace(/width="\d+"/, `width="${t.w}"`)
         .replace(/height="\d+"/, `height="${t.h}"`)}</div>
     </body></html>`,
    { waitUntil: 'load' },
  );
  mkdirSync(dirname(F(t.png)), { recursive: true });
  const buf = await pagina.screenshot({ omitBackground: true });

  // Recompresión SIN PÉRDIDA. Chromium escribe PNG rápido, no pequeño: la
  // pantalla de inicio clara le sale a 2018 KB y baja a 647 KB sin cambiar un
  // solo píxel.
  //
  // `palette: false` NO es decorativo y NO se puede quitar. `effort` solo lo
  // usa sharp en modo paleta, y pasarlo lo activaba: las cuatro imágenes de la
  // ficha salían como PNG de PALETA, que no es ni «32 bits con alfa» (lo que
  // Google exige para el icono) ni «24 bits sin alfa» (lo que exige para el
  // gráfico destacado). Es decir, la optimización rompía la conformidad que
  // arregló el commit anterior. Lo cazó la comprobación de tipo de color, no
  // la vista: las imágenes se ven idénticas.
  let salida = sharp(buf);
  if (t.alfa) salida = salida.ensureAlpha(1);
  const png = await salida.png({ compressionLevel: 9, palette: false }).toBuffer();
  writeFileSync(F(t.png), png);

  await pagina.close();
  const antes = Math.round(buf.length / 1024);
  const ahora = Math.round(png.length / 1024);
  console.log(`  ${t.png}  ${t.w}x${t.h}  ${ahora} KB${ahora < antes ? ` (de ${antes})` : ''}${t.alfa ? '  RGBA 32 bits' : ''}`);
}
await navegador.close();
console.log('Listo.');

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
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const F = (p) => resolve(raiz, p);

const TRABAJOS = [
  // `icono-tienda` lleva la pareja más grande: Play solo redondea las esquinas
  // del 512, no aplica la máscara adaptativa, así que ahí sobra margen.
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'store-assets/icon-512.png',                 w: 512,  h: 512 },
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'store-assets/android/icono-512.png',        w: 512,  h: 512 },
  { svg: 'store-assets/fuentes/icono-tienda.svg',     png: 'assets/icon.png',                           w: 1024, h: 1024 },
  // El primer plano adaptativo SÍ respeta la zona segura (círculo central del
  // 66%): los lanzadores de Android recortan todo lo que sobresalga.
  { svg: 'store-assets/fuentes/icono-foreground.svg', png: 'assets/icon-foreground.png',                w: 1024, h: 1024 },
  { svg: 'store-assets/fuentes/icono-background.svg', png: 'assets/icon-background.png',                w: 1024, h: 1024 },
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
  writeFileSync(F(t.png), buf);
  await pagina.close();
  console.log(`  ${t.png}  ${t.w}x${t.h}`);
}
await navegador.close();
console.log('Listo.');

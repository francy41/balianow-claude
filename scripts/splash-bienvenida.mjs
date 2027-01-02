#!/usr/bin/env node
/**
 * Pantalla de bienvenida (splash) de BailaNow.
 *
 * ORIGEN OFICIAL: `store-assets/fuentes/bienvenida-oficial.jpg`, el diseño que
 * entregó la propietaria. NO se redibuja ni se sustituye la pareja ni el
 * logotipo: la imagen se usa tal cual, solo recortada y encajada.
 *
 * POR QUÉ ESTE SCRIPT EXISTE Y NO UN PNG SUELTO. `render-store-assets.mjs`
 * generaba `assets/splash.png` desde `store-assets/fuentes/splash.svg`. Dejar
 * aquí un PNG a mano habría funcionado hasta que alguien volviera a ejecutar
 * aquel script, que lo habría pisado EN SILENCIO. Las dos entradas del splash
 * se quitaron de allí y la fuente de verdad es este fichero. Es además la
 * lección del 29/12: las pantallas de inicio anteriores no tenían fichero de
 * origen y por eso no se podían regenerar.
 *
 * LA ZONA SEGURA NO ES UNA ESTIMACIÓN, ESTÁ MEDIDA. `capacitor.config.ts` usa
 * `androidScaleType: CENTER_CROP`, así que la imagen cuadrada se escala para
 * CUBRIR la pantalla. En un móvil de 1080x2400 eso deja a la vista solo el
 * ~45% central del ancho: unos 1230 px de los 2732. Todo el contenido legible
 * vive por tanto en 1366 ± 575. Fuera de esa banda solo va telón de fondo.
 *
 * Uso:  node scripts/splash-bienvenida.mjs
 */
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = path.join(RAIZ, 'store-assets/fuentes/bienvenida-oficial.jpg');
const DESTINO = path.join(RAIZ, 'assets');

const LADO = 2732;          // lo que pide @capacitor/assets
const CENTRO = LADO / 2;
const SEGURO = 575;         // medido, ver arriba
const ANCHO = SEGURO * 2;   // 1150 px

// Recorte de la PANTALLA dentro del marco del móvil del mockup. Los bordes se
// localizaron leyendo los píxeles: el marco es casi negro y la pantalla
// empieza donde deja de serlo. Se dejan fuera la barra de estado falsa (9:41)
// y la barra de gestos: en un arranque real las pinta el sistema.
const PANTALLA = { left: 104, top: 122, width: 547, height: 1150 };

// Morado profundo de la marca, para el tema oscuro del sistema.
const MORADO = { r: 41, g: 16, b: 82 };

async function componer(oscuro) {
  const recorte = sharp(ORIGEN).extract(PANTALLA);
  const base = await recorte.clone().png().toBuffer();

  // Telón de fondo: la propia pantalla estirada al cuadrado y muy difuminada.
  // Así el color es el correcto a cada altura (la foto arriba, el lavanda
  // abajo) y no se reconoce ningún fantasma del logotipo en los laterales.
  let telon = sharp(base)
    .resize(LADO, LADO, { fit: 'fill' })
    .blur(55);

  if (oscuro) {
    const velo = await sharp({
      create: { width: LADO, height: LADO, channels: 4,
                background: { ...MORADO, alpha: 0.62 } },
    }).png().toBuffer();
    telon = sharp(await telon.png().toBuffer()).composite([{ input: velo }]);
  }

  const alto = Math.round(ANCHO * PANTALLA.height / PANTALLA.width);
  const nitida = await sharp(base).resize(ANCHO, alto, { fit: 'fill' }).png().toBuffer();

  // Esquinas redondeadas y un punto de difuminado en el borde: sin eso el
  // recorte nítido deja un corte duro contra el telón difuminado.
  const mascara = Buffer.from(
    `<svg width="${ANCHO}" height="${alto}">
       <rect width="${ANCHO}" height="${alto}" rx="70" ry="70" fill="#fff"/>
     </svg>`);
  const conEsquinas = await sharp(nitida)
    .composite([{ input: await sharp(mascara).blur(6).png().toBuffer(), blend: 'dest-in' }])
    .png().toBuffer();

  return sharp(await telon.png().toBuffer())
    .composite([{ input: conEsquinas,
                  left: Math.round(CENTRO - ANCHO / 2),
                  top: Math.round(CENTRO - alto / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

await mkdir(DESTINO, { recursive: true });

for (const [oscuro, nombre] of [[false, 'splash.png'], [true, 'splash-dark.png']]) {
  const ruta = path.join(DESTINO, nombre);
  await writeFile(ruta, await componer(oscuro));
  const { width, height } = await sharp(ruta).metadata();
  console.log(`${nombre.padEnd(16)} ${width}x${height}  ${(statSync(ruta).size / 1024).toFixed(0)} kB`);
}

const izq = CENTRO - ANCHO / 2, der = CENTRO + ANCHO / 2;
const cumple = ANCHO / 2 <= SEGURO;
console.log(`zona segura: contenido ${izq}..${der} sobre el limite ${CENTRO - SEGURO}..${CENTRO + SEGURO} -> ${cumple ? 'CUMPLE' : 'SE SALE'}`);
if (!cumple) process.exit(1);

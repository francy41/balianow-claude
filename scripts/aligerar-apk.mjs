#!/usr/bin/env node
/**
 * Quita de `dist/` lo que NO debe viajar dentro del APK, justo antes de que
 * `cap sync` lo copie a android/.
 *
 * POR QUÉ EXISTE ESTO
 * La app empaqueta `dist/` entero (capacitor.config.ts no tiene `server.url`),
 * así que cada fichero que Vite copia desde `public/` engorda la descarga de
 * cada usuario. `public/locales/` son las fotos y vídeos de los locales
 * servidos desde nuestro dominio, y la base de datos los referencia con la URL
 * ABSOLUTA `https://www.bailanow.com/locales/...` — comprobado, cero rutas
 * relativas en `venues` y en `events`. O sea que la app los pide a la red de
 * todos modos y la copia de dentro no la abre nadie: son megas muertos.
 *
 * Con un solo vídeo de local ya eran 7,3 MB sobre un APK de 8. Sin esto, cada
 * local nuevo con foto propia engorda la app de todo el mundo.
 *
 * NO se toca `public/` ni el despliegue web: esto corre sobre `dist/` y solo en
 * el camino de Android. La web sigue sirviendo esos ficheros igual.
 *
 * SI ALGÚN DÍA SE USA UNA RUTA RELATIVA (`/locales/foo.jpg`) en la base de
 * datos, esa imagen dejará de verse EN LA APP y se verá bien en la web, que es
 * de los fallos más caros de encontrar. Antes de hacerlo, o se quita este
 * script, o se pasa esa imagen a una URL absoluta.
 */
import { existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FUERA = ['locales'];

const pesa = (ruta) => {
  let total = 0;
  for (const e of readdirSync(ruta, { withFileTypes: true })) {
    const p = join(ruta, e.name);
    total += e.isDirectory() ? pesa(p) : statSync(p).size;
  }
  return total;
};

let ahorrado = 0;
for (const carpeta of FUERA) {
  const ruta = join('dist', carpeta);
  if (!existsSync(ruta)) continue;
  const bytes = pesa(ruta);
  rmSync(ruta, { recursive: true, force: true });
  ahorrado += bytes;
  console.log(`[apk] fuera dist/${carpeta} — ${(bytes / 1048576).toFixed(1)} MB`);
}

console.log(ahorrado
  ? `[apk] el APK baja ${(ahorrado / 1048576).toFixed(1)} MB (se piden por red, no se pierde nada)`
  : '[apk] nada que quitar');

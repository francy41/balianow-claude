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
import { existsSync, rmSync, readdirSync, statSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

const FUERA = ['locales'];

/** Ficheros de la raíz que sólo sirven para los buscadores. */
const SOLO_WEB = ['sitemap.xml', 'robots.txt'];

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

// ── Las páginas prerenderizadas ──
// `gen-prerender.mjs` escribe un index.html por ruta (327 en el último build:
// 75 fijas + 252 fichas). Son copias del mismo bundle con otra cabecera, y
// existen SOLO para Google y para las vistas previas de WhatsApp, que no
// ejecutan JavaScript. Dentro de la app no las abre nadie: Capacitor arranca
// siempre en la raíz y a partir de ahí navega React Router por el historial,
// sin pedirle una página al servidor local.
//
// Y aunque alguna se pidiera, no se rompe: WebViewLocalServer devuelve
// `index.html` para toda ruta SIN EXTENSIÓN (su propio comentario lo dice en
// WebViewLocalServer.java:63), que es exactamente la forma de estas rutas.
// Comprobado ahí, no supuesto.
//
// El index.html de la RAÍZ no se toca: ese es la app.
let htmls = 0;
const purgar = (dir, raiz) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (raiz && e.name === 'assets') continue;
      purgar(p, false);
      try { rmdirSync(p); } catch { /* no estaba vacía: lleva otra cosa, se deja */ }
    } else if (!raiz && e.name === 'index.html') {
      ahorrado += statSync(p).size;
      rmSync(p);
      htmls++;
    }
  }
};
if (existsSync('dist')) purgar('dist', true);
if (htmls) console.log(`[apk] fuera ${htmls} páginas prerenderizadas`);

for (const f of SOLO_WEB) {
  const p = join('dist', f);
  if (!existsSync(p)) continue;
  ahorrado += statSync(p).size;
  rmSync(p);
  console.log(`[apk] fuera dist/${f}`);
}

// Se dice «dist baja», no «el APK baja», a propósito: el APK comprime, y lo
// que se quita no comprime igual. Medido en CI: los 7,3 MB de fotos y vídeo
// (JPEG y MP4, ya comprimidos) se descuentan casi enteros del APK, pero 2,1 MB
// de páginas prerenderizadas —287 ficheros HTML casi idénticos— se quedan en
// 0,69 MB una vez empaquetados. Poner aquí el total de dist como si fuera el
// ahorro del APK sería inflar el dato.
console.log(ahorrado
  ? `[apk] dist baja ${(ahorrado / 1048576).toFixed(1)} MB (se piden por red, no se pierde nada)`
  : '[apk] nada que quitar');

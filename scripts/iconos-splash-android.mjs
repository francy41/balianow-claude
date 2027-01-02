/**
 * Regenera iconos y pantallas de inicio de Android, y deshace lo que
 * `@capacitor/assets` rompe cada vez.
 *
 * POR QUE EXISTE: `npx @capacitor/assets generate` vuelve a poner
 * `inset="16.7%"` en la capa de FONDO del icono adaptativo, y además borra el
 * comentario que explica por qué no debe llevarlo. Estaba documentado como
 * «quitarlo a mano después de cada generate», y ya se había tenido que hacer
 * dos veces. Un paso manual que hay que recordar es un paso que algún día no
 * se hace: el icono saldría con el degradado cubriendo solo los 72 dp
 * centrales y el vacío asomando al desplazarse por el lanzador.
 *
 * Uso: npm run assets:android
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..');
const F = (p) => resolve(raiz, p);

console.log('1/3 · Renderizando los PNG desde los SVG…');
execFileSync('node', [F('scripts/render-store-assets.mjs')], { stdio: 'inherit' });

// Las pantallas de inicio van aparte desde el 2/1/2027: son una composición
// fotográfica (el diseño oficial de la propietaria) y no se dibujan en SVG.
// Tiene que ir DESPUÉS del render y ANTES del generate, o el generate
// repartiría por las densidades la imagen que no toca.
console.log('\n1b/3 · Componiendo la pantalla de bienvenida…');
execFileSync('node', [F('scripts/splash-bienvenida.mjs')], { stdio: 'inherit' });

console.log('\n2/3 · Generando los recursos de Android…');
execFileSync('npx', ['@capacitor/assets', 'generate', '--android'], { stdio: 'inherit', cwd: raiz });

console.log('\n3/4 · Quitando el inset del FONDO (lo vuelve a poner cada generate)…');

const AVISO = `<!--
  El fondo va SIN inset a proposito. @capacitor/assets lo genera con
  inset="16.7%" en las dos capas, y entonces el degradado solo cubre los 72dp
  centrales: Android reserva los 18dp de cada borde para el enmascarado y el
  paralaje del lanzador, asi que al desplazarse asoma el vacio.
  El primer plano SI lleva inset: ahi es donde tiene que estar el dibujo.

  NO EDITAR A MANO: lo reescribe scripts/iconos-splash-android.mjs, que es lo
  que hay que ejecutar (npm run assets:android) en vez de "generate" a secas.
-->`;

const CORRECTO = `<?xml version="1.0" encoding="utf-8"?>
${AVISO}
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground>
        <inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="16.7%" />
    </foreground>
</adaptive-icon>
`;

let tocados = 0;
for (const nombre of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
  const ruta = F(`android/app/src/main/res/mipmap-anydpi-v26/${nombre}`);
  if (!existsSync(ruta)) { console.log(`   · ${nombre}: no existe, se salta`); continue; }
  const antes = readFileSync(ruta, 'utf8');
  if (antes === CORRECTO) { console.log(`   · ${nombre}: ya estaba bien`); continue; }
  writeFileSync(ruta, CORRECTO);
  // Que se vea en el log si el generate lo habia roto, para no dar por hecho
  // que este paso sobra.
  const roto = /<background>\s*<inset/.test(antes);
  console.log(`   · ${nombre}: corregido${roto ? ' (generate le habia puesto el inset al fondo)' : ''}`);
  tocados++;
}

// ── 4. Comprobar el tipo de color contra lo que exige Google ───────────────
// No es paranoia: una «optimización» sin pérdida convirtió estas cuatro en PNG
// de PALETA, que no cumple ninguna de las dos especificaciones, y se ven
// EXACTAMENTE igual. Sin esta comprobación habría llegado hasta Play Console.
//   icono           -> «Archivo PNG de 32 bits (con alfa)»      = tipo 6
//   gráfico destac. -> «Archivo JPEG o PNG de 24 bits (sin alfa)» = tipo 2
console.log('\n4/4 · Comprobando el tipo de color que exige Play…');
const TIPO = { 0: 'gris', 2: 'RGB 24 bits sin alfa', 3: 'PALETA', 4: 'gris+alfa', 6: 'RGBA 32 bits con alfa' };
const EXIGE = {
  'store-assets/icon-512.png': 6,
  'store-assets/android/icono-512.png': 6,
  'store-assets/feature-1024x500.png': 2,
  'store-assets/android/cabecera-1024x500.png': 2,
};
let fallos = 0;
for (const [rel, esperado] of Object.entries(EXIGE)) {
  const ruta = F(rel);
  if (!existsSync(ruta)) { console.log(`   · ${rel}: NO EXISTE`); fallos++; continue; }
  const cab = readFileSync(ruta).subarray(0, 26);
  const tipo = cab[25];
  const bien = tipo === esperado;
  if (!bien) fallos++;
  console.log(`   ${bien ? '·' : '✗'} ${rel}: ${TIPO[tipo] ?? tipo}${bien ? '' : `  ← debería ser ${TIPO[esperado]}`}`);
}
if (fallos) {
  console.error(`\nERROR: ${fallos} recurso(s) no cumplen la especificación de Play. Play los rechazaría.`);
  process.exit(1);
}

console.log(`\nListo. ${tocados} fichero(s) corregido(s), 0 fallos de especificación.`);
console.log('Recuerda: la app empaqueta dist/, asi que para verlo en el movil');
console.log('hace falta un AAB nuevo con versionCode mayor, no basta con fusionar.');

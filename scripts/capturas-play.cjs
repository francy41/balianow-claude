// Capturas reales de la app para la ficha de Google Play.
// Sirve dist/ en local y fotografia pantallas de verdad a 1080x1920.
// Solo rutas que NO dependen de Supabase: desde esta sesion la BD no es
// alcanzable y las pantallas de catalogo saldrian vacias.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Dos modos, un solo generador (la lección de los dos generadores de la ficha
// que acabaron divergiendo):
//   node scripts/capturas-play.cjs              -> sirve dist/ en local
//   node scripts/capturas-play.cjs --produccion -> fotografía www.bailanow.com
// El segundo es el ÚNICO que da capturas de catálogo con locales, eventos y
// artistas de verdad: esas páginas leen Supabase y sus fotos salen de dominios
// externos, así que sin red abierta salen vacías o con las imágenes rotas.
const PRODUCCION = process.argv.includes('--produccion');
const BASE_PROD = 'https://www.bailanow.com';

const RAIZ = path.resolve(__dirname, '..', 'dist');
const SALIDA = path.resolve(__dirname, '..', 'store-assets', 'capturas');
const PUERTO = 4192;

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.xml': 'application/xml',
};

function servidor() {
  return http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    let f = path.join(RAIZ, p);
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(RAIZ, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
}

// `scroll: 600` en la segunda NO es un número al azar: es la posición medida en
// la que entra ENTERA la rejilla de 9 secciones (Cerca de mí, Ciudades,
// Eventos, Artistas, Bailarines, Marketplace, Promociónate, En Directo,
// Comunidad) y además asoman BailaNow TV y FM. Es la captura que más cosas de
// la app enseña de una vez. Antes estaba en 1500 y caía más abajo, con la
// rejilla ya fuera de cuadro.
// NO añadir aquí rutas de catálogo (/tv, /venues, /eventos, /artistas): desde
// esta sesión la base de datos no se alcanza y la captura sale con el cargador
// girando sobre negro. Pasó con /tv al añadirlo. Esas hay que hacerlas desde el
// móvil, con la app conectada de verdad.
// Sólo en modo --produccion. Necesitan datos reales, así que desde un entorno
// sin acceso a Supabase saldrían con el cargador girando.
//
// NO son /venues, /eventos ni /artistas, que es lo que parecería. Se miraron
// las tres en producción y NINGUNA sirve para Play, por contenido y no por un
// fallo técnico: ilustran las fichas con fotos de stock sin relación con el
// local (un club de Santo Domingo con una refinería, otro con un pelícano),
// casi toda tarjeta lleva el badge «Ejemplo» porque de 77 locales sólo uno
// tiene dueño, y /eventos además repite cada tarjeta y enseña las etiquetas en
// JSON crudo. Google rechaza capturas que no representen la app.
// Las tres de aquí son las únicas sin eso. Ver el README de la carpeta.
const CATALOGO = [
  // El único local con dueño real de los 77: foto suya, horario y bio reales.
  { ruta: '/venues/fec72196-a519-488b-a6ce-335160c84656',
                       nombre: '7-local', scroll: 0,   espera: 8000 },
  { ruta: '/cerca',    nombre: '8-cerca', scroll: 700, espera: 8000 },
  // La que mejor aguanta: no depende de las fotos de las fichas.
  { ruta: '/mapa',     nombre: '9-mapa',  scroll: 0,   espera: 8000 },
];

const PANTALLAS = [
  { ruta: '/',            nombre: '1-inicio',      scroll: 0,    espera: 4500 },
  { ruta: '/',            nombre: '2-secciones',   scroll: 600,  espera: 1500 },
  { ruta: '/',            nombre: '3-menu',        scroll: 0,    espera: 1500, abrirMenu: true },
  { ruta: '/membresias',  nombre: '4-membresias',  scroll: 0,    espera: 3500 },
  { ruta: '/membresias',  nombre: '5-planes',      scroll: 900,  espera: 1200 },
  { ruta: '/unete',       nombre: '6-unete',       scroll: 0,    espera: 3500 },
  ...(PRODUCCION ? CATALOGO : []),
];

(async () => {
  // Sólo los PNG. Antes borraba la carpeta ENTERA, y ahí vive también el
  // README.md que explica para qué es cada captura: regenerarlas se llevaba
  // por delante su documentación.
  fs.mkdirSync(SALIDA, { recursive: true });
  for (const f of fs.readdirSync(SALIDA)) {
    if (f.toLowerCase().endsWith('.png')) fs.rmSync(path.join(SALIDA, f));
  }
  let srv = null;
  if (!PRODUCCION) {
    srv = servidor();
    await new Promise(r => srv.listen(PUERTO, r));
  }
  const base = PRODUCCION ? BASE_PROD : `http://localhost:${PUERTO}`;
  console.log(PRODUCCION
    ? `Modo produccion: fotografiando ${BASE_PROD} (datos y fotos reales)`
    : 'Modo local: sirviendo dist/ (sin catalogo, requiere Supabase)');

  // En un entorno donde Chromium no está donde Playwright lo busca (un
  // contenedor con el navegador preinstalado en otra ruta), se le dice por
  // PLAYWRIGHT_CHROMIUM. Sin esa variable se comporta como siempre, así que en
  // un portátil normal no hay que hacer nada.
  const navegador = await chromium.launch({
    args: ['--no-sandbox'],
    ...(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {}),
  });
  const ctx = await navegador.newContext({
    viewport: { width: 540, height: 960 },
    deviceScaleFactor: 2,          // 540x960 @2x = 1080x1920, lo que pide Play
    isMobile: true, hasTouch: true, locale: 'es-ES', colorScheme: 'light',
  });
  // Dar por aceptadas las cookies para que el aviso no tape un tercio de la pantalla.
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('bailanow-cookie-consent', JSON.stringify({
        state: 'accepted',
        prefs: { analytics: true, marketing: false },
        date: new Date().toISOString(),
      }));
    } catch (e) {}
  });

  const pagina = await ctx.newPage();
  let anterior = '';

  for (const p of PANTALLAS) {
    if (p.ruta !== anterior) {
      try {
        await pagina.goto(`${base}${p.ruta}`, { waitUntil: 'load', timeout: 60000 });
        // En produccion las tarjetas traen fotos de dominios externos. Sin esta
        // espera la captura sale con los huecos a medio cargar, que es justo lo
        // que hace que una ficha parezca rota.
        if (PRODUCCION) {
          await pagina.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
        }
      } catch (e) { console.log(`  ! ${p.ruta}: ${e.message.slice(0, 70)}`); continue; }
      anterior = p.ruta;
    }
    await pagina.waitForTimeout(p.espera);

    // Cerrar el aviso de cookies si sigue ahi, pulsando su boton de verdad.
    const btn = await pagina.$('button:has-text("Aceptar todas")');
    if (btn) { await btn.click().catch(() => {}); await pagina.waitForTimeout(700); }

    if (p.scroll) {
      await pagina.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), p.scroll);
      await pagina.waitForTimeout(1200);
    } else {
      await pagina.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await pagina.waitForTimeout(300);
    }

    // El menú lateral con todas las secciones. Se abre pulsando su botón de
    // verdad (el del icono de lucide `menu`, que en móvil es el primero de la
    // barra), no inyectando estado: lo que se fotografía tiene que ser la app
    // tal y como la usa una persona, que es lo que Google exige.
    if (p.abrirMenu) {
      const hamburguesa = await pagina.$('button:has(svg.lucide-menu)');
      if (!hamburguesa) { console.log(`  ! ${p.nombre}: no encuentro el botón del menú`); continue; }
      await hamburguesa.click();
      await pagina.waitForTimeout(1200);
    }

    const destino = path.join(SALIDA, `${p.nombre}.png`);
    await pagina.screenshot({ path: destino });
    console.log(`  ✓ ${p.nombre}.png`);
  }

  await navegador.close();
  if (srv) srv.close();
})();

// Capturas reales de la app para la ficha de Google Play.
// Sirve dist/ en local y fotografia pantallas de verdad a 1080x1920.
// Solo rutas que NO dependen de Supabase: desde esta sesion la BD no es
// alcanzable y las pantallas de catalogo saldrian vacias.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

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

const PANTALLAS = [
  { ruta: '/',            nombre: '1-inicio',      scroll: 0,    espera: 4500 },
  { ruta: '/',            nombre: '2-categorias',  scroll: 1500, espera: 1200 },
  { ruta: '/membresias',  nombre: '3-membresias',  scroll: 0,    espera: 3500 },
  { ruta: '/membresias',  nombre: '4-planes',      scroll: 900,  espera: 1200 },
  { ruta: '/unete',       nombre: '5-unete',       scroll: 0,    espera: 3500 },
  { ruta: '/tv',          nombre: '6-tv',          scroll: 0,    espera: 3500 },
];

(async () => {
  fs.rmSync(SALIDA, { recursive: true, force: true });
  fs.mkdirSync(SALIDA, { recursive: true });
  const srv = servidor();
  await new Promise(r => srv.listen(PUERTO, r));

  const navegador = await chromium.launch({ args: ['--no-sandbox'] });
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
        await pagina.goto(`http://localhost:${PUERTO}${p.ruta}`, { waitUntil: 'load', timeout: 45000 });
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

    const destino = path.join(SALIDA, `${p.nombre}.png`);
    await pagina.screenshot({ path: destino });
    console.log(`  ✓ ${p.nombre}.png`);
  }

  await navegador.close();
  srv.close();
})();

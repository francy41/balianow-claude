// ════════════════════════════════════════════════════════════════
// Edge Function: sitemap
// Genera sitemap.xml dinámico con todas las URLs públicas indexables
//
// GET /functions/v1/sitemap → sitemap.xml
// `scripts/gen-sitemap.mjs` lo descarga en cada build y lo escribe en
// public/sitemap.xml, que Vite copia a dist/.
//
// ── POR QUÉ ESTE FICHERO SE REESCRIBIÓ (25/12/2026) ──
// El sitemap salía con 66 URLs y CERO locales, CERO eventos y CERO perfiles.
// Solo entraban artistas. La causa era de una palabra: las consultas pedían
// `updated_at`, y esa columna **solo existe en `artists`**. En `venues`,
// `events` y `profiles` no existe, así que PostgREST devolvía 400 y el
// `catch { return [] }` del ayudante se lo tragaba en silencio.
//
// Resultado: 77 locales y 66 eventos que Google no tenía forma de descubrir por
// el sitemap. Nadie se enteró porque el fallo no rompía nada — simplemente
// faltaba medio catálogo.
//
// LECCIÓN: un `catch` que devuelve vacío convierte un error en un dato
// plausible. Por eso ahora `sbGet` REGISTRA el fallo con la ruta y el estado.
// Sigue sin romper el sitemap (mejor uno incompleto que ninguno), pero deja
// rastro en los logs de la función.
// ════════════════════════════════════════════════════════════════

const BASE = 'https://www.bailanow.com';
// Esta lista tiene que ir a la par con `src/seo/rutas-publicas.json`, que es lo
// que se prerenderiza: una página con título propio pero fuera del sitemap no
// tiene por dónde ser descubierta, y una del sitemap sin título compite con el
// resto por lo mismo. Faltaban seis (radio, parejas, retos, precios, explorar,
// muro): estaban prerenderizadas y Google no sabía que existían.
//
// `/negocios` NO va aquí a propósito: sirve la misma página que `/precios` y
// declara canonical a ella. Meter las dos sería pedirle a Google que elija.
const STATIC_URLS = [
  '', '/cerca', '/clases', '/eventos', '/artistas', '/venues',
  '/marketplace', '/live', '/mapa', '/promocionate', '/vendedores',
  '/tv', '/rutas', '/comunidad', '/partner/aplicar', '/unete', '/membresias',
  '/radio', '/parejas', '/retos', '/precios', '/muro', '/blog',
  // `/explorar` SE RETIRO (31/12/2026). Se habia anadido aqui por estar
  // prerenderizada, pero en App.tsx es un <Navigate to="/cerca"> puro: dos URLs
  // del sitemap para una sola pagina, y encima con titulo y descripcion
  // distintos de los de /cerca. Mismo criterio que las cuatro rutas legales
  // cortas: lleva canonical a su destino y NO va al sitemap, porque una URL del
  // sitemap que canonicaliza a otra se contradice sola.
  // Las SIETE paginas de LegalPage, no tres. Faltaban cuatro con contenido
  // real (aviso, reembolsos, vendedores, conducta) y por eso servian el
  // <title> y el canonical de la PORTADA: comprobado en produccion el
  // 29/12/2026, las cuatro devolvian 200 diciendo ser bailanow.com/.
  // Las rutas CORTAS (/privacidad, /terminos, /cookies, /legal) NO van aqui a
  // proposito: son <Navigate> y su canonical apunta a la larga. Una URL en el
  // sitemap que canonicaliza a otra se contradice sola.
  '/legal/terminos', '/legal/privacidad', '/legal/cookies',
  '/legal/aviso', '/legal/reembolsos', '/legal/vendedores', '/legal/conducta',
  '/legal/eliminar-cuenta',
];

Deno.serve(async () => {
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
  const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  const sbHeaders = {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    Accept: 'application/json',
  };

  const fallos: string[] = [];

  // Devuelve [] si falla, para no tumbar el sitemap entero — pero DEJA RASTRO.
  // La version anterior callaba, y por eso un nombre de columna equivocado borro
  // 143 URLs sin que nadie lo notara.
  const sbGet = async (path: string): Promise<any[]> => {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders });
      if (!r.ok) {
        const detalle = await r.text().catch(() => '');
        console.error(`[sitemap] consulta fallida (${r.status}) en "${path}": ${detalle.slice(0, 300)}`);
        fallos.push(`${path} -> HTTP ${r.status}`);
        return [];
      }
      return await r.json();
    } catch (e) {
      console.error(`[sitemap] excepcion en "${path}": ${e instanceof Error ? e.message : String(e)}`);
      fallos.push(`${path} -> excepcion`);
      return [];
    }
  };

  const urls: { loc: string; lastmod?: string; priority: number; changefreq: string }[] = [];
  const fecha = (v: unknown) => (typeof v === 'string' && v.length >= 10 ? v.slice(0, 10) : undefined);

  STATIC_URLS.forEach(path => {
    urls.push({ loc: `${BASE}${path}`, priority: path === '' ? 1.0 : 0.8, changefreq: 'weekly' });
  });

  // `artists` es la UNICA de las cuatro que tiene updated_at.
  (await sbGet('artists?select=id,updated_at&deleted_at=is.null&limit=5000')).forEach((a: any) => urls.push({
    loc: `${BASE}/artistas/${a.id}`, lastmod: fecha(a.updated_at), priority: 0.7, changefreq: 'monthly',
  }));

  (await sbGet('profiles?select=id,created_at&role=neq.admin&role=neq.superadmin&deleted_at=is.null&limit=5000')).forEach((p: any) => urls.push({
    loc: `${BASE}/p/${p.id}`, lastmod: fecha(p.created_at), priority: 0.6, changefreq: 'monthly',
  }));

  // `events.date` es TEXTO, no fecha, y con formatos mezclados
  // ("2026-06-15" y "2026-06-20 22:00:00+00"). Comparar con un timestamp ISO
  // completo en PostgREST dejaba fuera los eventos de HOY, porque
  // "2026-12-25" < "2026-12-25T23:10:00Z" como cadena. Se filtra aqui, por los
  // 10 primeros caracteres, que es lo unico comun a los dos formatos.
  const hoy = new Date().toISOString().slice(0, 10);
  (await sbGet('events?select=id,date,created_at&deleted_at=is.null&limit=5000'))
    .filter((e: any) => typeof e.date === 'string' && e.date.slice(0, 10) >= hoy)
    .forEach((e: any) => urls.push({
      loc: `${BASE}/eventos/${e.id}`, lastmod: fecha(e.created_at), priority: 0.9, changefreq: 'daily',
    }));

  (await sbGet('venues?select=id,created_at&deleted_at=is.null&limit=5000')).forEach((v: any) => urls.push({
    loc: `${BASE}/venues/${v.id}`, lastmod: fecha(v.created_at), priority: 0.7, changefreq: 'monthly',
  }));

  // Blog. Solo lo PUBLICADO y con la fecha ya pasada: la clave de servicio
  // salta el RLS, asi que el filtro va aqui a mano. Un borrador en el sitemap
  // es pedirle a Google que indexe algo que al visitante le sale como "no
  // existe".
  const ahora = new Date().toISOString();
  (await sbGet('blog_posts?select=slug,publicado_en,updated_at&estado=in.(publicado,programado)&limit=5000'))
    .filter((b: any) => b.publicado_en && b.publicado_en <= ahora)
    .forEach((b: any) => urls.push({
      loc: `${BASE}/blog/${b.slug}`,
      lastmod: fecha(b.updated_at || b.publicado_en),
      priority: 0.75, changefreq: 'monthly',
    }));

  (await sbGet('blog_categories?select=slug&activa=is.true&limit=200')).forEach((c: any) => urls.push({
    loc: `${BASE}/blog/categoria/${c.slug}`, priority: 0.6, changefreq: 'weekly',
  }));

  // Guías de SEO local por estilo: "dónde bailar {estilo} en {ciudad}".
  // Copia de src/seo/estilos-guia.json. Esto corre en Deno y no puede
  // importar de src/, asi que al tocar una hay que tocar la otra: un slug
  // que este aqui y no se prerenderice sirve el canonical de la PORTADA.
  // El segundo valor es el nombre en minusculas, que es con lo que se casa
  // la etiqueta del local.
  const STYLES: [string, string][] = [
    ['bachata', 'bachata'], ['salsa', 'salsa'], ['kizomba', 'kizomba'],
    ['merengue', 'merengue'], ['salsa-cubana', 'salsa cubana'],
  ];

  // Ciudades: las de partners activos + un set de grandes ciudades siempre indexadas
  const cities = new Set<string>();
  ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao', 'Zaragoza', 'Murcia', 'Alicante', 'Granada'].forEach(c => cities.add(c));

  (await sbGet('partners?select=cities&status=eq.active&limit=1000')).forEach((p: any) => {
    (p.cities || []).forEach((c: string) => { const city = (c || '').trim(); if (city) cities.add(city); });
  });

  // Guias que tienen al menos UN local de su estilo en esa ciudad.
  // Clave `${ciudad}|${slug}`.
  const guiasConLocales = new Set<string>();

  // Las ciudades del catalogo real: si hay locales en una ciudad, esa ciudad
  // merece pagina indexada aunque no tenga partner.
  (await sbGet('venues?select=city,style&deleted_at=is.null&limit=5000')).forEach((v: any) => {
    const city = String(v.city ?? '').trim();
    if (!city) return;
    cities.add(city);
    const etiquetas = (Array.isArray(v.style) ? v.style : []).map((s: any) => String(s).toLowerCase());
    // REGLA DE FAMILIA, repetida en scripts/gen-prerender.mjs y en
    // DanceGuidePage.tsx: un local es de la familia `salsa` si alguna de sus
    // etiquetas CONTIENE "salsa", asi que "Salsa Cubana" entra en /salsa y en
    // /salsa-cubana. Si se cambia aqui, se cambia en los tres.
    for (const [slug, nombre] of STYLES) {
      if (etiquetas.some((l: string) => l.includes(nombre))) guiasConLocales.add(`${city}|${slug}`);
    }
  });

  cities.forEach(city => urls.push({ loc: `${BASE}/${encodeURIComponent(city)}`, priority: 0.8, changefreq: 'weekly' }));

  // Solo las guias con locales DE ESE ESTILO en esa ciudad. Antes salian las
  // 5 por ciudad pasara lo que pasara, y 62 de 105 no tenian ni un local
  // suyo: caian al respaldo y enseñaban la lista generica de la ciudad, o sea
  // cinco URLs casi iguales por ciudad compitiendo entre ellas. La pagina
  // sigue existiendo para quien llegue por un enlace; lo que se retira es
  // ofrecersela a Google.
  cities.forEach(city => STYLES.forEach(([slug]) => {
    if (!guiasConLocales.has(`${city}|${slug}`)) return;
    urls.push({ loc: `${BASE}/donde-bailar/${slug}/${encodeURIComponent(city)}`, priority: 0.85, changefreq: 'weekly' });
  }));

  // Una URL repetida en el sitemap no ayuda y Search Console la señala.
  const vistas = new Set<string>();
  const unicas = urls.filter(u => (vistas.has(u.loc) ? false : (vistas.add(u.loc), true)));

  if (fallos.length) {
    console.error(`[sitemap] generado con ${fallos.length} consulta(s) fallida(s): ${fallos.join(' · ')}`);
  }
  console.log(`[sitemap] ${unicas.length} URLs`);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${unicas.map(u => `  <url>
    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
});

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] || c));
}

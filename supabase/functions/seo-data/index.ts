// ════════════════════════════════════════════════════════════════
// Edge Function: seo-data
// Devuelve los datos mínimos para rellenar <title>, <meta> y JSON-LD de cada
// ficha. La consume `scripts/gen-prerender.mjs` en cada build.
//
// POR QUÉ EXISTE
// La web es una SPA: el HTML que sirve Vercel para /venues/<id> es siempre el
// mismo index.html con el título genérico. React pone el título correcto, pero
// sólo DESPUÉS de ejecutarse en el navegador. Eso deja dos agujeros:
//   1. Google lo indexa igual, pero el renderizado de JS va en una segunda
//      pasada que puede tardar días o semanas.
//   2. WhatsApp, Facebook y Twitter NO ejecutan JavaScript NUNCA. Compartir el
//      enlace de un local enseñaba el título genérico de BailaNow. En una app
//      de baile, donde los enlaces se comparten por WhatsApp, eso es grave.
// Prerenderizar en el build resuelve los dos.
//
// POR QUÉ UNA FUNCIÓN Y NO CONSULTAR LA BD DESDE EL SCRIPT
// Así el script de build no necesita ninguna clave: pide a un endpoint público,
// exactamente como ya hace con `sitemap`. La clave de servicio no sale de aquí.
// Sólo se devuelven campos que ya son públicos en la web.
// ════════════════════════════════════════════════════════════════

Deno.serve(async () => {
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
  const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const h = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, Accept: 'application/json' };

  const fallos: string[] = [];
  const get = async (path: string): Promise<any[]> => {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: h });
      if (!r.ok) {
        const d = await r.text().catch(() => '');
        console.error(`[seo-data] (${r.status}) "${path}": ${d.slice(0, 200)}`);
        fallos.push(`${path} -> ${r.status}`);
        return [];
      }
      return await r.json();
    } catch (e) {
      console.error(`[seo-data] excepcion "${path}": ${e instanceof Error ? e.message : String(e)}`);
      fallos.push(`${path} -> excepcion`);
      return [];
    }
  };

  const hoy = new Date().toISOString().slice(0, 10);

  // Imagen para compartir (og:image y JSON-LD). NO vale cualquier imagen:
  //
  // - `ui-avatars.com` genera un cuadro de 200x200 con las INICIALES sobre un
  //   color que ni siquiera es el de la marca. Como avatar redondo junto al
  //   nombre esta bien y por eso no se toca el dato; como vista previa al
  //   compartir por WhatsApp es un sello diminuto. Facebook pide 600x315 para
  //   la tarjeta grande y recomienda 1200x630.
  // - `picsum.photos` es una foto ALEATORIA. Ya no queda ninguna en la base de
  //   datos (ver `supabase/fotos-de-relleno.sql`), pero se filtra aqui tambien
  //   para que no pueda volver por la puerta de atras.
  //
  // Devolviendo null, `gen-prerender.mjs` deja la imagen de marca
  // `og-default.png`, que es 1200x630 y esta hecha justo para esto.
  const social = (...urls: (string | null | undefined)[]) =>
    urls.find((u) => u && !/ui-avatars\.com|picsum\.photos/i.test(u)) || null;

  // `style` sale para que `gen-prerender.mjs` sepa que guias de
  // /donde-bailar/<estilo>/<ciudad> tienen locales de verdad y no
  // prerenderice las vacias. No se usa en la ficha del local.
  const venues = (await get('venues?select=id,name,city,type,description,cover,image_url,avatar,address,rating,reviews,open_hours,style&deleted_at=is.null&limit=5000'))
    .map((v: any) => ({
      id: v.id, name: v.name, city: v.city, type: v.type, desc: v.description,
      img: social(v.cover, v.image_url, v.avatar), address: v.address,
      rating: v.rating, reviews: v.reviews, hours: v.open_hours,
      style: Array.isArray(v.style) ? v.style : [],
    }));

  const artists = (await get('artists?select=id,name,city,type,genre,bio,cover,avatar,rating,reviews&deleted_at=is.null&limit=5000'))
    .map((a: any) => ({
      id: a.id, name: a.name, city: a.city, type: a.type,
      genre: Array.isArray(a.genre) ? a.genre : [], desc: a.bio,
      img: social(a.cover, a.avatar), rating: a.rating, reviews: a.reviews,
    }));

  // `events.date` es TEXTO con formatos mezclados: se filtra por los 10
  // primeros caracteres, lo unico comun a "2026-06-15" y "2026-06-20 22:00:00+00".
  // OJO: `events` NO tiene columna `image`, tiene `image_url`. Pedir una
  // columna inexistente devuelve 400 y deja la lista vacia — es exactamente el
  // fallo que dejo el sitemap sin locales durante meses. Comprobado contra
  // information_schema, no de memoria.
  const events = (await get('events?select=id,title,city,description,image_url,cover,date,venue_name,location&deleted_at=is.null&limit=5000'))
    .filter((e: any) => typeof e.date === 'string' && e.date.slice(0, 10) >= hoy)
    .map((e: any) => ({
      id: e.id, name: e.title, city: e.city, desc: e.description,
      img: social(e.cover, e.image_url), date: e.date,
      venue: e.venue_name, location: e.location,
    }));

  // Perfiles publicos. SOLO campos que ya se pintan en /p/<id> y que estan en
  // PUBLIC_PROFILE_COLUMNS: prerenderizar no debe exponer ni un dato mas de los
  // que la pagina ya ensena. Se excluyen admins y borrados, igual que el sitemap.
  const profiles = (await get('profiles?select=id,full_name,role,city,bio,avatar_url&role=neq.admin&role=neq.superadmin&deleted_at=is.null&limit=5000'))
    .filter((p: any) => String(p.full_name ?? '').trim())
    .map((p: any) => ({
      id: p.id, name: p.full_name, city: p.city, role: p.role,
      desc: p.bio, img: social(p.avatar_url),
    }));

  // Blog: solo lo publicado y ya en fecha. Igual que en el sitemap, el filtro
  // va a mano porque la clave de servicio salta el RLS.
  const ahora = new Date().toISOString();
  const blog = (await get('blog_posts?select=slug,titulo,extracto,seo_title,seo_description,imagen_url,og_image,publicado_en,updated_at,ciudad,estilo,autor_nombre,idioma&estado=in.(publicado,programado)&limit=5000'))
    .filter((b: any) => b.publicado_en && b.publicado_en <= ahora)
    .map((b: any) => ({
      slug: b.slug, titulo: b.titulo,
      desc: b.seo_description || b.extracto || '',
      seoTitulo: b.seo_title || '',
      img: b.og_image || b.imagen_url || '',
      publicado: b.publicado_en, actualizado: b.updated_at,
      ciudad: b.ciudad, estilo: b.estilo, autor: b.autor_nombre, idioma: b.idioma || 'es',
    }));

  if (fallos.length) console.error(`[seo-data] ${fallos.length} consulta(s) fallida(s): ${fallos.join(' - ')}`);
  console.log(`[seo-data] ${venues.length} locales, ${artists.length} artistas, ${events.length} eventos, ${profiles.length} perfiles, ${blog.length} articulos`);

  return new Response(JSON.stringify({ venues, artists, events, profiles, blog, fallos }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
      'Access-Control-Allow-Origin': '*',
    },
  });
});

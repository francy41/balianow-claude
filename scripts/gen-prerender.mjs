// ════════════════════════════════════════════════════════════════
// Prerenderiza la CABECERA de cada ficha tras el build de Vite.
//
// EL PROBLEMA QUE RESUELVE
// La web es una SPA. Vercel sirve el mismo `index.html` para /venues/<id> que
// para todo lo demás, con el título genérico de BailaNow. React pone el título
// correcto, pero SOLO cuando se ejecuta en el navegador. Eso deja dos agujeros:
//   1. Google indexa el JS, pero en una segunda pasada que tarda días o semanas.
//   2. WhatsApp, Facebook y Twitter NO ejecutan JavaScript NUNCA. Compartir el
//      enlace de un local enseñaba el título genérico. En una app de baile,
//      donde los enlaces vuelan por WhatsApp, eso cuesta visitas de verdad.
//
// CÓMO
// Escribe `dist/venues/<id>/index.html` (y artistas y eventos) con el MISMO
// bundle, cambiando solo las etiquetas de la cabecera y añadiendo JSON-LD.
// Vercel sirve el fichero estático antes de aplicar la reescritura de SPA, así
// que el rastreador recibe la cabecera correcta y React arranca igual al cargar.
// No hay código en ejecución en producción: es HTML estático.
//
// DEFENSIVO A PROPÓSITO: cualquier fallo solo imprime un aviso y deja el build
// seguir. Un sitio sin prerenderizar funciona exactamente como hasta ahora; un
// build roto no deja desplegar nada.
// ════════════════════════════════════════════════════════════════
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve, join } from 'node:path'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(RAIZ, 'dist')
const BASE = 'https://www.bailanow.com'
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://lpwwdjujxwxdvyoznehp.supabase.co'
const FN = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/seo-data`

// Entidad -> como se convierte en cabecera. Un solo sitio donde cambiarlo.
const TIPOS_LOCAL = { studio: 'Estudio de baile', bar: 'Bar', restaurant: 'Restaurante', club: 'Club' }
const TIPOS_ARTISTA = { dj: 'DJ', dancer: 'Bailarín/a', singer: 'Cantante', band: 'Grupo', instructor: 'Profesor/a de baile' }

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// Una descripcion util para Google va entre 120 y 160 caracteres. Cortar a
// medias palabras se lee mal, asi que se corta por el ultimo espacio.
const recorta = (s, max = 160) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const corte = t.slice(0, max - 1)
  return corte.slice(0, corte.lastIndexOf(' ') > max * 0.6 ? corte.lastIndexOf(' ') : corte.length).trim() + '…'
}

/** Sustituye una etiqueta ya presente en la cabecera. Si no está, no inventa. */
const pon = (html, patron, reemplazo) => {
  const re = new RegExp(patron, 'i')
  return re.test(html) ? html.replace(re, reemplazo) : html
}

function cabecera(html, { titulo, desc, url, imagen, jsonld, cuerpo }) {
  let h = html
  h = pon(h, '<title>[\\s\\S]*?</title>', `<title>${esc(titulo)}</title>`)
  h = pon(h, '<meta name="description" content="[^"]*"', `<meta name="description" content="${esc(desc)}"`)
  h = pon(h, '<link rel="canonical" href="[^"]*"', `<link rel="canonical" href="${esc(url)}"`)
  h = pon(h, '<meta property="og:url" content="[^"]*"', `<meta property="og:url" content="${esc(url)}"`)
  h = pon(h, '<meta property="og:title" content="[^"]*"', `<meta property="og:title" content="${esc(titulo)}"`)
  h = pon(h, '<meta property="og:description" content="[^"]*"', `<meta property="og:description" content="${esc(desc)}"`)
  h = pon(h, '<meta name="twitter:title" content="[^"]*"', `<meta name="twitter:title" content="${esc(titulo)}"`)
  h = pon(h, '<meta name="twitter:description" content="[^"]*"', `<meta name="twitter:description" content="${esc(desc)}"`)
  if (imagen) {
    h = pon(h, '<meta property="og:image" content="[^"]*"', `<meta property="og:image" content="${esc(imagen)}"`)
    h = pon(h, '<meta name="twitter:image" content="[^"]*"', `<meta name="twitter:image" content="${esc(imagen)}"`)
    // El ancho y alto fijos son de la imagen por defecto; con otra foto mienten
    // y algunas redes recortan mal por hacerles caso.
    h = h.replace(/\s*<meta property="og:image:(width|height|type)" content="[^"]*"\s*\/?>/gi, '')
  }
  if (jsonld) {
    // `</script>` dentro de una cadena cerraria la etiqueta antes de tiempo, y
    // el nombre de un local lo escribe un administrador.
    const bloque = `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/<\//g, '<\\/')}</script>`
    h = h.replace('</head>', `  ${bloque}\n  </head>`)
  }
  if (cuerpo) {
    // SE PUEDE METER CONTENIDO EN #root SIN RIESGO porque src/main.tsx monta con
    // `createRoot(...).render(...)`, NO con `hydrateRoot`: React descarta lo que
    // haya dentro y pinta lo suyo. Con hidratacion esto daria un desajuste y
    // romperia la pagina. Comprobado en src/main.tsx antes de hacerlo.
    //
    // Solo lo llevan las rutas que lo piden (hoy, /legal/eliminar-cuenta): no se
    // toca el HTML de las otras paginas fijas.
    h = h.replace('<div id="root"></div>', `<div id="root">${cuerpo}</div>`)
  }
  return h
}

/**
 * Convierte el texto de src/seo/eliminar-cuenta.json en HTML legible sin
 * JavaScript. Es deliberadamente pobre: sin clases ni estilos, porque esto solo
 * se ve mientras el bundle carga o si no carga nunca (rastreadores). React lo
 * sustituye por la pagina de verdad en cuanto arranca.
 *
 * POR QUE EXISTE: Google abre la URL de eliminacion de cuenta que se declara en
 * Play Console y comprueba que explica el nombre de la app, los pasos y los
 * datos. Comprobado en produccion que antes de esto la pagina devolvia 200 con
 * el titulo correcto pero SIN el cuerpo: todo el texto lo pintaba React.
 */
function cuerpoEliminarCuenta(doc) {
  const parrafos = (texto) => String(texto)
    .split('\n\n')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      const lineas = p.split('\n').map(l => esc(l.trim())).filter(Boolean)
      // Una lista escrita con vinetas o numeros se sirve como lista; el resto,
      // como parrafo con saltos.
      if (lineas.every(l => /^(•|\d+\.)\s/.test(l))) {
        const ordenada = /^\d+\.\s/.test(lineas[0])
        const items = lineas.map(l => `<li>${l.replace(/^(•|\d+\.)\s*/, '')}</li>`).join('')
        return ordenada ? `<ol>${items}</ol>` : `<ul>${items}</ul>`
      }
      return `<p>${lineas.join('<br>')}</p>`
    })
    .join('')

  return [
    `<main>`,
    `<h1>${esc(doc.title)}</h1>`,
    `<p>${esc(doc.intro)}</p>`,
    ...doc.sections.map(s => `<h2>${esc(s.heading)}</h2>${parrafos(s.body)}`),
    `<p><a href="/legal/privacidad">Política de Privacidad</a></p>`,
    `</main>`,
  ].join('')
}

function deArticulo(b) {
  const url = `${BASE}/blog/${b.slug}`
  return {
    ruta: join('blog', String(b.slug)),
    titulo: b.seoTitulo || `${b.titulo} | BailaNow`,
    desc: recorta(b.desc || `${b.titulo}. Guia de baile latino en BailaNow.`),
    url, imagen: b.img,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: b.titulo, url,
      ...(b.desc ? { description: b.desc } : {}),
      ...(b.img ? { image: b.img } : {}),
      ...(b.publicado ? { datePublished: b.publicado } : {}),
      ...(b.actualizado ? { dateModified: b.actualizado } : {}),
      inLanguage: b.idioma || 'es',
      // El autor solo si existe de verdad: inventar una firma es justo lo que
      // Google penaliza en contenido editorial.
      ...(b.autor ? { author: {
        '@type': /bailanow/i.test(b.autor) ? 'Organization' : 'Person',
        name: b.autor,
      } } : {}),
      publisher: { '@type': 'Organization', name: 'BailaNow', url: BASE },
    },
  }
}

function deLocal(v) {
  const tipo = TIPOS_LOCAL[v.type] || 'Club'
  const url = `${BASE}/venues/${v.id}`
  const desc = recorta(v.desc?.trim()
    || `${v.name}${v.city ? ` en ${v.city}` : ''}: ${tipo.toLowerCase()} para bailar salsa, bachata y kizomba.`
       + `${v.hours ? ` Horario: ${v.hours}.` : ''} Eventos, fotos y cómo llegar en BailaNow.`)
  return {
    ruta: join('venues', String(v.id)),
    titulo: `${v.name}${v.city ? ` · ${v.city}` : ''} — ${tipo} para bailar | BailaNow`,
    desc, url, imagen: v.img,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': v.type === 'studio' ? 'DanceSchool' : v.type === 'restaurant' ? 'Restaurant' : 'NightClub',
      name: v.name, url,
      ...(v.desc ? { description: v.desc } : {}),
      ...(v.img ? { image: v.img } : {}),
      ...(v.address || v.city ? {
        address: {
          '@type': 'PostalAddress',
          ...(v.address ? { streetAddress: v.address } : {}),
          ...(v.city ? { addressLocality: v.city } : {}),
          addressCountry: 'ES',
        },
      } : {}),
      ...(v.hours ? { openingHours: v.hours } : {}),
      // Sin resenas reales NO se marca nota: inventarla es motivo de
      // penalizacion manual de Google, no un detalle cosmetico.
      ...(Number(v.rating) > 0 && Number(v.reviews) > 0
        ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(v.rating), reviewCount: Number(v.reviews) } }
        : {}),
    },
  }
}

function deArtista(a) {
  const tipo = TIPOS_ARTISTA[a.type] || 'Artista'
  const url = `${BASE}/artistas/${a.id}`
  const generos = (a.genre || []).filter(Boolean).slice(0, 3).join(', ')
  const desc = recorta(a.desc?.trim()
    || `${a.name}, ${tipo.toLowerCase()}${a.city ? ` en ${a.city}` : ''}`
       + `${generos ? ` especializado en ${generos}` : ''}. Contrata, consulta disponibilidad y precios en BailaNow.`)
  return {
    ruta: join('artistas', String(a.id)),
    titulo: `${a.name} — ${tipo}${a.city ? ` en ${a.city}` : ''} | BailaNow`,
    desc, url, imagen: a.img,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': a.type === 'band' ? 'MusicGroup' : 'Person',
      name: a.name, url, jobTitle: tipo,
      ...(a.desc ? { description: a.desc } : {}),
      ...(a.img ? { image: a.img } : {}),
      ...(a.city ? { address: { '@type': 'PostalAddress', addressLocality: a.city, addressCountry: 'ES' } } : {}),
      ...(generos ? { knowsAbout: (a.genre || []).filter(Boolean) } : {}),
      ...(Number(a.rating) > 0 && Number(a.reviews) > 0
        ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: Number(a.rating), reviewCount: Number(a.reviews) } }
        : {}),
    },
  }
}

function deEvento(e) {
  const url = `${BASE}/eventos/${e.id}`
  const cuando = String(e.date || '').slice(0, 10)
  const donde = e.venue || e.location || e.city
  const desc = recorta(e.desc?.trim()
    || `${e.name}${donde ? ` en ${donde}` : ''}${e.city && e.city !== donde ? ` (${e.city})` : ''}`
       + `${cuando ? `, el ${cuando}` : ''}. Entradas e información en BailaNow.`)
  return {
    ruta: join('eventos', String(e.id)),
    titulo: `${e.name}${e.city ? ` · ${e.city}` : ''}${cuando ? ` · ${cuando}` : ''} | BailaNow`,
    desc, url, imagen: e.img,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: e.name, url,
      // `date` es texto con formatos mezclados; schema.org admite la fecha sola.
      ...(cuando ? { startDate: cuando } : {}),
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      ...(e.desc ? { description: e.desc } : {}),
      ...(e.img ? { image: e.img } : {}),
      ...(donde ? {
        location: {
          '@type': 'Place', name: donde,
          ...(e.city ? { address: { '@type': 'PostalAddress', addressLocality: e.city, addressCountry: 'ES' } } : {}),
        },
      } : {}),
    },
  }
}

/**
 * Las páginas fijas (/clases, /marketplace, /mapa…) salen del MISMO mapa que usa
 * `RouteSeo` en el navegador, `src/seo/rutas-publicas.json`. Compartir el fichero
 * en vez de copiarlo evita que las dos versiones se separen en la primera
 * edición y que el HTML diga una cosa y React otra.
 */
async function fijas() {
  const texto = await readFile(join(RAIZ, 'src', 'seo', 'rutas-publicas.json'), 'utf8')
  const eliminar = JSON.parse(
    await readFile(join(RAIZ, 'src', 'seo', 'eliminar-cuenta.json'), 'utf8'))
  return Object.entries(JSON.parse(texto)).map(([ruta, m]) => ({
    ruta: ruta.replace(/^\//, ''),
    titulo: m.title,
    desc: m.description,
    // Unica ruta con cuerpo en el HTML: Google abre esta URL y comprueba que
    // explica los pasos, asi que no puede depender de que se ejecute el bundle.
    cuerpo: ruta === '/legal/eliminar-cuenta' ? cuerpoEliminarCuenta(eliminar) : null,
    // `canonical` solo lo llevan las rutas que sirven la MISMA página que otra
    // (/negocios y /precios). Sin él competirían como contenido duplicado.
    url: `${BASE}${m.canonical ?? ruta}`,
    imagen: null,
    jsonld: null,
  }))
}

// Ciudades que NO pueden generarse como /<ciudad>: chocarían con una ruta real
// de la aplicación. `/:city` es la última ruta y captura lo que no casó antes,
// así que un dato sucio en `venues.city` podría tapar una página de verdad.
const RESERVADAS = new Set(['clases', 'eventos', 'artistas', 'venues', 'marketplace', 'mapa',
  'radio', 'comunidad', 'rutas', 'parejas', 'retos', 'live', 'tv', 'muro', 'cerca', 'explorar',
  'vendedores', 'promocionate', 'precios', 'negocios', 'unete', 'membresias', 'legal', 'admin',
  'auth', 'dashboard', 'chat', 'wallet', 'perfil', 'partner', 'social', 'api', 'assets', 'p', 'u',
  'blog'])

const CIUDADES_FIJAS = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao',
  'Zaragoza', 'Murcia', 'Alicante', 'Granada']
// Una sola lista, compartida con DanceGuidePage. Dos copias se separan en la
// primera edicion, y el sintoma es mudo: la pagina enlazada que nadie
// prerenderiza sirve el titulo y el canonical de la PORTADA.
const ESTILOS = JSON.parse(
  readFileSync(new URL('../src/seo/estilos-guia.json', import.meta.url), 'utf8')
).estilos

/**
 * Páginas de ciudad y guías "dónde bailar X en Y".
 *
 * Son las que más fácil posicionan: búsquedas locales con poca competencia, y
 * ya están en el sitemap. Sin prerenderizar llegaban a Google con el título
 * genérico, o sea compitiendo todas por lo mismo y sin decir de qué van.
 *
 * El recuento de locales sale de los datos reales y solo se escribe si es > 0:
 * "0 locales en X" es peor que no decir nada, y un número inventado es mentir
 * en el resultado de búsqueda.
 */
function deCiudades(datos) {
  const porCiudad = new Map()
  // Qué estilos de la guía tienen al menos UN local en cada ciudad.
  // Clave `${ciudad}|${slug}`.
  const conLocales = new Set()
  for (const v of datos.venues || []) {
    const c = String(v.city ?? '').trim()
    if (!c) continue
    porCiudad.set(c, (porCiudad.get(c) || 0) + 1)
    const etiquetas = (Array.isArray(v.style) ? v.style : []).map(s => String(s).toLowerCase())
    // REGLA DE FAMILIA, repetida en DanceGuidePage.tsx y en la Edge Function
    // `sitemap`: un local es de la familia `salsa` si alguna de sus etiquetas
    // CONTIENE "salsa", así que "Salsa Cubana" entra en /salsa y en
    // /salsa-cubana, y "Salsa" sola solo en /salsa. Si se cambia aquí, se
    // cambia en los tres.
    for (const e of ESTILOS) {
      if (etiquetas.some(l => l.includes(e.nombre))) conLocales.add(`${c}|${e.slug}`)
    }
  }
  for (const c of CIUDADES_FIJAS) if (!porCiudad.has(c)) porCiudad.set(c, 0)

  const paginas = []
  for (const [ciudad, n] of porCiudad) {
    // Un nombre con barra, vacío o que choque con una ruta real no se genera.
    if (!ciudad || /[/\\]/.test(ciudad) || ciudad.length > 60) continue
    if (RESERVADAS.has(ciudad.toLowerCase())) continue

    const cuantos = n > 0 ? `${n} ${n === 1 ? 'local' : 'locales'}` : null
    // La CARPETA va con el nombre tal cual ("Cádiz"), no codificado: el
    // servidor descodifica la ruta antes de buscar el fichero, así que una
    // carpeta llamada "C%C3%A1diz" no la encontraría nunca y las ciudades con
    // tilde se quedarían sin prerenderizar. La URL sí va codificada, igual que
    // en el sitemap, para que canonical y sitemap digan exactamente lo mismo.
    const seg = encodeURIComponent(ciudad)

    paginas.push({
      ruta: ciudad,
      titulo: `Bailar en ${ciudad}: discotecas, clases y eventos latinos | BailaNow`,
      desc: recorta(`Dónde bailar bachata, salsa y kizomba en ${ciudad}.`
        + `${cuantos ? ` ${cuantos} en la guía,` : ''} con clases, eventos y artistas de la escena latina.`),
      url: `${BASE}/${seg}`, imagen: null, jsonld: null,
    })

    for (const e of ESTILOS) {
      // Solo si esa ciudad tiene locales DE ESE ESTILO. Sin esto se generaban
      // 5 guías por ciudad pasara lo que pasara, y 62 de las 105 no tenían ni
      // un local suyo: caían al respaldo y enseñaban la lista genérica de la
      // ciudad. O sea cinco páginas casi iguales por ciudad compitiendo entre
      // ellas, que es contenido fino a escala. La página sigue existiendo y
      // respondiendo para quien llegue por un enlace; lo que se retira es
      // ofrecérsela a Google.
      if (!conLocales.has(`${ciudad}|${e.slug}`)) continue
      paginas.push({
        ruta: join('donde-bailar', e.slug, ciudad),
        titulo: `Dónde bailar ${e.nombre} en ${ciudad} — locales y clases | BailaNow`,
        desc: recorta(`Guía para bailar ${e.nombre} en ${ciudad}: discotecas, academias, clases y`
          + ` noches de ${e.nombre}.${cuantos ? ` ${cuantos} en la guía.` : ''} Actualizado en BailaNow.`),
        url: `${BASE}/donde-bailar/${e.slug}/${seg}`, imagen: null, jsonld: null,
      })
    }
  }
  return paginas
}

const ROLES = { artist: 'Artista', dj: 'DJ', dancer: 'Bailarín/a', instructor: 'Profesor/a de baile',
  venue: 'Local', organizer: 'Organizador/a', user: 'Perfil' }

/**
 * Perfiles públicos. Devuelve DOS páginas por persona: `/p/<id>` y `/u/<id>`,
 * que son la misma página en dos rutas. Las dos declaran el mismo canonical
 * (`/p/<id>`, que es la que va en el sitemap) para que no compitan entre ellas
 * como contenido duplicado.
 */
function dePerfil(p) {
  const rol = ROLES[p.role] || 'Perfil'
  const url = `${BASE}/p/${p.id}`
  const desc = recorta(p.desc?.trim()
    || `${p.name}${p.city ? ` en ${p.city}` : ''}: ${rol.toLowerCase()} en la comunidad de baile latino de BailaNow.`)
  const titulo = `${p.name}${p.city ? ` · ${p.city}` : ''} | BailaNow`
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: p.name, url,
    ...(rol !== 'Perfil' ? { jobTitle: rol } : {}),
    ...(p.desc ? { description: p.desc } : {}),
    ...(p.img ? { image: p.img } : {}),
    ...(p.city ? { address: { '@type': 'PostalAddress', addressLocality: p.city, addressCountry: 'ES' } } : {}),
  }
  return [
    { ruta: join('p', String(p.id)), titulo, desc, url, imagen: p.img, jsonld },
    { ruta: join('u', String(p.id)), titulo, desc, url, imagen: p.img, jsonld: null },
  ]
}

export async function construirPaginas(datos, plantilla, estaticas = []) {
  const paginas = [
    ...estaticas,
    ...deCiudades(datos),
    ...(datos.venues || []).map(deLocal),
    ...(datos.artists || []).map(deArtista),
    ...(datos.events || []).map(deEvento),
    ...(datos.profiles || []).flatMap(dePerfil),
    ...(datos.blog || []).map(deArticulo),
  // Un titulo que empieza por espacio o por separador significa que el nombre
  // de la entidad venia vacio: " · Madrid | BailaNow" no es una pagina, es
  // basura indexable. La fuente ya filtra, pero el script no debe fiarse: un
  // dato sucio nuevo no puede colarse como pagina.
  ].filter(p => p.titulo && !/^[\s·—|-]/.test(p.titulo))
  return paginas.map(p => ({ ruta: p.ruta, html: cabecera(plantilla, p) }))
}

// Ejecutado como script (no al importarlo desde una prueba).
if (process.argv[1] && process.argv[1].endsWith('gen-prerender.mjs')) {
  // ── 1. Verificación de Google Search Console ──
  // Va ANTES del prerenderizado y en su propio try: no depende de la red, así
  // que una caída de la fuente de datos no debe dejar el sitio sin verificar.
  // Se pone con la variable VITE_GOOGLE_SITE_VERIFICATION en Vercel; sin ella
  // no se añade nada (una etiqueta con un valor de relleno es peor que ninguna).
  let plantillaBase = null
  try {
    plantillaBase = await readFile(join(DIST, 'index.html'), 'utf8')
    const codigo = (process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim()
    if (codigo && !/[<>"]/.test(codigo)) {
      // Una etiqueta DENTRO de un comentario HTML no es una etiqueta. `index.html`
      // llevaba el ejemplo comentado, así que la comprobación daba positivo y el
      // código real se escribía dentro del comentario: Google no lo veía nunca y
      // el build informaba de que la etiqueta estaba puesta. Por eso se busca
      // sobre la plantilla SIN comentarios, y si no hay etiqueta de verdad se
      // añade antes de `</head>` en vez de tocar el comentario.
      const sinComentarios = plantillaBase.replace(/<!--[\s\S]*?-->/g, '')
      const etiqueta = `<meta name="google-site-verification" content="${codigo}" />`
      if (/name="google-site-verification"/i.test(sinComentarios)) {
        plantillaBase = plantillaBase.replace(
          /<meta name="google-site-verification" content="[^"]*"\s*\/?>/i, etiqueta)
      } else {
        plantillaBase = plantillaBase.replace('</head>', `  ${etiqueta}\n  </head>`)
      }
      // No basta con haber escrito: hay que comprobar que la etiqueta quedó
      // FUERA de los comentarios. Si no, se avisa en vez de cantar victoria.
      const efectiva = plantillaBase.replace(/<!--[\s\S]*?-->/g, '').includes(etiqueta)
      await writeFile(join(DIST, 'index.html'), plantillaBase, 'utf8')
      console.log(efectiva
        ? '[verificacion] etiqueta de Google Search Console puesta'
        : '[verificacion] AVISO: la etiqueta no quedó activa (¿dentro de un comentario?); Search Console NO verificará')
    } else if (codigo) {
      console.warn('[verificacion] AVISO: el codigo tiene caracteres no validos; no se pone')
    }
  } catch (err) {
    console.warn(`[verificacion] AVISO: no se pudo poner la etiqueta (${err.message})`)
  }

  const plantilla = plantillaBase ?? await readFile(join(DIST, 'index.html'), 'utf8')

  const escribir = async (paginas) => {
    for (const { ruta, html } of paginas) {
      const dir = join(DIST, ruta)
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, 'index.html'), html, 'utf8')
    }
  }

  // ── 2. Páginas fijas ──
  // Van ANTES y en su propio try, porque sus textos están en el repositorio y
  // no dependen de la red. Antes todo colgaba de una sola llamada: si la
  // descarga de fichas fallaba, estas 26 páginas se quedaban sin cabecera
  // propia sin tener por qué. Son justo las que siempre deben funcionar.
  let fijasEscritas = 0
  try {
    const paginas = await construirPaginas({}, plantilla, await fijas())
    await escribir(paginas)
    fijasEscritas = paginas.length
    console.log(`[prerender] OK · ${fijasEscritas} páginas fijas con cabecera propia`)
  } catch (err) {
    console.warn(`[prerender] AVISO: fallaron las páginas fijas (${err.message}). El build continúa.`)
  }

  // ── 3. Fichas (locales, artistas, eventos, perfiles) ──
  try {
    const res = await fetch(FN, { headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const datos = await res.json()
    if (Array.isArray(datos.fallos) && datos.fallos.length) {
      console.warn(`[prerender] AVISO: la fuente reporta consultas fallidas: ${datos.fallos.join(' · ')}`)
    }
    const todas = await construirPaginas(datos, plantilla, [])
    if (!todas.length) throw new Error('la fuente no devolvió ninguna ficha')
    await escribir(todas)
    console.log(`[prerender] OK · ${todas.length} fichas con cabecera propia`
      + ` (${(datos.venues || []).length} locales, ${(datos.artists || []).length} artistas, ${(datos.events || []).length} eventos, ${(datos.blog || []).length} articulos)`)
  } catch (err) {
    console.warn(`[prerender] AVISO: no se pudieron prerenderizar las fichas (${err.message}).`
      + ` El build continúa; se sirven como hasta ahora${fijasEscritas ? ' (las páginas fijas sí están)' : ''}.`)
  }
}

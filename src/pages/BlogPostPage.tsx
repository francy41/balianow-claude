import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Clock, MapPin, Calendar, Loader2, ArrowLeft, BookOpen } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { useJsonLd } from '../hooks/useJsonLd';
import Markdown from '../components/Markdown';
import {
  leerArticulo, catalogoDelArticulo, articulosRelacionados,
  type BlogArticulo, type LocalDelArticulo, type EventoDelArticulo,
} from '../lib/blog';

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [a, setA] = useState<BlogArticulo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [noExiste, setNoExiste] = useState(false);
  const [locales, setLocales] = useState<LocalDelArticulo[]>([]);
  const [eventos, setEventos] = useState<EventoDelArticulo[]>([]);
  const [relacionados, setRelacionados] = useState<BlogArticulo[]>([]);

  useEffect(() => {
    if (!slug) return;
    let vivo = true;
    setCargando(true);
    setNoExiste(false);
    leerArticulo(slug)
      .then(art => {
        if (!vivo) return;
        if (!art) { setNoExiste(true); return; }
        setA(art);
        catalogoDelArticulo(art).then(c => { if (vivo) { setLocales(c.locales); setEventos(c.eventos); } }).catch(() => {});
        articulosRelacionados(art).then(r => { if (vivo) setRelacionados(r); }).catch(() => {});
      })
      .catch(() => { if (vivo) setNoExiste(true); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [slug]);

  useSeo({
    title: a?.seo_title || a?.titulo || 'Blog | BailaNow',
    description: a?.seo_description || a?.extracto || undefined,
    path: `/blog/${slug}`,
    image: a?.og_image || a?.imagen_url || undefined,
  });

  // Article. Si el artículo no tiene autor NO se emite `author`: una firma
  // inventada en contenido editorial es de lo que Google penaliza. Y una firma
  // de marca va como `Organization`, no como `Person`, que sería marcado falso.
  useJsonLd(a ? {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.titulo,
    description: a.seo_description || a.extracto || undefined,
    image: a.og_image || a.imagen_url || undefined,
    datePublished: a.publicado_en || undefined,
    dateModified: a.updated_at,
    inLanguage: a.idioma,
    mainEntityOfPage: { '@type': 'WebPage', '@id': `https://www.bailanow.com/blog/${a.slug}` },
    publisher: { '@type': 'Organization', name: 'BailaNow', url: 'https://www.bailanow.com' },
    ...(a.autor_nombre ? { author: {
      '@type': /bailanow/i.test(a.autor_nombre) ? 'Organization' : 'Person',
      name: a.autor_nombre,
    } } : {}),
  } : null);

  if (cargando) {
    return <div className="py-24 flex justify-center text-gray-500"><Loader2 className="w-6 h-6 animate-spin" /></div>;
  }

  if (noExiste || !a) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <BookOpen className="w-10 h-10 text-gray-300 mx-auto" />
        <h1 className="mt-3 text-2xl font-display font-black text-gray-900">Este artículo no existe</h1>
        <p className="mt-2 text-gray-600">Puede que se haya retirado o que la dirección esté mal escrita.</p>
        <Link to="/blog" className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand text-white font-semibold">
          <ArrowLeft className="w-4 h-4" /> Ver el blog
        </Link>
      </div>
    );
  }

  const esBorrador = a.estado !== 'publicado' ||
    (a.publicado_en ? new Date(a.publicado_en) > new Date() : true);

  return (
    <article className="max-w-3xl mx-auto px-4 py-8">
      {esBorrador && (
        <div className="mb-6 rounded-xl border-2 border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Vista de administrador.</strong> Este artículo está en «{a.estado}»
          {a.publicado_en && new Date(a.publicado_en) > new Date() &&
            ` y se publicará el ${new Date(a.publicado_en).toLocaleString('es-ES')}`}. El público no lo ve.
        </div>
      )}

      <nav className="flex items-center gap-2 text-sm text-gray-500">
        <Link to="/" className="hover:text-brand">Inicio</Link><span>/</span>
        <Link to="/blog" className="hover:text-brand">Blog</Link><span>/</span>
        <span className="truncate">{a.titulo}</span>
      </nav>

      <h1 className="mt-3 text-3xl sm:text-4xl font-display font-black text-gray-900 leading-tight">{a.titulo}</h1>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-500">
        {a.autor_nombre && <span>Por {a.autor_nombre}</span>}
        {a.publicado_en && <time dateTime={a.publicado_en}>
          {new Date(a.publicado_en).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
        </time>}
        {a.lectura_min && <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{a.lectura_min} min de lectura</span>}
        {(a.estilo || a.ciudad) && (
          <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand text-xs font-semibold">
            {[a.estilo, a.ciudad].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>

      {a.imagen_url && (
        <figure className="mt-6">
          <img src={a.imagen_url} alt={a.imagen_alt || a.titulo}
               className="w-full rounded-2xl aspect-[16/9] object-cover" />
          {a.imagen_alt && <figcaption className="text-xs text-gray-500 mt-2">{a.imagen_alt}</figcaption>}
        </figure>
      )}

      {a.extracto && <p className="mt-6 text-lg text-gray-700 leading-relaxed font-medium">{a.extracto}</p>}

      <div className="mt-2">
        <Markdown texto={a.cuerpo} />
      </div>

      {/* Catálogo REAL. Si la ciudad no tiene locales en Supabase, esta sección
          no se pinta: es preferible no decir nada a inventarse una lista. */}
      {locales.length > 0 && (
        <section className="mt-12 rounded-2xl border border-gray-200 bg-gray-50 p-5">
          <h2 className="font-display font-black text-xl text-gray-900">
            Dónde bailar en {a.ciudad}
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            {locales.length} {locales.length === 1 ? 'sitio' : 'sitios'} del catálogo de BailaNow.
          </p>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {locales.map(l => (
              <li key={l.id}>
                <Link to={`/venues/${l.id}`}
                      className="flex gap-3 p-3 rounded-xl bg-white border border-gray-200 hover:border-brand/40 transition-colors">
                  <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-brand/15 to-brand-secondary/15 overflow-hidden shrink-0">
                    {l.image_url && <img src={l.image_url} alt="" loading="lazy" className="w-full h-full object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{l.name}</p>
                    {l.address && <p className="text-xs text-gray-500 truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />{l.address}
                    </p>}
                    {l.style?.length ? (
                      <p className="text-xs text-brand mt-0.5 truncate">{l.style.slice(0, 3).join(' · ')}</p>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/venues" className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">
            Ver todos los locales →
          </Link>
        </section>
      )}

      {eventos.length > 0 && (
        <section className="mt-6 rounded-2xl border border-gray-200 p-5">
          <h2 className="font-display font-black text-xl text-gray-900">Próximos eventos en {a.ciudad}</h2>
          <ul className="mt-3 space-y-2">
            {eventos.map(e => (
              <li key={e.id}>
                <Link to={`/eventos/${e.id}`} className="flex items-center gap-3 text-sm hover:text-brand">
                  <Calendar className="w-4 h-4 text-brand shrink-0" />
                  <span className="font-semibold">{e.title}</span>
                  {e.date && <span className="text-gray-500">{e.date.slice(0, 10)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {relacionados.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display font-black text-xl text-gray-900">Sigue leyendo</h2>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {relacionados.map(r => (
              <Link key={r.id} to={`/blog/${r.slug}`}
                    className="p-4 rounded-xl border border-gray-200 hover:border-brand/40 transition-colors">
                <p className="font-semibold text-gray-900 leading-snug line-clamp-3">{r.titulo}</p>
                {r.lectura_min && <p className="mt-2 text-xs text-gray-500">{r.lectura_min} min</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

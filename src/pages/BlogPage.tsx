import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, Clock, Search, Loader2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { useJsonLd } from '../hooks/useJsonLd';
import { listarArticulos, listarCategorias, type BlogArticulo, type BlogCategoria } from '../lib/blog';

const POR_PAGINA = 12;

export default function BlogPage() {
  const { categoria } = useParams<{ categoria?: string }>();
  const [params, setParams] = useSearchParams();
  const buscar = params.get('q') || '';
  const pagina = Math.max(1, parseInt(params.get('p') || '1', 10));

  const [cats, setCats] = useState<BlogCategoria[]>([]);
  const [arts, setArts] = useState<BlogArticulo[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cat = cats.find(c => c.slug === categoria);

  useEffect(() => { listarCategorias().then(setCats).catch(() => setCats([])); }, []);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    setError(null);
    listarArticulos({ categoria, buscar, limite: POR_PAGINA, desde: (pagina - 1) * POR_PAGINA })
      .then(r => { if (vivo) { setArts(r.articulos); setTotal(r.total); } })
      .catch(e => { if (vivo) setError(e.message); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [categoria, buscar, pagina]);

  const titulo = cat
    ? (cat.seo_title || `${cat.nombre}: guías y artículos | BailaNow`)
    : 'Blog de baile latino: bachata, salsa y kizomba | BailaNow';
  const desc = cat
    ? (cat.seo_description || cat.descripcion || `Artículos y guías sobre ${cat.nombre.toLowerCase()}.`)
    : 'Guías de ciudad, consejos y cultura del baile latino: dónde bailar, cómo empezar y qué pasa en cada escena.';
  const ruta = cat ? `/blog/categoria/${cat.slug}` : '/blog';

  useSeo({ title: titulo, description: desc, path: ruta });
  useJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Blog de BailaNow',
    url: 'https://www.bailanow.com' + ruta,
    description: desc,
  });

  const paginas = Math.ceil(total / POR_PAGINA);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <header className="mb-8">
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Link to="/" className="hover:text-brand">Inicio</Link>
          <span>/</span>
          {cat ? <><Link to="/blog" className="hover:text-brand">Blog</Link><span>/</span><span>{cat.nombre}</span></>
               : <span>Blog</span>}
        </div>
        <h1 className="mt-2 text-3xl sm:text-4xl font-display font-black text-gray-900">
          {cat ? <>{cat.emoji} {cat.nombre}</> : 'El blog de BailaNow'}
        </h1>
        <p className="mt-2 text-gray-600 max-w-2xl">
          {cat?.descripcion || 'Dónde bailar, cómo empezar y qué está pasando en la escena latina de cada ciudad.'}
        </p>
      </header>

      {cats.length > 0 && (
        <nav className="flex gap-2 overflow-x-auto pb-3 mb-6 -mx-4 px-4">
          <Link
            to="/blog"
            className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold border ${
              !categoria ? 'bg-brand text-white border-brand' : 'bg-white text-gray-700 border-gray-200'}`}
          >Todo</Link>
          {cats.map(c => (
            <Link
              key={c.id}
              to={`/blog/categoria/${c.slug}`}
              className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-semibold border ${
                categoria === c.slug ? 'bg-brand text-white border-brand' : 'bg-white text-gray-700 border-gray-200'}`}
            >{c.emoji} {c.nombre}</Link>
          ))}
        </nav>
      )}

      <div className="relative mb-6 max-w-md">
        <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          defaultValue={buscar}
          onChange={e => {
            const v = e.target.value;
            const p = new URLSearchParams(params);
            if (v) p.set('q', v); else p.delete('q');
            p.delete('p');
            setParams(p, { replace: true });
          }}
          placeholder="Buscar en el blog"
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm"
        />
      </div>

      {error && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 text-sm text-red-700">
          No se pudieron cargar los artículos: {error}
        </div>
      )}

      {cargando ? (
        <div className="py-16 flex justify-center text-gray-500">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : arts.length === 0 ? (
        <div className="py-16 text-center">
          <BookOpen className="w-10 h-10 text-gray-300 mx-auto" />
          <p className="mt-3 font-semibold text-gray-900">
            {buscar ? 'No hay artículos que coincidan' : 'Todavía no hay artículos publicados aquí'}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {buscar ? 'Prueba con otra palabra.' : 'Pronto habrá guías de las ciudades donde se baila.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {arts.map(a => (
            <Link
              key={a.id}
              to={`/blog/${a.slug}`}
              className="group rounded-2xl overflow-hidden border border-gray-200 bg-white hover:shadow-lg transition-shadow"
            >
              <div className="aspect-[16/10] bg-gradient-to-br from-brand/15 to-brand-secondary/15 overflow-hidden">
                {a.imagen_url ? (
                  <img src={a.imagen_url} alt={a.imagen_alt || a.titulo} loading="lazy"
                       className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <BookOpen className="w-8 h-8 text-brand/40" />
                  </div>
                )}
              </div>
              <div className="p-4">
                {(a.ciudad || a.estilo) && (
                  <p className="text-xs font-semibold text-brand uppercase tracking-wide">
                    {[a.estilo, a.ciudad].filter(Boolean).join(' · ')}
                  </p>
                )}
                <h2 className="mt-1 font-display font-black text-gray-900 leading-snug group-hover:text-brand">
                  {a.titulo}
                </h2>
                {a.extracto && <p className="mt-2 text-sm text-gray-600 line-clamp-3">{a.extracto}</p>}
                <div className="mt-3 flex items-center gap-3 text-xs text-gray-500">
                  {a.publicado_en && <time dateTime={a.publicado_en}>
                    {new Date(a.publicado_en).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </time>}
                  {a.lectura_min && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{a.lectura_min} min</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {paginas > 1 && (
        <nav className="mt-10 flex justify-center gap-2">
          {Array.from({ length: paginas }, (_, n) => n + 1).map(n => (
            <button
              key={n}
              onClick={() => { const p = new URLSearchParams(params); p.set('p', String(n)); setParams(p); window.scrollTo(0, 0); }}
              className={`w-9 h-9 rounded-lg text-sm font-semibold ${
                n === pagina ? 'bg-brand text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
            >{n}</button>
          ))}
        </nav>
      )}
    </div>
  );
}

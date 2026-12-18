import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Star, Loader2, Tv, Sparkles, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/appStore';
import { TV_GENRES, genreLabel } from './tvGenres';

export interface TVTitle {
  id: string;
  title: string;
  slug: string | null;
  description: string | null;
  type: string;
  style: string | null;
  level: string | null;
  cover_url: string | null;
  access: 'free' | 'basico' | 'premium';
  featured: boolean;
  rating: number;
  views: number;
  /** Posición del algoritmo: minutos vistos + retención + alcance. Lo calcula
   *  `recalcular_scores_tv()` cada hora, no el cliente. */
  score?: number;
  published_at?: string | null;
}

const ACCESS_LABEL: Record<string, string> = { free: 'Gratis', basico: 'Básico', premium: 'Premium' };

function normalize(r: any): TVTitle {
  return {
    id: r.id, title: r.title || '', slug: r.slug || null, description: r.description || null,
    type: r.type || 'clase', style: r.style || null, level: r.level || null,
    cover_url: r.cover_url || null, access: r.access || 'basico',
    featured: !!r.featured, rating: Number(r.rating) || 0, views: Number(r.views) || 0,
    score: Number(r.score) || 0, published_at: r.published_at || r.created_at || null,
  };
}

const TitleCard: React.FC<{ t: TVTitle; onOpen: () => void }> = ({ t, onOpen }) => (
  <button onClick={onOpen} className="group flex-shrink-0 w-44 sm:w-52 text-left">
    <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-800 ring-1 ring-white/10">
      {t.cover_url
        ? <img src={t.cover_url} alt={t.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        : <div className="w-full h-full flex items-center justify-center text-3xl">💃</div>}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
      <span className={`absolute top-2 left-2 text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded ${
        t.access === 'premium' ? 'bg-brand-orange text-white'
        : t.access === 'free' ? 'bg-emerald-500 text-white' : 'bg-white/20 text-white backdrop-blur-sm'}`}>
        {ACCESS_LABEL[t.access]}
      </span>
      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="w-11 h-11 rounded-full bg-white/90 flex items-center justify-center">
          <Play className="w-5 h-5 text-gray-900 ml-0.5" fill="currentColor" />
        </span>
      </div>
    </div>
    <p className="text-white text-sm font-bold mt-2 line-clamp-1">{t.title}</p>
    <p className="text-white/50 text-[11px] flex items-center gap-2">
      {t.style && <span className="capitalize">{t.style}</span>}
      {t.level && <span className="capitalize">· {t.level}</span>}
      {t.rating > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 text-amber-400" fill="currentColor" /> {t.rating.toFixed(1)}</span>}
    </p>
  </button>
);

const Row: React.FC<{ label: string; items: TVTitle[]; onOpen: (t: TVTitle) => void }> = ({ label, items, onOpen }) => {
  if (items.length === 0) return null;
  return (
    <section className="mb-8">
      <h2 className="font-display font-black text-lg text-white mb-3 px-4 sm:px-6">{label}</h2>
      <div className="flex gap-3 overflow-x-auto pb-2 px-4 sm:px-6" style={{ scrollbarWidth: 'none' }}>
        {items.map(t => <TitleCard key={t.id} t={t} onOpen={() => onOpen(t)} />)}
      </div>
    </section>
  );
};

const TVHomePage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [titles, setTitles] = useState<TVTitle[]>([]);
  const [continueTitles, setContinueTitles] = useState<TVTitle[]>([]);
  const [loading, setLoading] = useState(true);
  const [genre, setGenre] = useState('all');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TVTitle[] | null>(null);
  const [searching, setSearching] = useState(false);

  // El catálogo llega YA ordenado por el algoritmo (tv_ranking): lo más visto
  // primero, por minutos vistos y retención, no por reproducciones ni por
  // fecha. Si la función fallara, se cae a la consulta directa de siempre para
  // que la portada no se quede en blanco.
  useEffect(() => {
    let cancelled = false;
    const safety = setTimeout(() => { if (!cancelled) setLoading(false); }, 8000);
    (async () => {
      const { data, error } = await supabase.rpc('tv_ranking', { p_limit: 100 });
      if (cancelled) return;
      if (!error && Array.isArray(data) && data.length > 0) {
        setTitles((data as any[]).map(normalize));
      } else {
        const { data: fb } = await supabase.from('tv_titles').select('*')
          .eq('status', 'published').order('created_at', { ascending: false });
        if (!cancelled) setTitles((fb || []).map(normalize));
      }
      if (!cancelled) setLoading(false);
    })().catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; clearTimeout(safety); };
  }, []);

  // Búsqueda: la hace Postgres (buscar_tv), que combina coincidencia de texto
  // en español, tolerancia a erratas y la posición del algoritmo. Filtrar en el
  // cliente solo encontraría lo que ya está cargado y no perdonaría una tilde.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults(null); return; }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(() => {
      supabase.rpc('buscar_tv', { p_q: q, p_limit: 40 }).then(({ data, error }) => {
        if (cancelled) return;
        setResults(!error && Array.isArray(data) ? (data as any[]).map(normalize) : []);
        setSearching(false);
      }, () => { if (!cancelled) { setResults([]); setSearching(false); } });
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  // Continuar viendo: títulos con progreso no completado del usuario
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user?.id;
      if (!uid) return;
      // Dos consultas en vez del join incrustado: desde la Fase 1 `tv_lessons`
      // tiene RLS y solo la lee su creador, así que el join devolvía null y
      // "Continuar viendo" se quedaba vacío para todo el mundo. La vista
      // pública sí es legible.
      const { data } = await supabase.from('tv_progress')
        .select('updated_at, lesson_id')
        .eq('user_id', uid).eq('completed', false)
        .order('updated_at', { ascending: false }).limit(20);
      const lessonIds = [...new Set((data || []).map((p: any) => p.lesson_id).filter(Boolean))];
      if (cancelled || lessonIds.length === 0) return;
      const { data: ls } = await supabase.from('tv_lessons_publicas')
        .select('id, title_id').in('id', lessonIds);
      const titlePorLeccion: Record<string, string> = {};
      (ls || []).forEach((l: any) => { titlePorLeccion[l.id] = l.title_id; });
      // Se conserva el orden por fecha de progreso, que es el que importa aquí.
      const ids = [...new Set(lessonIds.map(l => titlePorLeccion[l]).filter(Boolean))];
      if (cancelled || ids.length === 0) return;
      const { data: ts } = await supabase.from('tv_titles').select('*').in('id', ids).eq('status', 'published');
      const map: Record<string, TVTitle> = {};
      (ts || []).forEach((t: any) => { map[t.id] = normalize(t); });
      if (!cancelled) setContinueTitles(ids.map(id => map[id]).filter(Boolean));
    })().catch(() => {});
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const featured = useMemo(() => titles.find(t => t.featured) || titles[0], [titles]);
  // `titles` ya viene por algoritmo; para "Nuevos lanzamientos" hace falta el
  // orden por fecha, que es otra cosa distinta.
  const recientes = useMemo(
    () => [...titles].sort((a, b) => (b.published_at || '').localeCompare(a.published_at || '')),
    [titles],
  );
  const byStyle = useMemo(() => {
    const map: Record<string, TVTitle[]> = {};
    titles.forEach(t => { const k = t.style || 'Otros'; (map[k] = map[k] || []).push(t); });
    return map;
  }, [titles]);

  const open = (t: TVTitle) => navigate(`/tv/${t.id}`);

  return (
    <div className="min-h-screen bg-[#0a0a0f] pb-20">
      {/* Hero */}
      <div className="relative overflow-hidden">
        {featured?.cover_url && (
          <img src={featured.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/70 to-[#0a0a0f]/30" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
          <div className="flex items-center gap-2 mb-3">
            <Tv className="w-5 h-5 text-fuchsia-400" />
            <span className="text-fuchsia-400 font-black text-sm tracking-widest uppercase">BailaNow TV</span>
            <button onClick={() => navigate('/membresias')} className="ml-auto text-xs font-bold bg-brand-orange text-white rounded-full px-3 py-1.5">
              Planes · Pareja y Familia 👫
            </button>
          </div>
          {featured ? (
            <>
              <h1 className="font-display font-black text-3xl sm:text-5xl text-white max-w-2xl leading-tight">{featured.title}</h1>
              {featured.description && <p className="text-white/70 text-sm sm:text-base mt-3 max-w-xl line-clamp-3">{featured.description}</p>}
              <button onClick={() => open(featured)} className="mt-5 inline-flex items-center gap-2 bg-white text-gray-900 font-bold rounded-xl px-6 py-3 hover:bg-gray-100 transition-all">
                <Play className="w-4 h-4" fill="currentColor" /> Ver ahora
              </button>
            </>
          ) : (
            <h1 className="font-display font-black text-3xl sm:text-5xl text-white max-w-2xl leading-tight">
              Aprende a bailar <span className="bg-brand-orange bg-clip-text text-transparent">como un profesional</span>
            </h1>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto mt-6">
        {loading ? (
          <div className="py-24 text-center"><Loader2 className="w-8 h-8 mx-auto animate-spin text-fuchsia-500" /></div>
        ) : titles.length === 0 ? (
          <div className="py-24 text-center px-6">
            <Sparkles className="w-10 h-10 mx-auto text-fuchsia-400 mb-3" />
            <p className="text-white font-bold text-lg">Aún no hay clases publicadas</p>
            <p className="text-white/50 text-sm mt-1 max-w-md mx-auto">Estamos incorporando profesores y coreografías. Vuelve pronto para ver el catálogo.</p>
            <button onClick={() => navigate('/precios')} className="mt-5 inline-flex items-center gap-2 bg-brand-orange text-white font-bold rounded-xl px-5 py-2.5 hover:opacity-90 transition-all">
              ¿Eres profe? Publica tu contenido
            </button>
          </div>
        ) : (
          <>
            {/* Nota: en TV solo hay vídeos sueltos; el curso completo o la contratación es en el perfil */}
            <div className="mx-4 sm:mx-6 mb-4 rounded-2xl bg-white/5 ring-1 ring-white/10 p-3 text-center text-white/60 text-xs">
              🎬 En BailaNow TV hay <b className="text-white">vídeos sueltos</b> por categoría. ¿Quieres el <b className="text-white">curso completo</b> o <b className="text-white">contratar</b> al bailarín?
              <button onClick={() => navigate('/artistas')} className="ml-1 underline text-fuchsia-300 font-bold">Hazlo en su perfil</button>.
            </div>

            {/* Buscador */}
            <div className="px-4 sm:px-6 mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Buscar clases, estilos, profesores…"
                  className="w-full bg-white/[0.07] ring-1 ring-white/10 focus:ring-fuchsia-500 text-white placeholder-white/40 rounded-xl pl-9 pr-9 py-2.5 text-sm outline-none transition-all"
                />
                {query && (
                  <button onClick={() => setQuery('')} aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Chips de categorías (20 géneros) */}
            <div className={`flex gap-2 overflow-x-auto px-4 sm:px-6 pb-4 ${results ? 'hidden' : ''}`} style={{ scrollbarWidth: 'none' }}>
              <button onClick={() => setGenre('all')} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${genre === 'all' ? 'bg-white text-gray-900' : 'bg-white/10 text-white/70'}`}>Todas</button>
              {TV_GENRES.map(g => (
                <button key={g.slug} onClick={() => setGenre(g.slug)} className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${genre === g.slug ? 'bg-white text-gray-900' : 'bg-white/10 text-white/70'}`}>{g.emoji} {g.label}</button>
              ))}
            </div>

            {results ? (
              <section className="mb-8 px-4 sm:px-6">
                {searching ? (
                  <div className="py-12 text-center"><Loader2 className="w-6 h-6 mx-auto animate-spin text-fuchsia-500" /></div>
                ) : results.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-white font-bold">Sin resultados para "{query}"</p>
                    <p className="text-white/50 text-sm mt-1">Prueba con el estilo (salsa, bachata, kizomba…) o con el nivel.</p>
                  </div>
                ) : (
                  <>
                    <h2 className="font-display font-black text-lg text-white mb-3">
                      {results.length} resultado{results.length === 1 ? '' : 's'} para "{query}"
                    </h2>
                    <div className="flex flex-wrap gap-3">
                      {results.map(t => <TitleCard key={t.id} t={t} onOpen={() => open(t)} />)}
                    </div>
                  </>
                )}
              </section>
            ) : genre === 'all' ? (
              <>
                <Row label="Continuar viendo" items={continueTitles} onOpen={open} />
                {/* Orden del algoritmo: minutos vistos, retención y alcance. */}
                <Row label="🔥 Lo más visto ahora" items={titles.slice(0, 12)} onOpen={open} />
                <Row label="Nuevos lanzamientos" items={recientes.slice(0, 12)} onOpen={open} />
                <Row label="Destacados" items={titles.filter(t => t.featured)} onOpen={open} />
                {Object.entries(byStyle).map(([style, items]) => (
                  <Row key={style} label={style.charAt(0).toUpperCase() + style.slice(1)} items={items} onOpen={open} />
                ))}
              </>
            ) : (
              <section className="mb-8 px-4 sm:px-6">
                <h2 className="font-display font-black text-lg text-white mb-3">{genreLabel(genre)}</h2>
                {(() => {
                  const g = genre.toLowerCase();
                  const list = titles.filter(t => { const s = (t.style || '').toLowerCase(); return s === g || s.includes(g) || g.includes(s); });
                  return list.length === 0
                    ? <p className="text-white/50 text-sm">Aún no hay vídeos en esta categoría. Vuelve pronto.</p>
                    : <div className="flex flex-wrap gap-3">{list.map(t => <TitleCard key={t.id} t={t} onOpen={() => open(t)} />)}</div>;
                })()}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default TVHomePage;

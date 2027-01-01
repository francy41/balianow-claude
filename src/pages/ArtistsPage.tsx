import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Users, CheckCircle, Radio } from 'lucide-react';
import { supabase, PUBLIC_PROFILE_COLUMNS } from '../lib/supabase';
import { fixText } from '../lib/text';

// Etiqueta del tipo de artista en español (la BD guarda el valor en inglés).
//
// ESTA TABLA ES LA UNICA FUENTE: la usan el rotulo de la tarjeta, el chip del
// filtro y la traduccion del `?tipo=` de la URL. Hasta el 1/1/2027 habia DOS
// tablas distintas y se contradecian: aqui `singer` era "Cantante" y en
// `tipoToLabel` era "Artista". O sea que la tarjeta de un cantante ponia
// "Cantante" y sin embargo solo salia al filtrar por "Artista" — y "Cantante"
// ni siquiera estaba entre las opciones del filtro, asi que no habia forma de
// encontrarlo. Con una sola tabla eso no puede volver a pasar.
//
// Los tipos que hay HOY en la base de datos (1/1/2027): dancer 25, dj 10,
// band 3, instructor 3, singer 2 en `artists`; y artist 4, dj 2, dancer 2
// entre los perfiles. `artist` NO existe en la tabla `artists`, asi que la
// categoria "Artistas" del home se sostiene sobre los cantantes y los
// perfiles, no sobre ella.
const TYPE_LABELS: Record<string, string> = {
  dj: 'DJ', dancer: 'Bailarín/a', singer: 'Cantante', musician: 'Músico/a',
  band: 'Banda', instructor: 'Instructor/a', artist: 'Artista', animador: 'Animador/a',
  choreographer: 'Coreógrafo/a', 'event-organizer': 'Organizador/a',
  promoter: 'Promotor/a', videographer: 'Videógrafo/a', photographer: 'Fotógrafo/a',
};
const typeLabel = (t: string) => TYPE_LABELS[t] || 'Artista';
import { Badge, StarRating, Avatar, SectionHeader, EmptyState } from '../components/ui';
import DemoBadge from '../components/DemoBadge';
import AppImage from '../components/ui/AppImage';
import ClaimProfileButton from '../components/ClaimProfileButton';
import { CardGridSkeleton } from '../components/Skeleton';
import { FilterFacet, ActiveFilterBar, FilterPanel } from '../components/SmartFilters';
import LiveFab from '../components/LiveFab';
import { usePageMeta } from '../hooks/usePageMeta';
import { useDanceStyles } from '../lib/danceStyles';

interface DbArtist {
  id: string;
  name: string;
  type: 'dj' | 'dancer' | 'singer' | 'musician' | 'band' | 'instructor' | 'artist' | 'animador';
  city: string;
  country?: string;
  cover?: string;
  avatar?: string;
  genre: string[];
  rating: number;
  reviews: number;
  followers: number;
  priceFrom: number;
  isVerified?: boolean;
  isPremium?: boolean;
  isLive?: boolean;
  bio?: string;
  source: 'artist' | 'profile';
  userId?: string;
}

// Las opciones del filtro salen de TYPE_LABELS, no de una lista escrita a
// mano: una lista aparte es como "Cantante" acabo sin chip propio pese a
// existir en los datos. El orden se fija aqui; lo que no este, va al final.
const ORDEN_TIPOS = ['Artista', 'Bailarín/a', 'DJ', 'Cantante', 'Banda', 'Instructor/a', 'Músico/a', 'Animador/a'];
const TYPES = ['Todos', ...Array.from(new Set(Object.values(TYPE_LABELS)))
  .sort((a, b) => {
    const ia = ORDEN_TIPOS.indexOf(a), ib = ORDEN_TIPOS.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  })];

const normalizeRoleToType = (role: string): DbArtist['type'] | null => {
  const r = String(role || '').toLowerCase();
  if (r === 'dj')                                  return 'dj';
  if (r === 'dancer')                              return 'dancer';
  if (r === 'singer')                              return 'singer';
  if (r === 'musician')                            return 'musician';
  if (r === 'band')                                return 'band';
  if (r === 'instructor' || r === 'teacher')       return 'instructor';
  if (r === 'animador')                            return 'animador';
  if (['artist','performer','choreographer','event-organizer','promoter','videographer','photographer'].includes(r)) return 'artist';
  // 'user' y 'vendor' NO son artistas → no aparecen en /artistas (antes se colaban).
  return null;
};

const cleanCity = (s: string | null | undefined) => (s || '').split(/[,\-\/(]/)[0].trim();

const ArtistsPage: React.FC = () => {
  usePageMeta({
    title: 'Artistas, DJs y Bailarines',
    description: 'Encuentra los mejores DJs, bailarines, cantantes e instructores latinos. Contrata talento verificado para tu evento o clase.',
  });
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialType = params.get('tipo') || 'Todos';

  const [items, setItems] = useState<DbArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadStats, setLoadStats] = useState<{ artists: number; profiles: number }>({ artists: 0, profiles: 0 });
  const [debugInfo, setDebugInfo] = useState<string>('');

  const runDebug = async () => {
    const log: string[] = [];
    log.push(`URL: ${import.meta.env.VITE_SUPABASE_URL || '(undefined)'}`);
    log.push(`KEY: ${(import.meta.env.VITE_SUPABASE_ANON_KEY || '').slice(0, 30)}...`);
    log.push(`Session: ${(await supabase.auth.getSession()).data.session?.user?.email || '(no session)'}`);
    try {
      const t0 = Date.now();
      const { data, error, status, statusText } = await supabase.from('artists').select('id,name,type').limit(3);
      log.push(`/artists ${status} ${statusText} in ${Date.now()-t0}ms`);
      if (error) log.push(`  ERROR: ${error.message} (code: ${error.code})`);
      else log.push(`  OK: ${data?.length} rows. Sample: ${JSON.stringify(data?.[0])}`);
    } catch (e: any) { log.push(`/artists EXCEPTION: ${e.message}`); }
    try {
      const t0 = Date.now();
      const { data, error, status, statusText } = await supabase.from('profiles').select('id,full_name,role').limit(3);
      log.push(`/profiles ${status} ${statusText} in ${Date.now()-t0}ms`);
      if (error) log.push(`  ERROR: ${error.message} (code: ${error.code})`);
      else log.push(`  OK: ${data?.length} rows. Sample: ${JSON.stringify(data?.[0])}`);
    } catch (e: any) { log.push(`/profiles EXCEPTION: ${e.message}`); }
    setDebugInfo(log.join('\n'));
  };
  // Misma tabla que el rotulo de la tarjeta. Un `?tipo=` desconocido cae en
  // 'Todos' a proposito: mejor enseñar todo que una lista vacia sin explicar.
  const tipoToLabel = (tp: string) => TYPE_LABELS[tp] || 'Todos';
  const [selectedType, setSelectedType] = useState([tipoToLabel(initialType)]);
  // Al navegar entre categorías (DJs, Bailarines…) solo cambia el ?tipo= de la URL,
  // NO se re-monta el componente, así que hay que sincronizar el filtro con el param.
  useEffect(() => { setSelectedType([tipoToLabel(params.get('tipo') || '')]); }, [params]);
  const [selectedGenre, setSelectedGenre] = useState(['Todos']);
  const danceStyles = useDanceStyles();
  const GENRES = ['Todos', ...danceStyles];
  const [selectedCity, setSelectedCity] = useState(['Todas']);
  const [onlyLive, setOnlyLive] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'price' | 'followers'>('rating');

  // ── Load from Supabase ────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const safety = setTimeout(() => { if (!cancelled) { setLoading(false); } }, 8000);

    (async () => {
      const combined: DbArtist[] = [];
      let artistCount = 0, profileCount = 0;
      const errors: string[] = [];

      // 1) tabla artists (artistas tradicionales)
      try {
        const { data, error } = await supabase.from('artists').select('*');
        if (error) errors.push(`artists: ${error.message}`);
        artistCount = data?.length || 0;
        data?.forEach((a: any) => {
          combined.push({
            id:         a.id,
            name:       fixText(a.name),
            type:       a.type || 'artist',
            city:       fixText(cleanCity(a.city)),
            country:    a.country,
            cover:      a.cover || a.avatar,
            avatar:     a.avatar,
            genre:      Array.isArray(a.genre) ? a.genre : (a.genre ? [a.genre] : []),
            rating:     Number(a.rating) || 0,
            reviews:    Number(a.reviews) || 0,
            followers:  Number(a.followers) || 0,
            priceFrom:  Number(a.price_from || a.priceFrom) || 0,
            isVerified: !!a.is_verified,
            isPremium:  !!a.is_premium,
            isLive:     !!a.is_live,
            bio:        a.bio,
            userId:     a.user_id || '',
            source:     'artist',
          });
        });
      } catch (e: any) { errors.push(`artists fetch: ${e?.message}`); console.warn('[artists] artists table', e); }

      // 2) tabla profiles (usuarios con rol artista/dj/dancer/etc)
      try {
        const { data, error } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLUMNS);
        if (error) errors.push(`profiles: ${error.message}`);
        data?.forEach((p: any) => {
          const t = normalizeRoleToType(p.role);
          if (!t) return;
          combined.push({
            id:         p.id,
            name:       fixText(p.full_name || p.email || 'Usuario'),
            type:       t,
            city:       fixText(cleanCity(p.city || p.location)),
            country:    p.country,
            cover:      p.cover_photo || p.avatar_url,
            avatar:     p.avatar_url,
            genre:      Array.isArray(p.styles) ? p.styles : (Array.isArray(p.genre) ? p.genre : []),
            rating:     0,
            reviews:    0,
            followers:  0,
            priceFrom:  0,
            isVerified: !!p.verified,
            isPremium:  false,
            isLive:     !!p.is_live,
            bio:        p.bio,
            userId:     p.id,
            source:     'profile',
          });
        });
      } catch (e: any) { errors.push(`profiles fetch: ${e?.message}`); console.warn('[artists] profiles', e); }
      profileCount = combined.length - artistCount;

      // Sin mock: si no hay datos reales, empty state honesto (no fantasmas imposibles de borrar).

      if (!cancelled) {
        setItems(combined);
        setLoadStats({ artists: artistCount, profiles: profileCount });
        if (errors.length > 0 && combined.length === 0) setLoadError(errors.join(' · '));
        setLoading(false);
      }
    })().catch(e => {
      console.error('[artists] fatal', e);
      if (!cancelled) { setLoadError(e?.message || 'Error desconocido'); setLoading(false); }
    });

    return () => { cancelled = true; clearTimeout(safety); };
  }, []);

  // ── Lista dinámica de ciudades ────────────────────────────────
  const cities = useMemo(() => {
    const set = new Set<string>(['Todas']);
    items.forEach(i => { if (i.city) set.add(i.city); });
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter(a => {
      // Se compara con la MISMA etiqueta que se pinta en la tarjeta. Antes era
      // una cadena de comparaciones a mano que habia que ampliar por cada tipo
      // nuevo, y `singer` estaba metido dentro de 'Artista' aunque su tarjeta
      // dijera 'Cantante': quien filtraba por lo que leia no encontraba nada.
      const matchType = selectedType.includes('Todos') || selectedType.includes(typeLabel(a.type));
      const matchGenre = selectedGenre.includes('Todos') || selectedGenre.some(g => a.genre.includes(g));
      const matchCity = selectedCity.includes('Todas') || selectedCity.includes(a.city);
      const matchLive = !onlyLive || a.isLive;
      const matchVerified = !onlyVerified || a.isVerified;
      return matchType && matchGenre && matchCity && matchLive && matchVerified;
    }).sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'price') return (a.priceFrom || 9999) - (b.priceFrom || 9999);
      return b.followers - a.followers;
    });
  }, [items, selectedType, selectedGenre, selectedCity, onlyLive, onlyVerified, sortBy]);

  const goToProfile = (a: DbArtist) => {
    // Perfiles de usuarios → página pública /p/:id ; artistas tradicionales → /artistas/:id
    if (a.source === 'profile') navigate(`/p/${a.id}`);
    else navigate(`/artistas/${a.id}`);
  };

  // ── Filtros activos (para la barra de pills quitables) ──
  const removeFrom = (setter: React.Dispatch<React.SetStateAction<string[]>>, val: string, allLabel: string) =>
    setter(prev => { const n = prev.filter(x => x !== val && x !== allLabel); return n.length ? n : [allLabel]; });
  const activeChips: { label: string; onRemove: () => void }[] = [
    ...selectedType.filter(t => t !== 'Todos').map(t => ({ label: t, onRemove: () => removeFrom(setSelectedType, t, 'Todos') })),
    ...selectedGenre.filter(g => g !== 'Todos').map(g => ({ label: g, onRemove: () => removeFrom(setSelectedGenre, g, 'Todos') })),
    ...selectedCity.filter(c => c !== 'Todas').map(c => ({ label: `📍 ${c}`, onRemove: () => removeFrom(setSelectedCity, c, 'Todas') })),
  ];
  if (onlyLive) activeChips.push({ label: '🔴 En vivo', onRemove: () => setOnlyLive(false) });
  if (onlyVerified) activeChips.push({ label: '✓ Verificados', onRemove: () => setOnlyVerified(false) });
  const clearAll = () => { setSelectedType(['Todos']); setSelectedGenre(['Todos']); setSelectedCity(['Todas']); setOnlyLive(false); setOnlyVerified(false); };

  return (
    <div className="min-h-screen bg-surface py-6">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-6 relative overflow-hidden rounded-3xl bg-gradient-to-br from-gray-900 via-fuchsia-950 to-black p-6 sm:p-8 text-white">
          <div className="absolute -top-10 -right-10 w-48 h-48 bg-brand/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-52 h-52 bg-brand-secondary/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-pink-300">🎧 Artistas</span>
            <h1 className="font-display font-black text-3xl sm:text-4xl mt-1.5 leading-tight">Artistas y talento latino</h1>
            <p className="text-white/70 mt-1.5 text-sm sm:text-base max-w-xl">Los mejores DJs, bailarines, cantantes y músicos latinos</p>
          </div>
        </div>

        <div className="flex items-center gap-3 mb-4">
          <FilterPanel activeCount={activeChips.length} resultCount={filtered.length} onClear={clearAll}>
            <FilterFacet label="Tipo" icon={<span>🎭</span>} options={TYPES} selected={selectedType} onChange={setSelectedType} />
            <FilterFacet label="Género" icon={<span>🎵</span>} options={GENRES} selected={selectedGenre} onChange={setSelectedGenre} collapsible limit={8} />
            <FilterFacet label="Ciudad" icon={<span>📍</span>} options={cities} selected={selectedCity} onChange={setSelectedCity} collapsible limit={8} />

            <div>
              <span className="text-ink-tertiary text-xs font-semibold uppercase tracking-wide">Opciones</span>
              <div className="flex items-center gap-3 flex-wrap mt-2">
                <button
                  onClick={() => setOnlyLive(!onlyLive)}
                  className={`flex items-center min-h-11 gap-2 px-4 rounded-full text-sm font-semibold border transition-all ${onlyLive ? 'bg-red-500 text-white border-red-500' : 'bg-surface-elevated text-ink-secondary border-hairline/10 hover:border-red-400 hover:text-red-500'}`}
                >
                  <Radio className="w-3.5 h-3.5" /> Solo en vivo
                </button>
                <button
                  onClick={() => setOnlyVerified(!onlyVerified)}
                  className={`flex items-center min-h-11 gap-2 px-4 rounded-full text-sm font-semibold border transition-all ${onlyVerified ? 'bg-blue-600 text-white border-blue-600' : 'bg-surface-elevated text-ink-secondary border-hairline/10 hover:border-blue-400 hover:text-blue-500'}`}
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Verificados
                </button>
              </div>
            </div>

            <div>
              <span className="text-ink-tertiary text-xs font-semibold uppercase tracking-wide">Ordenar por</span>
              <div className="flex gap-2 flex-wrap mt-2">
                {(['rating', 'price', 'followers'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setSortBy(s)}
                    className={`inline-flex items-center min-h-11 px-4 rounded-xl text-xs font-semibold transition-all border ${sortBy === s ? 'bg-brand-orange text-white border-brand-orange' : 'bg-surface-elevated text-ink-secondary border-hairline/10 hover:border-brand-orange hover:text-brand-orange'}`}
                  >
                    {s === 'rating' ? '⭐ Rating' : s === 'price' ? '💰 Precio' : '👥 Seguidores'}
                  </button>
                ))}
              </div>
            </div>
          </FilterPanel>
          <div className="flex-1 min-w-0 overflow-x-auto">
            {!loading && (
              <ActiveFilterBar
                chips={activeChips}
                count={filtered.length}
                total={items.length}
                noun="artistas"
                onClearAll={clearAll}
              />
            )}
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-4">
            {loading && <p className="text-ink-tertiary text-sm">Cargando…</p>}
          </div>
          {loadError && (
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-700 rounded-lg p-3 mb-4 text-xs text-red-700 dark:text-red-300">
              <strong>⚠ Error cargando datos:</strong> {loadError}
              <div className="mt-1 text-[10px] text-red-500">Comprueba conexión o RLS de Supabase</div>
            </div>
          )}
          {import.meta.env.DEV && !loading && items.length === 0 && (
            <div className="mb-4 p-3 bg-yellow-50 border border-yellow-300 rounded-lg">
              <button onClick={runDebug} className="bg-yellow-500 text-white font-bold text-xs px-3 py-1.5 rounded">
                🔍 Debug: ¿por qué 0 artistas?
              </button>
              {debugInfo && (
                <pre className="mt-2 text-[10px] text-ink-secondary font-mono whitespace-pre-wrap break-all">{debugInfo}</pre>
              )}
            </div>
          )}
          {loading ? (
            <CardGridSkeleton count={8} />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="🎧"
              title="No se encontraron artistas"
              description="Intenta cambiar los filtros o busca con otros términos"
              action={<button onClick={() => { setSelectedType(['Todos']); setSelectedGenre(['Todos']); setSelectedCity(['Todas']); }} className="btn-outline text-sm">Limpiar filtros</button>}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 animate-fade-up">
              {filtered.map(artist => (
                <ArtistCard key={`${artist.source}-${artist.id}`} artist={artist} onClick={() => goToProfile(artist)} />
              ))}
            </div>
          )}
        </div>
      </div>

      <LiveFab defaultCategory="show" label="Iniciar Live" />
    </div>
  );
};

const ArtistCard: React.FC<{ artist: DbArtist; onClick: () => void }> = ({ artist, onClick }) => (
  <div
    onClick={onClick}
    className="card-white overflow-hidden hover:shadow-card-hover transition-all duration-300 cursor-pointer hover:scale-[1.02]"
  >
    <div className="relative h-40 overflow-hidden bg-brand-orange">
      <AppImage src={artist.cover} alt={artist.name} fallback="landscape" className="w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
      {artist.isLive && <Badge variant="live" className="absolute top-2 left-2">🔴 LIVE</Badge>}
      {artist.isPremium && <Badge variant="orange" className="absolute top-2 right-2">👑 PRO</Badge>}
      <DemoBadge ownerId={artist.userId} className={`absolute z-10 ${artist.isLive ? 'top-9 left-2' : 'top-2 left-2'}`} />
      <div className="absolute bottom-3 left-3 flex items-center gap-2">
        <Avatar src={artist.avatar || ''} name={artist.name} size="md" isLive={artist.isLive} />
        <div>
          <div className="flex items-center gap-1">
            <span className="text-white font-semibold text-sm">{artist.name}</span>
            {artist.isVerified && <CheckCircle className="w-3.5 h-3.5 text-blue-400" />}
          </div>
          <span className="text-white/70 text-xs">{typeLabel(artist.type)}</span>
        </div>
      </div>
    </div>

    <div className="p-4">
      {artist.genre.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {artist.genre.slice(0, 3).map(g => (
            <span key={g} className="text-xs bg-pink-50 text-brand-orange px-2 py-0.5 rounded-full font-medium">{g}</span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="space-y-1">
          {artist.rating > 0 && <StarRating rating={artist.rating} count={artist.reviews} />}
          <div className="flex items-center gap-3 text-ink-tertiary text-xs">
            {artist.city && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{artist.city}</span>}
            {artist.followers > 0 && <span className="flex items-center gap-1"><Users className="w-3 h-3" />{artist.followers.toLocaleString()}</span>}
          </div>
        </div>
        {artist.priceFrom > 0 && (
          <div className="text-right">
            <p className="text-xs text-ink-tertiary">Desde</p>
            <p className="text-brand-orange font-bold">€{artist.priceFrom}</p>
          </div>
        )}
      </div>

      <button
        onClick={e => { e.stopPropagation(); onClick(); }}
        className="w-full mt-3 btn-orange text-xs py-2"
      >
        Ver Perfil
      </button>

      {!artist.userId && (
        <div className="mt-2" onClick={e => e.stopPropagation()}>
          <ClaimProfileButton targetTable="artists" targetId={artist.id} targetName={artist.name} fullWidth />
        </div>
      )}
    </div>
  </div>
);

export default ArtistsPage;

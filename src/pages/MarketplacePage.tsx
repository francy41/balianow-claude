import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, ShoppingBag, Loader2, Star } from 'lucide-react';
import { Avatar, Badge, StarRating, SearchBar, EmptyState } from '../components/ui';
import { FilterFacet, ActiveFilterBar, FilterPanel, PriceRange } from '../components/SmartFilters';
import { useAuthStore, useCartStore } from '../store/appStore';
import { supabase } from '../lib/supabase';
import PaymentGateway from '../components/payment/PaymentGateway';

// Semilla de categorias. NO es la lista que se pinta: la lista sale de los
// SERVICIOS que hay de verdad, y esto solo fija el orden de las conocidas.
//
// Estaba escrita a mano y se habia separado de los datos (1/1/2027): las
// cuatro de "Bachata" —la categoria con mas servicios— mas "Salsa",
// "Artistas / Show" y "DJ / Musica" NO aparecian en el filtro, o sea que 7 de
// 13 servicios no se podian encontrar filtrando; y se ofrecia "Produccion",
// que no tiene ni uno. Es la misma familia que los tipos de artista: una
// lista a mano siempre acaba mintiendo sobre los datos.
const ORDEN_CATEGORIAS = ['DJ Set', 'Clases', 'Clases Online', 'Música en Vivo', 'Show Baile', 'Producción', 'Fotografía'];

type SvcRow = {
  id: string; title: string; cover: string; category: string;
  artistId: string; artistName: string; artistAvatar: string;
  price: number; rating: number; reviews: number; orders: number;
  tags: string[]; deliveryDays: number;
};

function normalize(r: any): SvcRow {
  return {
    id: r.id, title: r.title || r.name || '', cover: r.cover || r.image_url || '',
    category: r.category || '', artistId: r.artist_id || r.owner_id || '',
    artistName: r.artist_name || r.name || '', artistAvatar: r.artist_avatar || '',
    price: Number(r.price) || Number(r.price_base) || 0,
    rating: Number(r.rating) || 0, reviews: Number(r.reviews) || 0,
    orders: Number(r.orders) || 0, tags: Array.isArray(r.tags) ? r.tags : [],
    deliveryDays: Number(r.delivery_days) || 1,
  };
}

const MarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { addItem, clearCart } = useCartStore();
  const [services, setServices] = useState<SvcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  // El `?cat=` de la URL. Lo usan el menu lateral (clases, ofertas, talleres) y
  // dos categorias del home (Proyectos -> Produccion, Academia -> Clases).
  // Hasta el 1/1/2027 esta pagina NO leia ningun parametro, asi que esos cinco
  // enlaces prometian un filtro y llevaban al catalogo entero.
  const [params] = useSearchParams();
  const [selectedCat, setSelectedCat] = useState(['Todos']);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 0]);
  const [sortBy, setSortBy] = useState<'rating' | 'price_asc' | 'price_desc' | 'orders'>('rating');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  useEffect(() => {
    let done = false;
    const finish = (rows: SvcRow[]) => { if (done) return; done = true; setServices(rows); setLoading(false); };
    // Safety-timeout: si la consulta se cuelga/rechaza, deja de mostrar el spinner (lista vacía honesta).
    const timer = setTimeout(() => finish([]), 8000);
    supabase.from('services').select('*').eq('admin_status', 'approved').order('rating', { ascending: false }).limit(200)
      .then(
        ({ data }) => { clearTimeout(timer); finish((data || []).map(normalize)); },
        () => { clearTimeout(timer); finish([]); }
      );
    return () => clearTimeout(timer);
  }, []);

  const priceMax = useMemo(() => {
    const m = services.reduce((mx, s) => Math.max(mx, s.price), 0);
    return Math.max(100, Math.ceil(m / 50) * 50);
  }, [services]);

  useEffect(() => {
    if (services.length && priceRange[1] === 0) setPriceRange([0, priceMax]);
  }, [services, priceMax, priceRange]);

  const handleQuickBuy = (service: SvcRow, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) { navigate('/auth'); return; }
    clearCart();
    addItem({
      serviceId: service.id, sellerId: service.artistId,
      sellerName: service.artistName, sellerAvatar: service.artistAvatar,
      title: service.title, price: service.price, extras: [], currency: 'EUR',
    });
    setCheckoutOpen(true);
  };

  // Las categorias que se ofrecen son las que EXISTEN en los servicios
  // cargados, nunca una lista escrita a mano. Asi ningun servicio se queda
  // fuera del filtro y no se ofrece una categoria vacia.
  const CATEGORIES = useMemo(() => {
    const hay = Array.from(new Set(services.map(s => s.category).filter(Boolean)));
    hay.sort((a, b) => {
      const ia = ORDEN_CATEGORIAS.indexOf(a), ib = ORDEN_CATEGORIAS.indexOf(b);
      if (ia < 0 && ib < 0) return a.localeCompare(b, 'es');
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return ['Todos', ...hay];
  }, [services]);

  // El `?cat=` se casa SIN distinguir mayusculas ni acentos: el menu lateral
  // manda "clases" en minuscula y el home manda "Clases". Si no casa ninguna
  // categoria real, se deja en 'Todos' en vez de enseñar una lista vacia.
  useEffect(() => {
    const q = (params.get('cat') || '').trim();
    if (!q || !CATEGORIES.length) return;
    const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const casa = CATEGORIES.find(c => c !== 'Todos' && norm(c) === norm(q));
    setSelectedCat([casa || 'Todos']);
  }, [params, CATEGORIES]);

  const filtered = useMemo(() => {
    return services.filter(s => {
      const matchSearch = !search || s.title.toLowerCase().includes(search.toLowerCase()) ||
        s.artistName.toLowerCase().includes(search.toLowerCase());
      const matchCat = selectedCat.includes('Todos') || selectedCat.includes(s.category);
      const [plo, phi] = priceRange;
      const matchPrice = phi === 0 || (s.price >= plo && (phi >= priceMax || s.price <= phi));
      return matchSearch && matchCat && matchPrice;
    }).sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return b.orders - a.orders;
    });
  }, [services, search, selectedCat, priceRange, priceMax, sortBy]);

  const priceNarrowed = priceRange[1] !== 0 && (priceRange[0] > 0 || priceRange[1] < priceMax);
  const activeChips: { label: string; onRemove: () => void }[] = [
    ...selectedCat.filter(c => c !== 'Todos').map(c => ({ label: c, onRemove: () => setSelectedCat(prev => { const n = prev.filter(x => x !== c && x !== 'Todos'); return n.length ? n : ['Todos']; }) })),
  ];
  if (priceNarrowed) activeChips.push({ label: `💰 ${priceRange[0]}€–${priceRange[1]}€`, onRemove: () => setPriceRange([0, priceMax]) });
  const activeCount = activeChips.length;
  const clearAll = () => { setSelectedCat(['Todos']); setPriceRange([0, priceMax]); setSearch(''); };

  return (
    <div className="min-h-screen bg-gray-50 py-6">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-6 relative overflow-hidden rounded-3xl bg-gradient-to-br from-gray-900 via-fuchsia-950 to-black p-6 sm:p-8 text-white">
          <div className="absolute -top-10 -right-10 w-48 h-48 bg-brand/25 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-52 h-52 bg-brand-secondary/20 rounded-full blur-3xl pointer-events-none" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-pink-300">💼 Marketplace</span>
            <h1 className="font-display font-black text-3xl sm:text-4xl mt-1.5 leading-tight">Servicios de artistas latinos</h1>
            <p className="text-white/70 mt-1.5 text-sm sm:text-base max-w-xl">Contrata DJs, clases, shows y producción — pago protegido con escrow</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { icon: '🔍', title: 'Busca', desc: 'Encuentra el servicio perfecto' },
            { icon: '💬', title: 'Contacta', desc: 'Chat interno seguro' },
            { icon: '✅', title: 'Paga seguro', desc: 'Escrow garantizado' },
          ].map(step => (
            <div key={step.icon} className="bg-white rounded-xl p-3 text-center border border-gray-100 shadow-card">
              <span className="text-2xl">{step.icon}</span>
              <p className="text-gray-900 font-semibold text-xs mt-1">{step.title}</p>
              <p className="text-ink-tertiary text-[10px] mt-0.5">{step.desc}</p>
            </div>
          ))}
        </div>

        <SearchBar placeholder="Filtrar servicios..." value={search} onChange={setSearch} />

        <div className="flex items-center gap-3 mt-4 mb-2">
          <FilterPanel activeCount={activeCount} resultCount={filtered.length} onClear={clearAll}>
            <FilterFacet label="Categoría" icon={<span>🎬</span>} options={CATEGORIES} selected={selectedCat} onChange={setSelectedCat} collapsible limit={8} />
            <PriceRange min={0} max={priceMax} value={priceRange[1] === 0 ? [0, priceMax] : priceRange} onChange={setPriceRange} currency="€" step={10} />
            <div>
              <span className="text-ink-tertiary text-xs font-semibold uppercase tracking-wide">Ordenar por</span>
              <div className="flex gap-2 flex-wrap mt-2">
                {[
                  { id: 'rating',     label: '⭐ Mejor valorados' },
                  { id: 'price_asc',  label: '💰 Precio ↑' },
                  { id: 'price_desc', label: '💰 Precio ↓' },
                  { id: 'orders',     label: '🔥 Más vendidos' },
                ].map(s => (
                  <button key={s.id} onClick={() => setSortBy(s.id as typeof sortBy)}
                    className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      sortBy === s.id ? 'bg-brand-orange text-white border-brand-orange' : 'bg-white text-gray-500 border-gray-200 hover:border-brand-orange hover:text-brand-orange'
                    }`}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </FilterPanel>
          <div className="flex-1 min-w-0 overflow-x-auto">
            {!loading && (
              <ActiveFilterBar chips={activeChips} count={filtered.length} total={services.length} noun="servicios" onClearAll={clearAll} />
            )}
          </div>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="py-16 text-center text-ink-tertiary"><Loader2 className="w-8 h-8 mx-auto mb-2 animate-spin" /><p>Cargando servicios…</p></div>
          ) : services.length === 0 ? (
            <div className="card-white p-10 text-center text-ink-tertiary">
              <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="font-semibold text-gray-600 mb-1">Aún no hay servicios publicados</p>
              <p className="text-sm">Los artistas pueden ofrecer sus servicios desde su perfil. ¡Pronto habrá ofertas aquí!</p>
            </div>
          ) : (
            <>
              <p className="text-ink-tertiary text-sm mb-4">{filtered.length} servicios disponibles</p>
              {filtered.length === 0 ? (
                <EmptyState icon="💼" title="No hay servicios" description="Prueba con otros filtros"
                  action={<button onClick={() => { setSearch(''); setSelectedCat(['Todos']); }} className="btn-outline text-sm">Limpiar filtros</button>} />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 animate-fade-up">
                  {filtered.map(service => (
                    <ServiceCard key={service.id} service={service}
                      onClick={() => navigate(`/marketplace/${service.id}`)}
                      onQuickBuy={(e) => handleQuickBuy(service, e)} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <PaymentGateway open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
    </div>
  );
};

const ServiceCard: React.FC<{ service: SvcRow; onClick: () => void; onQuickBuy: (e: React.MouseEvent) => void }> = ({ service, onClick, onQuickBuy }) => (
  <div onClick={onClick} className="group bg-surface-elevated rounded-3xl overflow-hidden cursor-pointer shadow-elevation-1 hover:shadow-elevation-3 hover:-translate-y-1 transition-all duration-300 border border-hairline/10">
    <div className="relative h-44 overflow-hidden bg-surface-elevated-2">
      <img src={service.cover} alt={service.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
      <span className="absolute top-3 left-3 bg-white/90 text-gray-700 text-[10px] px-2.5 py-1 rounded-full font-bold">{service.category}</span>
    </div>

    <div className="p-4">
      <div className="flex items-center gap-2 mb-2.5">
        <Avatar src={service.artistAvatar} name={service.artistName} size="xs" />
        <span className="text-ink-secondary text-xs font-semibold">{service.artistName}</span>
      </div>

      <h3 className="text-ink-primary font-black text-sm line-clamp-2 mb-2">{service.title}</h3>

      <div className="flex items-center gap-3 mb-3">
        <span className="inline-flex items-center gap-1 text-amber-500 font-bold text-sm">
          <Star className="w-4 h-4 fill-amber-400" />{service.rating}
          <span className="text-ink-tertiary font-normal text-xs">({service.reviews})</span>
        </span>
        <span className="text-ink-tertiary text-xs flex items-center gap-1">
          <ShoppingBag className="w-3 h-3" />{service.orders}
        </span>
      </div>

      <div className="flex flex-wrap gap-1 mb-3">
        {service.tags.slice(0, 3).map(tag => (
          <span key={tag} className="text-[10px] bg-pink-50 text-brand-orange px-2 py-0.5 rounded-full">{tag}</span>
        ))}
      </div>

      <div className="border-t border-hairline/10 pt-3 flex items-center justify-between">
        <div className="flex items-center gap-1 text-ink-tertiary text-xs">
          <Clock className="w-3 h-3" />
          <span>{service.deliveryDays === 1 ? 'Entrega hoy' : `${service.deliveryDays} días`}</span>
        </div>
        <div className="text-right">
          <p className="text-ink-tertiary text-[10px]">Desde</p>
          <p className="text-brand-orange font-bold text-lg">€{service.price}</p>
        </div>
      </div>

      <div className="flex gap-2 mt-3">
        <button onClick={e => { e.stopPropagation(); onClick(); }} className="flex-1 btn-outline text-xs py-2">
          Ver Servicio
        </button>
        <button onClick={onQuickBuy} className="flex-1 btn-orange text-xs py-2">
          🛒 Contratar
        </button>
      </div>
    </div>
  </div>
);

export default MarketplacePage;

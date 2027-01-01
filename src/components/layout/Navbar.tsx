import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Menu, LogOut, LayoutDashboard, Edit3, ShoppingCart, MapPin, MessageCircle, ChevronDown, Shield } from 'lucide-react';
import NotificationsBell from '../NotificationsBell';
import ProfileEditModal from '../ProfileEditModal';
import { useAuthStore, useUIStore, useCartStore, useSiteConfigStore } from '../../store/appStore';
import { supabaseLogout } from '../../hooks/useSupabaseAuth';
import { Avatar } from '../ui';
import LanguageSelector from '../LanguageSelector';
import { TOP_DANCE_CITIES } from '../../data/topDanceCities';
import { isAdmin as isAdminUser } from '../../lib/permissions';
import { supabase } from '../../lib/supabase';

const SELECTED_CITY_KEY = 'bn_selected_city';

interface NavbarProps { onMenuToggle: () => void; }

const ROLE_LABELS: Record<string, string> = {
  admin:     'Superadministrador',
  superadmin:'Superadministrador',
  dj:        'DJ',
  artist:    'Artista',
  musician:  'Músico/a',
  band:      'Banda',
  animador:  'Animador/a',
  dancer:    'Bailarín/a',
  instructor:'Profesor/a',
  venue:     'Local',
  business:  'Vendedor',
  promoter:  'Promotor',
  partner:   'Partner',
  user:      'Usuario',
};

const Navbar: React.FC<NavbarProps> = ({ onMenuToggle }) => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { siteLogo } = useSiteConfigStore();
  const { addToast } = useUIStore();
  const cart = useCartStore();
  const [showEdit, setShowEdit] = useState(false);
  const [selectedCity, setSelectedCity] = useState(() => localStorage.getItem(SELECTED_CITY_KEY) || 'Madrid');
  const [cityOpen, setCityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const [citySearch, setCitySearch] = useState('');

  // Mensajes sin leer. Hasta ahora no había forma de saber que te habían
  // escrito sin entrar al chat a mirar.
  const [sinLeer, setSinLeer] = useState(0);
  useEffect(() => {
    if (!isAuthenticated || !user) { setSinLeer(0); return; }
    let vivo = true;
    const contar = () => {
      supabase.from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('receiver_id', user.id).eq('is_read', false)
        .then(({ count }) => { if (vivo) setSinLeer(count ?? 0); }, () => {});
    };
    contar();
    // Se recuenta cuando llega algo nuevo y cuando se marca como leído, para
    // que el número baje al abrir la conversación.
    const canal = supabase
      .channel(`sin-leer-${user.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${user.id}` },
        () => contar())
      .subscribe();
    return () => { vivo = false; supabase.removeChannel(canal); };
  }, [isAuthenticated, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const cityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cityOpen) return;
    const onClick = (e: MouseEvent) => { if (cityRef.current && !cityRef.current.contains(e.target as Node)) setCityOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [cityOpen]);

  useEffect(() => {
    if (!profileOpen) return;
    const onClick = (e: MouseEvent) => { if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onEsc);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onEsc); };
  }, [profileOpen]);

  const cityMatches = TOP_DANCE_CITIES.filter(c => c.toLowerCase().includes(citySearch.trim().toLowerCase())).slice(0, 8);

  const pickCity = (city: string) => {
    setSelectedCity(city);
    localStorage.setItem(SELECTED_CITY_KEY, city);
    setCityOpen(false);
    setCitySearch('');
    navigate(`/venues?city=${encodeURIComponent(city)}`);
  };

  const handleLogout = async () => {
    await supabaseLogout();   // cierra sesión en Supabase (no solo estado local)
    addToast({ message: 'Sesión cerrada', type: 'success' });
    navigate('/');
  };

  const isAdmin = isAdminUser(user);
  const roleLabel = user ? (ROLE_LABELS[user.role] || user.role) : '';

  return (
    <header className="fixed top-0 left-0 right-0 h-14 bg-surface/90 border-b border-hairline/10 z-50 flex items-center px-3 sm:px-4 gap-2 sm:gap-3 backdrop-blur-xl shadow-elevation-1">
      {/* Hamburger (mobile) */}
      {/* 44x44 y con nombre: el boton solo lleva un icono, asi que sin
          `aria-label` un lector de pantalla anuncia "boton" y nada mas. Medido
          antes en 36x36, por debajo del minimo tactil. */}
      <button onClick={onMenuToggle} aria-label="Abrir menú" className="lg:hidden w-11 h-11 -ml-1 inline-flex items-center justify-center rounded-xl hover:bg-surface-elevated-2 text-ink-secondary flex-shrink-0">
        <Menu className="w-5 h-5" />
      </button>

      {/* Logo */}
      <Link to="/" aria-label="BailaNow, ir a la portada" className="flex items-center min-h-11 gap-1 font-display font-black text-lg flex-shrink-0">
        {siteLogo ? (
          <img src={siteLogo} alt="BailaNow" className="h-8 max-w-[150px] object-contain" />
        ) : (
          <>
            {/* El emblema va de MARCA, no de logotipo: medido a tamaño real de
                cabecera (32 px), el «Now» de dentro es un borrón y «Baila»
                apenas se lee — es un asset cuadrado, no un lockup horizontal.
                Por eso el nombre va al lado como texto, que es legible a
                cualquier tamaño y en cualquier idioma. El emblema entero sí
                luce donde tiene sitio: icono, pantalla de inicio y og:image.
                Si algún día hay una versión horizontal del logotipo, se sube
                en SuperAdmin → Diseño Web y sustituye a esto sin tocar código. */}
            <img
              src="/logo-emblema-128.png"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              className="h-8 w-8 flex-shrink-0 object-contain"
            />
            <span className="text-ink-primary">Baila</span>
            <span className="text-accent">Now</span>
          </>
        )}
      </Link>

      {/* City selector (Airbnb style) */}
      <div ref={cityRef} className="relative hidden sm:block flex-shrink-0">
        <button
          onClick={() => setCityOpen(v => !v)}
          className="flex items-center gap-1.5 pl-3 pr-2.5 py-2 rounded-full border border-hairline/15 hover:shadow-md hover:border-hairline/25 text-ink-secondary transition-all"
          title="Cambiar ciudad"
        >
          <MapPin className="w-4 h-4 text-accent" />
          <span className="text-sm font-semibold">{selectedCity}</span>
          <ChevronDown className="w-3.5 h-3.5 text-ink-tertiary" />
        </button>
        {cityOpen && (
          <div className="absolute left-0 top-full mt-2 w-64 bg-surface-elevated border border-hairline/10 rounded-2xl shadow-elevation-3 overflow-hidden z-50">
            <div className="p-2 border-b border-hairline/10">
              <input
                autoFocus
                value={citySearch}
                onChange={e => setCitySearch(e.target.value)}
                placeholder="Buscar ciudad..."
                className="w-full px-3 py-2 rounded-xl bg-surface-elevated-2 text-sm text-ink-primary placeholder-ink-tertiary focus:outline-none focus:ring-2 focus:ring-brand/40"
              />
            </div>
            <div className="max-h-64 overflow-y-auto py-1">
              {cityMatches.length === 0 ? (
                <p className="px-3.5 py-3 text-sm text-ink-tertiary">Sin resultados</p>
              ) : cityMatches.map(c => (
                <button
                  key={c}
                  onClick={() => pickCity(c)}
                  className={`w-full flex items-center gap-2 px-3.5 py-2.5 text-sm text-left hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-colors ${c === selectedCity ? 'text-pink-600 font-semibold' : 'text-ink-secondary'}`}
                >
                  <MapPin className="w-3.5 h-3.5 flex-shrink-0 text-pink-400" /> {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Superbuscador (GlobalSearch) — abre el modal que busca en locales, eventos, artistas, ciudades... */}
      <button
        onClick={() => window.dispatchEvent(new Event('bn:open-search'))}
        className="flex-shrink-0 sm:flex-1 min-w-0 max-w-2xl min-h-[44px] min-w-[44px] sm:min-w-0 flex items-center justify-center sm:justify-start gap-0 sm:gap-2.5 p-1 sm:pl-2 sm:pr-3 sm:py-2 rounded-full bg-transparent sm:bg-surface-elevated-2 border border-transparent sm:border-hairline/10 hover:border-accent/40 hover:shadow-elevation-2 text-ink-tertiary transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        title="Buscar (Ctrl+K)"
      >
        <span className="w-8 h-8 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
          <Search className="w-4 h-4 text-white" />
        </span>
        <span className="hidden sm:block flex-1 min-w-0 text-left leading-tight">
          <span className="block text-sm text-ink-primary font-semibold truncate">Buscar eventos, clases, locales, artistas…</span>
          
        </span>
        <span className="ml-auto text-[10px] hidden md:inline bg-surface-elevated-2 px-1.5 py-0.5 rounded font-mono text-ink-tertiary flex-shrink-0 border border-hairline/10">Ctrl K</span>
      </button>

      <div className="hidden lg:block flex-shrink-0">
        <LanguageSelector />
      </div>

      {isAuthenticated && user ? (
        <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
          {/* Messages */}
          <button
            onClick={() => navigate('/chat')}
            className="relative p-2 rounded-full hover:bg-surface-elevated-2 text-ink-secondary hover:text-accent transition-colors"
            title={sinLeer > 0 ? `${sinLeer} mensaje${sinLeer === 1 ? '' : 's'} sin leer` : 'Mensajes'}
          >
            <MessageCircle className="w-5 h-5" />
            {sinLeer > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 bg-brand rounded-full text-[9px] flex items-center justify-center font-black text-white shadow-lg shadow-brand/40">
                {sinLeer > 9 ? '9+' : sinLeer}
              </span>
            )}
          </button>

          {/* Cart */}
          <button
            onClick={() => navigate('/promocionate')}
            className="relative p-2 rounded-full hover:bg-surface-elevated-2 text-ink-secondary hover:text-fuchsia-500 transition-colors"
            title="Mi carrito"
          >
            <ShoppingCart className="w-5 h-5" />
            {cart.items.length > 0 && (
              <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-brand rounded-full text-[9px] flex items-center justify-center font-black text-white shadow-lg shadow-brand/40 animate-pulse">
                {cart.items.length > 9 ? '9+' : cart.items.length}
              </span>
            )}
          </button>

          {/* Notifications */}
          <NotificationsBell />

          {/* Profile */}
          <div ref={profileRef} className="relative">
            <button onClick={() => setProfileOpen(v => !v)} aria-haspopup="menu" aria-expanded={profileOpen}
              className="flex items-center gap-1.5 hover:bg-surface-elevated-2 rounded-full p-1 sm:pl-2 transition-all">
              <Avatar src={user.avatar} name={user.name} size="sm" />
              <ChevronDown className="w-3.5 h-3.5 text-ink-tertiary hidden sm:block" />
            </button>

            {/* Dropdown */}
            <div className={`absolute right-0 top-full mt-2 w-56 bg-surface-elevated border border-hairline/10 rounded-2xl shadow-elevation-3 overflow-hidden transition-all duration-150 z-50 ${profileOpen ? 'opacity-100 visible' : 'opacity-0 invisible pointer-events-none'}`}>
              <div className="p-3 border-b border-hairline/10 bg-accent/5">
                <p className="text-ink-primary font-bold text-sm">{user.name}</p>
                <p className="text-accent text-xs capitalize">{roleLabel}</p>
              </div>
              <div className="p-2">
                <Link to="/dashboard" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-elevated-2 text-ink-secondary text-sm transition-colors">
                  <LayoutDashboard className="w-4 h-4" /> Mi Dashboard
                </Link>
                <button onClick={() => { setProfileOpen(false); setShowEdit(true); }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-elevated-2 text-ink-secondary text-sm transition-colors text-left">
                  <Edit3 className="w-4 h-4" /> Editar mi perfil
                </button>
                <Link to="/wallet" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-surface-elevated-2 text-ink-secondary text-sm transition-colors">
                  💳 Wallet — €{user.wallet.toFixed(0)}
                </Link>
                {isAdmin && (
                  <Link to="/admin" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-accent/10 text-accent text-sm font-semibold transition-colors mt-1">
                    <Shield className="w-4 h-4" /> Panel Admin
                  </Link>
                )}
                <button onClick={() => { setProfileOpen(false); handleLogout(); }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-red-50 text-red-500 text-sm transition-colors mt-1">
                  <LogOut className="w-4 h-4" /> Salir
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 flex-shrink-0">
          <Link to="/auth" className="text-ink-secondary text-sm font-semibold hover:text-accent transition-colors inline-flex items-center min-h-11 px-3 hidden sm:inline-flex">
            Entrar
          </Link>
          {/* `from-brand` era el rosa de Tailwind (#EC4899), NO el de la
              marca: con el texto blanco encima daba 3,53:1 contra el minimo AA
              de 4,5:1 — medido en el navegador, y es el boton mas importante de
              la web. Con los tokens del tema son 4,89:1. */}
          <Link to="/auth?tab=register" className="bg-gradient-to-r from-brand to-brand-secondary text-white text-sm font-bold inline-flex items-center min-h-11 px-4 rounded-full hover:shadow-lg hover:shadow-brand/30 transition-all">
            Únete
          </Link>
        </div>
      )}
      <ProfileEditModal open={showEdit} onClose={() => setShowEdit(false)} />
    </header>
  );
};

export default Navbar;

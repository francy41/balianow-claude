import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { useUrlMosaicos, ATRIBUCION_MAPA, useTonoMapa } from '../lib/mapTiles';
import { pinMapa } from '../lib/mapPins';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useNavigate } from 'react-router-dom';
import { Navigation, Star, Music, X, Search } from 'lucide-react';
import { supabase, PUBLIC_PROFILE_COLUMNS } from '../lib/supabase';
import MapErrorBoundary from '../components/MapErrorBoundary';
import AppImage from '../components/ui/AppImage';
import FilaChips from '../components/ui/FilaChips';
import { avatarIniciales } from '../lib/avatarIniciales';
import { distanceKm, formatearDistancia } from '../lib/geo';

// Aqui se reconfiguraba L.Icon.Default con tres URLs de unpkg.com. Era codigo
// muerto: los CINCO <Marker> de la app (este fichero, HomeDiscoverMap,
// RutasPage y AdminLocationModal) pasan su propio `icon`, asi que el icono por
// defecto de Leaflet no se pinta nunca. Lo unico que hacia era dejar una
// dependencia de terceros en caliente, el mismo problema que el modelo VRM de
// pixiv, el respaldo de AppImage y los avatares de ui-avatars.
// Si algun dia se añade un <Marker> SIN `icon`, saldra sin icono: darselo a ese
// marcador, no volver a enlazar unpkg (las imagenes vienen en el paquete
// `leaflet`, en node_modules/leaflet/dist/images/).

// ── Pin icons ───────────────────────────────────────────────────────────
// La forma, la sombra y el recorte de la foto viven en src/lib/mapPins.ts,
// donde esta escrito por que ya no se usan rotaciones CSS.
const makePin = (color: string, emoji: string, isSelected: boolean, img?: string) =>
  pinMapa({ color, emoji, foto: img, seleccionado: isSelected });

// ── Types ───────────────────────────────────────────────────────────────
type MapItem = {
  id: string;
  type: 'venue' | 'event' | 'artist' | 'dancer' | 'dj';
  name: string;
  city: string;
  country?: string;
  lat: number;
  lng: number;
  genre?: string;
  rating?: number;
  open?: boolean;
  img?: string;
  date?: string;
  color: string;
  emoji: string;
};

// Default coordinates for cities (used when DB row has no lat/lng)
const CITY_COORDS: Record<string, [number, number]> = {
  Madrid: [40.4168, -3.7038],     Barcelona: [41.3851, 2.1734],
  Valencia: [39.4699, -0.3763],   Sevilla: [37.3891, -5.9845],
  Paris: [48.8566, 2.3522],       Londres: [51.5074, -0.1278],
  London: [51.5074, -0.1278],     Berlin: [52.5200, 13.4050],
  Berlín: [52.5200, 13.4050],     Miami: [25.7617, -80.1918],
  Cali: [3.4516, -76.5320],       Bogotá: [4.7110, -74.0721],
  Bogota: [4.7110, -74.0721],     'La Habana': [23.1136, -82.3666],
  Habana: [23.1136, -82.3666],    NewYork: [40.7128, -74.0060],
  'New York': [40.7128, -74.0060], Mexico: [19.4326, -99.1332],
  Buenos: [-34.6037, -58.3816],   'Buenos Aires': [-34.6037, -58.3816],
  Lima: [-12.0464, -77.0428],     Santiago: [-33.4489, -70.6693],
  Caracas: [10.4806, -66.9036],   'Santo Domingo': [18.4861, -69.9312],
  'San Juan': [18.4655, -66.1057], Roma: [41.9028, 12.4964],
  Rome: [41.9028, 12.4964],       Milán: [45.4642, 9.1900],
};

const cityCoord = (city: string): [number, number] => {
  const key = Object.keys(CITY_COORDS).find(k => city.toLowerCase().includes(k.toLowerCase()));
  return key ? CITY_COORDS[key] : [40.4168, -3.7038]; // Madrid default
};

// Add small random offset to avoid stacked pins
const jitter = (coord: [number, number], seed: string): [number, number] => {
  const h = seed.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return [coord[0] + ((h % 100) - 50) / 5000, coord[1] + (((h * 7) % 100) - 50) / 5000];
};

// ── Map helpers ─────────────────────────────────────────────────────────
function FlyToPos({ pos }: { pos: [number, number] | null }) {
  const map = useMap();
  useEffect(() => { if (pos) map.flyTo(pos, 14, { duration: 1.2 }); }, [pos, map]);
  return null;
}

// ── MAIN COMPONENT ──────────────────────────────────────────────────────
type FilterType = 'all' | 'venues' | 'events' | 'artists' | 'dancers' | 'djs' | 'open';

const MapPage: React.FC = () => {
  const navigate = useNavigate();
  const tonoMapa = useTonoMapa();
  const urlMapa = useUrlMosaicos(tonoMapa);
  const [filter, setFilter]     = useState<FilterType>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch]     = useState('');
  const [userPos, setUserPos]   = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [flyTo, setFlyTo]       = useState<[number, number] | null>(null);
  const [items, setItems]       = useState<MapItem[]>([]);
  const [loading, setLoading]   = useState(true);

  // Load real data from Supabase + fallback to mockData
  useEffect(() => {
    const load = async () => {
      const combined: MapItem[] = [];

      // 1. Try venues from Supabase — guarda los dueños para no duplicar su
      // perfil más abajo (un local reclamado tiene fila en venues Y en profiles).
      const venueOwnerIds = new Set<string>();
      try {
        const { data: venues } = await supabase.from('venues').select('*').is('deleted_at', null);
        if (venues && venues.length) {
          venues.forEach((v: any) => {
            if (v.owner_id) venueOwnerIds.add(String(v.owner_id));
            if (v.user_id) venueOwnerIds.add(String(v.user_id));
            const baseCoord = v.lat && v.lng
              ? [Number(v.lat), Number(v.lng)] as [number, number]
              : cityCoord(v.city || v.location || 'Madrid');
            combined.push({
              id: v.id, type: 'venue', name: v.name,
              city: v.city || v.location || '', country: v.country || '',
              lat: baseCoord[0], lng: baseCoord[1],
              genre: v.genre || v.style || 'Latin',
              rating: v.rating || undefined,
              open: v.status === 'active' || v.is_open !== false,
              img: v.cover_image || v.image || `https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=400&h=200&fit=crop`,
              color: '#EC4899', emoji: '💃',
            });
          });
        }
      } catch {}

      // 2. Try events from Supabase
      try {
        const { data: events } = await supabase.from('events').select('*').is('deleted_at', null);
        if (events && events.length) {
          events.forEach((e: any) => {
            const baseCoord = e.lat && e.lng
              ? [Number(e.lat), Number(e.lng)] as [number, number]
              : jitter(cityCoord(e.city || e.location || 'Madrid'), e.id);
            combined.push({
              id: e.id, type: 'event', name: e.title || e.name,
              city: e.city || e.location || '', country: e.country || '',
              lat: baseCoord[0], lng: baseCoord[1],
              date: e.date || e.start_date,
              img: e.cover_image || e.image || 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=400&h=200&fit=crop',
              color: '#F59E0B', emoji: '🎉',
            });
          });
        }
      } catch {}

      // 3. Try artists/dancers/DJs from Supabase (tabla artists)
      try {
        const { data: artists } = await supabase.from('artists').select('*');
        if (artists && artists.length) {
          artists.forEach((a: any) => {
            const baseCoord = a.lat && a.lng
              ? [Number(a.lat), Number(a.lng)] as [number, number]
              : jitter(cityCoord(a.city || 'Madrid'), a.id);
            const mapType: MapItem['type'] = a.type === 'dancer' ? 'dancer' : a.type === 'dj' ? 'dj' : 'artist';
            const color = mapType === 'dancer' ? '#10B981' : mapType === 'dj' ? '#06B6D4' : '#8B5CF6';
            const emoji = mapType === 'dancer' ? '💃' : mapType === 'dj' ? '🎧' : '🎤';
            combined.push({
              id: a.id, type: mapType, name: a.name,
              city: a.city || '', country: a.country || '',
              lat: baseCoord[0], lng: baseCoord[1],
              genre: Array.isArray(a.genre) ? a.genre.join(', ') : a.genre,
              rating: Number(a.rating) || undefined,
              img: a.avatar || a.cover || avatarIniciales(a.name),
              color, emoji,
            });
          });
        }
      } catch {}

      // 4. Perfiles reales creados por usuarios (tabla profiles) — con su avatar
      try {
        const { data: profiles } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLUMNS);
        if (profiles && profiles.length) {
          profiles.forEach((p: any) => {
            if (venueOwnerIds.has(String(p.id))) return; // ya está representado por su fila en venues
            const role = String(p.role || '').toLowerCase();
            const mapType: MapItem['type'] | null =
              role === 'dj'                    ? 'dj'     :
              role === 'dancer'                ? 'dancer' :
              (role === 'venue' || role === 'business') ? 'venue' :
              ['artist', 'instructor', 'singer', 'musician', 'promoter', 'band', 'vendor', 'user'].includes(role) ? 'artist' :
              null;
            if (!mapType) return;
            const baseCoord = p.lat && p.lng
              ? [Number(p.lat), Number(p.lng)] as [number, number]
              : jitter(cityCoord(p.city || p.location || 'Madrid'), p.id);
            const color = mapType === 'dancer' ? '#10B981' : mapType === 'dj' ? '#06B6D4' : mapType === 'venue' ? '#EC4899' : '#8B5CF6';
            const emoji = mapType === 'dancer' ? '💃' : mapType === 'dj' ? '🎧' : mapType === 'venue' ? '🏛️' : '🎤';
            combined.push({
              id: p.id, type: mapType, name: p.full_name || p.name || 'Perfil',
              city: p.city || p.location || '', country: p.country || '',
              lat: baseCoord[0], lng: baseCoord[1],
              genre: Array.isArray(p.styles) ? p.styles.join(', ') : undefined,
              img: p.avatar_url || p.avatar || avatarIniciales(p.full_name || 'BN'),
              color, emoji,
            });
          });
        }
      } catch {}

      setItems(combined);
      setLoading(false);
    };

    load();
  }, []);

  // Filter items
  const filteredItems = useMemo(() => items.filter(it => {
    if (filter === 'venues'  && it.type !== 'venue')  return false;
    if (filter === 'events'  && it.type !== 'event')  return false;
    if (filter === 'artists' && it.type !== 'artist') return false;
    if (filter === 'dancers' && it.type !== 'dancer') return false;
    if (filter === 'djs'     && it.type !== 'dj')     return false;
    if (filter === 'open'    && !(it.type === 'venue' && it.open)) return false;
    if (search) {
      const q = search.toLowerCase();
      return it.name.toLowerCase().includes(q) || it.city.toLowerCase().includes(q);
    }
    return true;
  }), [items, filter, search]);

  const selectedItem = items.find(it => it.id === selected);

  // Si la persona ya dio permiso antes (viene de /cerca, o pulsó el botón en
  // otra visita), se coge la posición sin preguntar nada para poder enseñar
  // las distancias nada más entrar. Si el permiso está en "preguntar" NO se
  // pide: un diálogo del sistema al abrir el mapa, sin que nadie lo haya
  // pedido, es justo lo que hace que la gente diga que no para siempre.
  useEffect(() => {
    if (!navigator.geolocation || !navigator.permissions?.query) return;
    let vivo = true;
    navigator.permissions.query({ name: 'geolocation' as PermissionName })
      .then(estado => {
        if (!vivo || estado.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          pos => { if (vivo) setUserPos([pos.coords.latitude, pos.coords.longitude]); },
          () => {},
          { timeout: 8000, enableHighAccuracy: false, maximumAge: 300000 }
        );
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserPos(coords); setFlyTo(coords); setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000 }
    );
  };

  const counts = useMemo(() => ({
    venues:  items.filter(i => i.type === 'venue').length,
    events:  items.filter(i => i.type === 'event').length,
    artists: items.filter(i => i.type === 'artist').length,
    dancers: items.filter(i => i.type === 'dancer').length,
    djs:     items.filter(i => i.type === 'dj').length,
  }), [items]);

  return (
    <div className="h-[calc(100vh-56px)] flex flex-col bg-gray-950 relative">
      {/* El mapa ocupa la pantalla entera, asi que un titulo visible se pondria
          encima. Va oculto a la vista pero NO a los lectores de pantalla ni a
          Google: era la unica pagina de la web sin ningun <h1>, y sin el un
          lector de pantalla no sabe decir de que pagina se trata. */}
      <h1 className="sr-only">Mapa de locales y eventos de baile latino</h1>

      {/* ── HEADER (search + filters) ── */}
      <div className="absolute top-0 left-0 right-0 z-[1000] px-3 pt-3 pb-2 space-y-2 pointer-events-none">
        <div className="pointer-events-auto">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-tertiary" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar venues, eventos, artistas, ciudades…"
              className="w-full bg-white dark:bg-gray-900 rounded-2xl pl-9 pr-4 min-h-11 text-sm text-gray-800 dark:text-white placeholder-gray-400 shadow-xl border border-gray-100 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-tertiary">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <FilaChips className="pb-1 pointer-events-auto" etiqueta="Filtrar el mapa" tono="flotante">
          {([
            { key: 'all',     label: `🌍 Todo (${items.length})` },
            { key: 'venues',  label: `💃 Locales (${counts.venues})` },
            { key: 'events',  label: `🎉 Eventos (${counts.events})` },
            { key: 'artists', label: `🎤 Artistas (${counts.artists})` },
            { key: 'dancers', label: `💃 Bailarines (${counts.dancers})` },
            { key: 'djs',     label: `🎧 DJs (${counts.djs})` },
            { key: 'open',    label: '🟢 Abierto ahora' },
          ] as { key: FilterType; label: string }[]).map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={`flex-shrink-0 inline-flex items-center min-h-11 px-4 rounded-full text-xs font-bold shadow-lg transition-all ${
                filter === f.key
                  ? 'bg-brand-orange text-white'
                  : 'bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
              }`}>
              {f.label}
            </button>
          ))}
        </FilaChips>
      </div>

      {/* ── LOADING ── */}
      {loading && (
        <div className="absolute inset-0 z-[999] flex items-center justify-center bg-gray-950/80 backdrop-blur-sm">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-white font-bold text-sm">Cargando mapa…</p>
          </div>
        </div>
      )}

      {/* ── MAP ── */}
      <div className="flex-1 mapa-pantalla-completa">
        <MapErrorBoundary>
        <MapContainer
          center={[40.4168, -3.7038]}
          zoom={4}
          style={{ width: '100%', height: '100%', background: tonoMapa === 'oscuro' ? '#11131a' : '#e5e3df' }}
          zoomControl={false}
          worldCopyJump
        >
          <TileLayer key={urlMapa} url={urlMapa} attribution={ATRIBUCION_MAPA} />

          <FlyToPos pos={flyTo} />

          {/* El aro que late vive en `.bn-puck` (src/index.css), no aqui:
              un `@keyframes` no cabe en un atributo `style` en linea, que es
              la razon por la que antes era un aro fijo. Azul y no rosa a
              proposito: en rosa se confundiria con los pines de locales. */}
          {userPos && (
            <Marker position={userPos} icon={L.divIcon({
              className: '',
              html: `<div class="bn-puck"></div>`,
              iconSize: [18, 18], iconAnchor: [9, 9],
            })}>
              <Popup>📍 Estás aquí</Popup>
            </Marker>
          )}

          {/* Cada pin abre SOLO la tarjeta de abajo, no un popup de Leaflet.
              Aqui habia ademas un <Popup> con la foto, el nombre, la ciudad,
              la distancia y un boton "Ver detalles"; se quito y NO se pierde
              nada, porque el mismo toque abre la TARJETA de abajo, que lleva
              todo eso y ademas la nota, el distintivo de tipo y una foto de
              respaldo cuando el sitio no tiene ninguna.

              Se quito porque era lo que se veia roto. Leaflet ancla el popup
              ENCIMA del pin, asi que un pin de la mitad superior del mapa lo
              empujaba contra la cabecera y uno cerca de un lado lo sacaba
              fuera de la pantalla. Subirlo de capa no valia: `.leaflet-
              container` va a `z-index: 0` a proposito (si no, los 200-700 que
              reparte Leaflet compiten con el nav y con la ficha), de modo que
              el popup no puede pasar por encima de la cabecera, que es
              z-1000. Y encima abria DOS tarjetas del mismo sitio a la vez,
              una rota arriba y otra bien abajo. */}
          {filteredItems.map(it => (
            <Marker
              key={`${it.type}-${it.id}`}
              position={[it.lat, it.lng]}
              icon={makePin(it.color, it.emoji, selected === it.id, it.img)}
              eventHandlers={{ click: () => { setSelected(it.id); setFlyTo([it.lat, it.lng]); }}}
            />
          ))}
        </MapContainer>
        </MapErrorBoundary>
      </div>

      {/* ── LOCATE BUTTON ── */}
      <button onClick={handleLocate}
        className={`absolute ${selected ? 'bottom-[calc(var(--bn-flot)+11rem)]' : 'bottom-[calc(var(--bn-flot)+3.5rem)]'} right-4 z-[1000] w-12 h-12 bg-white dark:bg-gray-900 rounded-2xl shadow-xl flex items-center justify-center border border-gray-100 dark:border-gray-700 active:scale-95 transition-all`}
        aria-label="Centrar el mapa en mi ubicación"
      >
        {locating
          ? <div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          : <Navigation className="w-5 h-5 text-accent" />
        }
      </button>

      {/* ── COUNTER ── */}
      <div className={`absolute ${selected ? 'bottom-[calc(var(--bn-flot)+11rem)]' : 'bottom-[calc(var(--bn-flot)+3.5rem)]'} left-4 z-[1000] bg-white dark:bg-gray-900 rounded-2xl shadow-xl px-3 py-2 border border-gray-100 dark:border-gray-700`}>
        <p className="text-xs font-bold text-gray-900 dark:text-white">{filteredItems.length} resultados</p>
        <p className="text-[10px] text-ink-tertiary">en el mapa</p>
      </div>

      {/* ── SELECTED CARD ── */}
      {selectedItem && (
        <div className="absolute bottom-[calc(var(--bn-nav-h)+var(--bn-bar-h)+0.75rem)] left-3 right-3 z-[1000] bg-white dark:bg-gray-900 rounded-[28px] shadow-[0_20px_50px_-12px_rgba(0,0,0,.45)] border border-gray-100 dark:border-white/10 overflow-hidden animate-[bn-sheet_.28s_cubic-bezier(.22,1,.36,1)]">
          {/* Asa de la hoja inferior. No arrastra nada —la tarjeta se cierra
              con la X— pero es lo que hace que se lea como un panel que sube
              desde abajo y no como un recuadro pegado encima del mapa. Es el
              detalle de la referencia que mas cambia la sensacion. */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 w-10 h-1 rounded-full bg-white/70" />
          <div className="relative">
            {/* La imagen va SIEMPRE, y no dentro de un `&&`, porque es lo único
                que da altura a este contenedor: el degradado, la X y el nombre
                son `absolute`. Sin ella la tarjeta se quedaba en 40px y el
                nombre del local, en blanco, se salía fuera del `overflow-hidden`
                — o sea que seleccionar un local sin foto daba una tarjeta que no
                decía de quién era. Comprobado en un navegador, no supuesto. */}
            <AppImage src={selectedItem.img} alt={selectedItem.name} fallback="landscape" className="w-full h-36 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/25" />
            <button onClick={() => setSelected(null)}
              className="absolute top-2.5 right-2.5 w-9 h-9 bg-black/45 backdrop-blur-sm rounded-full flex items-center justify-center text-white active:scale-90 transition-transform">
              <X className="w-5 h-5" />
            </button>
            <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
              <div>
                <h3 className="text-white font-black text-base leading-tight">{selectedItem.name}</h3>
                <p className="text-white/80 text-xs">
                  📍 {selectedItem.city}
                  {userPos && (
                    <> · <strong className="text-white">a {formatearDistancia(distanceKm({ lat: userPos[0], lng: userPos[1] }, { lat: selectedItem.lat, lng: selectedItem.lng }))}</strong></>
                  )}
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-white/95 text-gray-800 capitalize">
                {selectedItem.type === 'venue' ? '🏛️ Local' : selectedItem.type === 'event' ? '🎉 Evento' : selectedItem.type === 'dancer' ? '💃 Bailarín' : selectedItem.type === 'dj' ? '🎧 DJ' : '🎤 Artista'}
              </span>
            </div>
          </div>
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              {selectedItem.rating && <span className="flex items-center gap-1"><Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" /><strong className="text-gray-900 dark:text-white">{selectedItem.rating}</strong></span>}
              {selectedItem.genre && <span className="flex items-center gap-1"><Music className="w-3.5 h-3.5 text-accent" />{selectedItem.genre}</span>}
              {selectedItem.date && <span>📅 {selectedItem.date}</span>}
            </div>
            <button onClick={() => {
                if (selectedItem.type === 'venue')  navigate(`/venues/${selectedItem.id}`);
                else if (selectedItem.type === 'event')  navigate(`/eventos/${selectedItem.id}`);
                else if (/^[0-9a-f-]{8,}/i.test(selectedItem.id)) navigate(`/p/${selectedItem.id}`);
                else navigate(`/artistas/${selectedItem.id}`);
              }}
              className="bn-toque bg-brand-orange text-white text-sm font-black px-5 min-h-11 rounded-2xl active:scale-95 shadow-lg shadow-brand/40">
              Ver →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapPage;

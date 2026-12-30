import React from 'react';
import {
  MapPin, Building2, Calendar, Music2, Users, ShoppingBag, Megaphone, Radio,
  MessageCircle, Heart, Trophy, Images, Compass, Briefcase, Gift, BookOpen,
  Ticket, Video, Sparkles, Home, LayoutDashboard, User, Tv, Store, Flame,
} from 'lucide-react';

/**
 * El menú lateral se construye desde `homeCategories` (Admin → Categorías), y
 * ahí el campo `icon` guarda un EMOJI de texto. Eso trae dos problemas que no
 * se ven desde el panel: cada sistema operativo dibuja el emoji a su manera
 * (en Windows no se parece al de un iPhone) y la alineación óptica baila
 * respecto al único icono real que había, el de «Inicio».
 *
 * Aquí se traduce la RUTA a un icono SVG de Lucide. Se mapea por ruta y no por
 * el emoji, porque el emoji lo puede cambiar cualquiera desde el panel y la
 * ruta no. Si una categoría nueva no está en la tabla, se devuelve null y
 * quien llama pinta el emoji de la base de datos: así una categoría recién
 * creada nunca se queda sin nada, solo sin icono vectorial.
 *
 * NO toca la base de datos: el emoji sigue guardado y el panel sigue
 * funcionando igual. Para volver atrás basta con dejar de llamar a esto.
 */

const TAMANO = 'w-[18px] h-[18px] flex-shrink-0';

// Clave = ruta sin query. El orden importa: se busca coincidencia exacta y
// luego por prefijo, así que las rutas más específicas van con su query aparte.
const POR_RUTA_EXACTA: Record<string, React.ComponentType<{ className?: string }>> = {
  '/': Home,
  '/cerca': MapPin,
  '/venues': Building2,
  '/eventos': Calendar,
  '/artistas': Music2,
  '/marketplace': ShoppingBag,
  '/promocionate': Megaphone,
  '/live': Radio,
  '/comunidad': Megaphone,
  '/chat': MessageCircle,
  '/parejas': Heart,
  '/retos': Trophy,
  '/muro': Images,
  '/rutas': Compass,
  '/clases': BookOpen,
  '/tv': Tv,
  '/radio': Radio,
  '/blog': BookOpen,
  '/dashboard': LayoutDashboard,
  '/perfil': User,
  '/baila-ia': Sparkles,
  '/coreografias': Video,
  '/precios': Store,
  '/membresias': Store,
  '/explorar': Compass,
};

// Algunas entradas comparten ruta y solo cambian en la query (/artistas?tipo=
// dancer son los bailarines, /venues?open=true son los abiertos ahora). Sin
// esto saldrían las dos con el mismo icono y no se distinguirían.
const POR_RUTA_CON_QUERY: Array<[RegExp, React.ComponentType<{ className?: string }>]> = [
  [/^\/artistas\?.*tipo=dancer/, Users],
  [/^\/venues\?.*open=true/, Flame],
  [/^\/venues\?.*type=/, Building2],
  [/^\/eventos\?.*cat=festivales/, Ticket],
  [/^\/eventos\?.*cat=conciertos/, Music2],
  [/^\/eventos\?.*cat=club/, Video],
  [/^\/eventos\?.*cat=social/, Users],
  [/^\/eventos\?.*cat=competiciones/, Trophy],
  [/^\/marketplace\?.*cat=(talleres|clases)/, BookOpen],
  [/^\/marketplace\?.*cat=ofertas/, Gift],
  [/^\/marketplace\?.*cat=proyectos/, Briefcase],
];

/**
 * Devuelve el icono SVG que corresponde a una ruta del menú, o null si esa
 * ruta no está mapeada (entonces se usa el emoji que venga de la base de
 * datos).
 */
export function iconoDeRuta(ruta: string | undefined | null): React.ReactNode {
  if (!ruta) return null;

  for (const [patron, Icono] of POR_RUTA_CON_QUERY) {
    if (patron.test(ruta)) return <Icono className={TAMANO} />;
  }

  const Icono = POR_RUTA_EXACTA[ruta.split('?')[0]];
  return Icono ? <Icono className={TAMANO} /> : null;
}

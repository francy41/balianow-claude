import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Mosaico del hero: fotos REALES del catálogo —locales, eventos, bailarines,
// artistas, profes y clases— cada una con su etiqueta y su enlace.
//
// Sustituye al vídeo de marca que había antes. El vídeo era vertical servido en
// un marco apaisado, así que salía recortado (el logotipo se leía "BailaNo"),
// pesaba megas en la primera pantalla y no se podía tocar: enseñaba la marca,
// no el producto. Airbnb y Booking ponen en el hero fotos del inventario real
// por eso mismo — lo que convence es ver aquello a lo que vas a ir.
//
// Mezcla los tipos a propósito: el titular promete "todo el baile latino en un
// solo lugar", y un mosaico de solo locales lo desmiente. Alternando tipos, el
// hero DEMUESTRA el catálogo en vez de describirlo.
//
// No hay datos inventados: si la BD no devuelve fotos, el mosaico no se pinta y
// el hero se queda solo con su titular, que es su trabajo.

type Tipo = 'local' | 'evento' | 'bailarin' | 'artista' | 'profe' | 'clase' | 'servicio';

interface Pieza {
  id: string;
  tipo: Tipo;
  nombre: string;
  lugar: string | null;
  foto: string;
  ruta: string;
}

// Etiqueta de cada tipo. El color es el del propio tipo, no el de la marca:
// con seis etiquetas naranjas no se distinguiría nada.
// Blanco sobre ámbar daba 2,15:1 y sobre esmeralda 2,54:1, muy por debajo del
// 4,5:1 de AA: esas dos etiquetas no se leían. Los colores claros llevan texto
// oscuro de su propia familia, que además se ve mejor; los oscuros siguen con
// texto blanco. Medido, no estimado.
const ETIQUETAS: Record<Tipo, { texto: string; clase: string }> = {
  local:    { texto: 'Local',     clase: 'bg-brand text-white' },
  evento:   { texto: 'Evento',    clase: 'bg-rose-600 text-white' },
  bailarin: { texto: 'Bailarín',  clase: 'bg-violet-600 text-white' },
  artista:  { texto: 'Artista',   clase: 'bg-sky-600 text-white' },
  profe:    { texto: 'Profe',     clase: 'bg-emerald-300 text-emerald-950' },
  clase:    { texto: 'Clase',     clase: 'bg-amber-300 text-amber-950' },
  servicio: { texto: 'Servicio',  clase: 'bg-slate-700 text-white' },
};

// Cada hueco cambia de foto por su cuenta y en momentos distintos. Rotar los
// seis a la vez se lee como un pase de diapositivas y distrae del titular;
// escalonado parece que el sitio respira.
const CICLO_MS = 5200;

// Tope por tipo: hay 77 locales vivos y 27 bailarines. Sin tope, el azar
// enseñaría locales casi siempre y volvería a parecer un directorio de salas.
const TOPE_POR_TIPO = 14;

// Cuántas filas se piden de cada tabla. Tiene que cubrir el catálogo entero,
// no una muestra: con `limit` por debajo del total, los registros que quedan
// fuera NO PUEDEN salir nunca en el mosaico.
const TRAER = 120;

function barajar<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function cargarPiezas(): Promise<Pieza[]> {
  // Dos cosas que estas consultas NO hacían y costaban caro:
  //
  //  1. No filtraban `deleted_at`. Un local borrado desde el panel seguía
  //     saliendo en la portada: de 139 filas de `venues` solo 77 están vivas,
  //     y entre las borradas hay duplicados con las tildes rotas ("Parc del
  //     FÃ²rum"). Borrar algo y verlo en la home es el peor sitio para fallar.
  //
  //  2. Pedían `limit 40` SIN `order by`. Sin orden, Postgres devuelve el
  //     orden físico, que empieza por lo más antiguo: lo recién dado de alta
  //     quedaba fuera del corte y NO PODÍA aparecer jamás. Asi se quedo
  //     invisible HOMERUN GALLERY DISCO, que es el local mas nuevo.
  //
  // Se pide lo más reciente primero y con margen de sobra para cubrir todo el
  // catálogo, que es lo que hace que el barajado de abajo sea de verdad un
  // muestreo y no una lotería entre las mismas 40 filas de siempre.
  const [locales, eventos, artistas, servicios] = await Promise.all([
    supabase.from('venues').select('id, name, city, image_url, cover')
      .is('deleted_at', null).order('created_at', { ascending: false }).limit(TRAER),
    supabase.from('events').select('id, title, city, location, image_url, cover')
      .is('deleted_at', null).order('created_at', { ascending: false }).limit(TRAER),
    supabase.from('artists').select('id, name, type, city, cover, avatar')
      .is('deleted_at', null).order('created_at', { ascending: false }).limit(TRAER),
    // `services` no tiene deleted_at.
    supabase.from('services').select('id, title, name, category, location, image_url, cover, artist_avatar')
      .order('created_at', { ascending: false }).limit(60),
  ]);

  const grupos: Record<Tipo, Pieza[]> = {
    local: [], evento: [], bailarin: [], artista: [], profe: [], clase: [], servicio: [],
  };

  const meter = (p: Pieza) => { if (p.foto && p.nombre) grupos[p.tipo].push(p); };

  (locales.data || []).forEach((v: any) => meter({
    id: v.id, tipo: 'local', nombre: v.name || '', lugar: v.city || null,
    foto: v.image_url || v.cover || '', ruta: `/venues/${v.id}`,
  }));

  (eventos.data || []).forEach((e: any) => meter({
    id: e.id, tipo: 'evento', nombre: e.title || '', lugar: e.city || e.location || null,
    foto: e.image_url || e.cover || '', ruta: `/eventos/${e.id}`,
  }));

  (artistas.data || []).forEach((a: any) => {
    // Un mismo registro es bailarín, profe o artista según su tipo: la etiqueta
    // tiene que decir la verdad, porque es lo que el usuario va a tocar.
    const tipo: Tipo = a.type === 'dancer' ? 'bailarin' : a.type === 'instructor' ? 'profe' : 'artista';
    meter({
      id: a.id, tipo, nombre: a.name || '', lugar: a.city || null,
      foto: a.cover || a.avatar || '', ruta: `/artistas/${a.id}`,
    });
  });

  (servicios.data || []).forEach((s: any) => {
    const cat = String(s.category || '');
    const tipo: Tipo = /clase/i.test(cat) ? 'clase' : 'servicio';
    meter({
      id: s.id, tipo, nombre: s.title || s.name || '', lugar: s.location || null,
      foto: s.image_url || s.cover || s.artist_avatar || '', ruta: `/marketplace/${s.id}`,
    });
  });

  // Reparto redondo: se recorren los grupos por turnos, así dos fotos seguidas
  // casi nunca son del mismo tipo y el primer vistazo ya enseña variedad.
  const orden: Tipo[] = ['local', 'bailarin', 'evento', 'clase', 'artista', 'profe', 'servicio'];
  const colas = orden.map(t => barajar(grupos[t]).slice(0, TOPE_POR_TIPO));
  const mezcla: Pieza[] = [];
  for (let i = 0; mezcla.length < colas.reduce((n, c) => n + c.length, 0); i++) {
    colas.forEach(c => { if (c[i]) mezcla.push(c[i]); });
  }
  return mezcla;
}

export const HeroMosaico: React.FC<{
  className?: string;
  columnas?: number;
  filas?: number;
  onAbrir: (ruta: string) => void;
}> = ({ className, columnas = 3, filas = 2, onAbrir }) => {
  const huecos = columnas * filas;
  const rejilla: React.CSSProperties = {
    gridTemplateColumns: `repeat(${columnas}, minmax(0,1fr))`,
    gridTemplateRows: `repeat(${filas}, minmax(0,1fr))`,
  };
  const [piezas, setPiezas] = useState<Pieza[]>([]);
  const [indices, setIndices] = useState<number[]>([]);
  const [listo, setListo] = useState(false);
  const temporizadores = useRef<number[]>([]);

  useEffect(() => {
    let cancelado = false;
    cargarPiezas()
      .then(ps => {
        if (cancelado) return;
        setPiezas(ps);
        setIndices(Array.from({ length: huecos }, (_, i) => i));
        setListo(true);
      })
      .catch(() => { if (!cancelado) setListo(true); });
    return () => { cancelado = true; };
  }, [huecos]);

  // Rotación escalonada. Se detiene si la pestaña no está visible: animar algo
  // que nadie mira solo gasta batería.
  useEffect(() => {
    if (piezas.length <= huecos) return;
    const parar = () => { temporizadores.current.forEach(clearInterval); temporizadores.current = []; };
    const arrancar = () => {
      parar();
      for (let h = 0; h < huecos; h++) {
        const t = window.setInterval(() => {
          setIndices(prev => {
            const siguiente = [...prev];
            let cand = (siguiente[h] + huecos) % piezas.length;
            // No repetir una foto que ya está en pantalla en otro hueco.
            let vueltas = 0;
            while (siguiente.includes(cand) && vueltas < piezas.length) { cand = (cand + 1) % piezas.length; vueltas++; }
            siguiente[h] = cand;
            return siguiente;
          });
        }, CICLO_MS + h * 900);
        temporizadores.current.push(t);
      }
    };
    const alCambiarVisibilidad = () => (document.visibilityState === 'hidden' ? parar() : arrancar());
    arrancar();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => { parar(); document.removeEventListener('visibilitychange', alCambiarVisibilidad); };
  }, [piezas, huecos]);

  // Mientras carga, un esqueleto con la forma final: así el hero no da un salto
  // de altura cuando llegan las fotos.
  if (!listo) {
    return (
      <div className={`${className || ''} grid gap-2`} style={rejilla} aria-hidden>
        {Array.from({ length: huecos }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-black/5 dark:bg-white/5 animate-pulse" />
        ))}
      </div>
    );
  }
  if (piezas.length === 0) return null;

  return (
    <div className={`${className || ''} grid gap-2`} style={rejilla}>
      {indices.map((idx, h) => {
        const p = piezas[idx % piezas.length];
        if (!p) return null;
        const et = ETIQUETAS[p.tipo];
        return (
          <button
            key={h}
            onClick={() => onAbrir(p.ruta)}
            title={`${et.texto}: ${p.nombre}`}
            aria-label={`${et.texto}: ${p.nombre}`}
            className="group relative rounded-2xl overflow-hidden bg-brand-deep
              border border-[rgb(var(--ref-borde)/var(--ref-borde-alfa))]
              shadow-[var(--ref-sombra)]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-brand
              transition-transform duration-300 hover:scale-[1.03] active:scale-[1.03]"
          >
            {/* key en la imagen: al cambiar de pieza, React la remonta y la
                animación de entrada se vuelve a ejecutar. */}
            <img
              key={p.foto}
              src={p.foto}
              alt={p.nombre}
              loading="lazy"
              decoding="async"
              className="hero-mosaico-foto absolute inset-0 w-full h-full object-cover
                group-hover:scale-105 transition-transform duration-500"
              onError={e => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }}
            />
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/20" />
            <span
              aria-hidden
              className={`absolute top-1.5 left-1.5 px-1.5 py-[1px] rounded-full text-[9px] sm:text-[10px]
                font-bold tracking-wide uppercase shadow-sm ${et.clase}`}
            >
              {et.texto}
            </span>
            <span className="absolute inset-x-1.5 bottom-1.5 text-left">
              {/* Antes era `truncate` porque el hueco medía 96 px de alto y dos
                  líneas empujaban la ciudad fuera. El resultado, visto en un
                  móvil real: 5 de 6 nombres cortados a media palabra
                  ("Profesor Ri…", "Orquesta T…"), que no informan de nada. Se
                  admiten dos líneas y el hueco sube a 112 px, que es lo que
                  cabe sin empujar la ciudad. Si se vuelve a bajar la altura,
                  volver a `truncate` o se sale el texto. */}
              <span className="block text-white text-[11px] sm:text-xs font-bold leading-tight line-clamp-2 drop-shadow">
                {p.nombre}
              </span>
              {p.lugar && (
                <span className="flex items-center gap-0.5 text-white/75 text-[10px] leading-tight">
                  <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                  <span className="truncate">{p.lugar}</span>
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default HeroMosaico;

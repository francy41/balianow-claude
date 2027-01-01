import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * Fila de chips que se desplaza en horizontal SIN cortarse a lo bruto.
 *
 * El problema que resuelve: las filas de filtros (`Todo / En vivo / Locales /
 * Eventos / Artistas / Bailarines / DJs`) no caben en un movil, asi que el
 * ultimo chip visible se quedaba partido por el borde derecho y nada decia
 * que hubiera mas. Quien no prueba a deslizar con el dedo no llega nunca a
 * Artistas, Bailarines ni DJs — o sea que media navegacion estaba escondida.
 *
 * Dos piezas, y las dos hacen falta:
 *
 * - **La flecha** es la parte que se puede pulsar. Avanza un 80% del ancho
 *   visible, no el 100%, para que quede un chip de referencia a la vista y no
 *   parezca que la lista ha cambiado de sitio.
 * - **El desvanecido** se hace con `mask-image`, que vuelve transparente el
 *   propio contenido, NO con un degradado pintado encima. Es deliberado: esta
 *   fila se usa tambien sobre el mapa, y un degradado al color del fondo
 *   dejaria una mancha gris sobre las calles. Una mascara no necesita saber
 *   que hay detras.
 *
 * Los dos bordes se calculan con 2px de margen porque el redondeo de
 * subpixeles deja un resto que no es desplazamiento de verdad; sin ese margen
 * la flecha se queda puesta al final de la fila.
 *
 * El hueco de la derecha (`pe-12`) se mantiene mientras la fila desborde, no
 * solo mientras la flecha se vea. Si dependiera de la flecha, al llegar al
 * final el hueco desapareceria y toda la fila daria un salto.
 */

interface Props {
  children: React.ReactNode;
  /** Clases del contenedor exterior (margenes, por ejemplo). */
  className?: string;
  /** Clases de la fila de chips. Por defecto `flex gap-2`. */
  filaClassName?: string;
  /** Nombre del grupo para lectores de pantalla. */
  etiqueta?: string;
  /**
   * `superficie` para una fila dentro de la pagina; `flotante` para una que
   * va encima del mapa, donde el boton necesita sombra propia para leerse
   * sobre cualquier cosa que haya debajo.
   */
  tono?: 'superficie' | 'flotante';
}

const FilaChips: React.FC<Props> = ({
  children,
  className = '',
  filaClassName = 'flex gap-2',
  etiqueta,
  tono = 'superficie',
}) => {
  const scroller = useRef<HTMLDivElement | null>(null);
  const contenido = useRef<HTMLDivElement | null>(null);
  const [izquierda, setIzquierda] = useState(false);
  const [derecha, setDerecha] = useState(false);

  const medir = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const maximo = el.scrollWidth - el.clientWidth;
    setIzquierda(el.scrollLeft > 2);
    setDerecha(el.scrollLeft < maximo - 2);
  }, []);

  useEffect(() => {
    medir();
    // Se observa el CONTENIDO y no solo el contenedor: los rotulos llevan el
    // numero de resultados dentro ("Locales (19)") y cambian de ancho cuando
    // llegan los datos. Un ResizeObserver sobre el contenedor no se entera de
    // eso, porque la caja exterior no se mueve.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    if (scroller.current) ro?.observe(scroller.current);
    if (contenido.current) ro?.observe(contenido.current);
    window.addEventListener('resize', medir);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [medir]);

  const avanzar = () => {
    const el = scroller.current;
    if (!el) return;
    const sinMovimiento =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: Math.round(el.clientWidth * 0.8),
      behavior: sinMovimiento ? 'auto' : 'smooth',
    });
  };

  const desborda = izquierda || derecha;

  const mascara = (() => {
    if (!desborda) return undefined;
    const inicio = izquierda ? 'transparent 0, #000 2rem' : '#000 0';
    const fin = derecha ? '#000 calc(100% - 3rem), transparent 100%' : '#000 100%';
    const degradado = `linear-gradient(to right, ${inicio}, ${fin})`;
    return { maskImage: degradado, WebkitMaskImage: degradado } as React.CSSProperties;
  })();

  const circulo =
    tono === 'flotante'
      ? 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 shadow-lg'
      : 'bg-surface-elevated border border-hairline/20 shadow-md';

  return (
    <div className={`relative ${className}`}>
      <div
        ref={scroller}
        onScroll={medir}
        role={etiqueta ? 'group' : undefined}
        aria-label={etiqueta}
        className={`overflow-x-auto overscroll-x-contain ${desborda ? 'pe-12' : ''}`}
        style={{ scrollbarWidth: 'none', ...mascara }}
      >
        <div ref={contenido} className={`${filaClassName} w-max`}>
          {children}
        </div>
      </div>

      {derecha && (
        <button
          type="button"
          onClick={avanzar}
          aria-label="Ver más filtros"
          className="absolute end-0 top-1/2 -translate-y-1/2 z-10 w-11 h-11 flex items-center justify-center"
        >
          <span
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-95 ${circulo}`}
          >
            <ChevronRight className="w-4 h-4 text-accent" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
};

export default FilaChips;

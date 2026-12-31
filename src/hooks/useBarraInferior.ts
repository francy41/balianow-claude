import { useEffect, useRef } from 'react';

/**
 * Mide una barra fija del borde inferior (el reproductor de radio, el CTA
 * "Ver mapa" de /cerca, el de /promocionate…) y publica su alto en la
 * variable CSS `--bn-bar-h`, que es de donde sale `--bn-flot`. Así los
 * botones flotantes suben por encima de la barra en lugar de montarse.
 *
 * Por qué medir y no poner un número: esas barras cambian de alto según lo
 * que lleven dentro y según el tamaño de letra del sistema. Un hueco fijo
 * acierta en un móvil y falla en el siguiente, que es justo lo que pasaba.
 *
 * Se queda con el alto MAYOR, no con la suma: todas se posicionan sobre el
 * nav, así que los botones solo tienen que librar la más alta.
 */

const alturas = new Map<number, number>();
let siguienteId = 1;

function publicar() {
  let max = 0;
  alturas.forEach(h => { if (h > max) max = h; });
  document.documentElement.style.setProperty('--bn-bar-h', max > 0 ? `${Math.round(max)}px` : '0px');
}

export default function useBarraInferior<T extends HTMLElement>(activo: boolean = true) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!activo || !el) return;

    const id = siguienteId++;
    const medir = () => { alturas.set(id, el.offsetHeight); publicar(); };
    medir();

    // ResizeObserver no existe en navegadores muy viejos; sin él se queda con
    // la medida inicial, que ya es mejor que un número inventado.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    ro?.observe(el);

    return () => {
      ro?.disconnect();
      alturas.delete(id);
      publicar();
    };
  }, [activo]);

  return ref;
}

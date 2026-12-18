import { useEffect, useRef, useState } from 'react';

// Devuelve true mientras el usuario baja por la página.
//
// Los botones fijos (donar, tema, acción rápida) viven encima del contenido, y
// al desplazarse tapaban opciones: en la rejilla de categorías escondían dos de
// las nueve. Apartarlos mientras se baja y devolverlos al parar o al subir es
// lo que hacen las apps con su barra inferior, y por el mismo motivo: cuando
// estás buscando algo, manda el contenido.
//
// El umbral evita que tiemblen con el rebote del scroll en móvil, y por debajo
// de 120 px nunca se esconden: arriba del todo no estorban a nadie.

const UMBRAL_PX = 12;
const ZONA_SEGURA_PX = 120;
const QUIETO_MS = 900;

export function useOcultarAlBajar(): boolean {
  const [oculto, setOculto] = useState(false);
  const ultimo = useRef(0);
  const temporizador = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    ultimo.current = window.scrollY;

    const alDesplazar = () => {
      const y = window.scrollY;
      const dy = y - ultimo.current;
      if (Math.abs(dy) > UMBRAL_PX) {
        setOculto(dy > 0 && y > ZONA_SEGURA_PX);
        ultimo.current = y;
      }
      // Si se para, vuelven solos: quien deja de desplazarse ya ha llegado a
      // donde quería y puede querer el botón.
      if (temporizador.current) window.clearTimeout(temporizador.current);
      temporizador.current = window.setTimeout(() => setOculto(false), QUIETO_MS);
    };

    window.addEventListener('scroll', alDesplazar, { passive: true });
    return () => {
      window.removeEventListener('scroll', alDesplazar);
      if (temporizador.current) window.clearTimeout(temporizador.current);
    };
  }, []);

  return oculto;
}

export default useOcultarAlBajar;

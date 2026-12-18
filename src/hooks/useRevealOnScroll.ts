import { useEffect } from 'react';

// Hace que cada sección de la página entre con un pequeño impulso al llegar a
// la pantalla, en vez de estar ya ahí plantada. Es lo que separa una web de
// algo que se siente vivo: el contenido llega, no estaba.
//
// Se aplica desde JavaScript, nunca desde el marcado. Es deliberado: si el
// script fallara, el marcado no lleva nada que esconda la página, así que
// nunca puede quedarse en blanco. Y por si el observador no llegara a
// disparar (pestaña de fondo, sección dentro de un contenedor con scroll
// propio), un temporizador de seguridad lo enseña todo a los 2,5 s.
//
// Respeta prefers-reduced-motion: quien pide menos animación no recibe
// ninguna, ni siquiera el estado inicial oculto.

const OCULTO = 'bn-reveal';
const VISIBLE = 'bn-reveal-in';

export function useRevealOnScroll(
  ref: React.RefObject<HTMLElement>,
  selector = ':scope > section, :scope > div > section',
  deps: unknown[] = [],
) {
  useEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const nodos = Array.from(raiz.querySelectorAll<HTMLElement>(selector))
      // Un transform sobre el contenedor del mapa descoloca los marcadores de
      // Leaflet mientras dura la animación, así que esas secciones se quedan
      // como están.
      .filter(n => !n.querySelector('.leaflet-container'))
      .filter(n => !n.classList.contains(VISIBLE));

    if (nodos.length === 0) return;

    const mostrar = (n: HTMLElement) => {
      n.classList.remove(OCULTO);
      n.classList.add(VISIBLE);
    };

    const obs = new IntersectionObserver(
      entradas => {
        entradas.forEach(e => {
          if (e.isIntersecting) {
            mostrar(e.target as HTMLElement);
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );

    nodos.forEach((n, i) => {
      // Escalonado corto por posición: las secciones que ya se ven al cargar
      // entran una detrás de otra en vez de todas de golpe.
      n.style.setProperty('--bn-reveal-delay', `${Math.min(i, 4) * 70}ms`);
      n.classList.add(OCULTO);
      obs.observe(n);
    });

    const red = window.setTimeout(() => nodos.forEach(mostrar), 2500);

    return () => { obs.disconnect(); window.clearTimeout(red); nodos.forEach(mostrar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default useRevealOnScroll;

import React, { useEffect, useRef, useState } from 'react';

// Un número que sube hasta su valor en vez de aparecer ya puesto.
//
// No inventa nada: recibe la cifra real y solo anima el camino hasta ella. La
// cuenta arranca cuando el número entra en pantalla, porque animar algo que
// nadie está mirando no lo ve nadie.

const DURACION_MS = 900;

export const Contador: React.FC<{ valor: number; className?: string }> = ({ valor, className }) => {
  const [mostrado, setMostrado] = useState(valor);
  const ref = useRef<HTMLSpanElement>(null);
  const yaContado = useRef(false);

  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const quieto = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (quieto || !('IntersectionObserver' in window)) { setMostrado(valor); return; }

    // Si el valor cambia después de haber contado (otra ciudad en el filtro),
    // se vuelve a contar desde donde estaba, no desde cero.
    const desde = yaContado.current ? mostrado : 0;
    if (desde === valor) return;

    let bruto = 0;
    const arrancar = () => {
      yaContado.current = true;
      const t0 = performance.now();
      const paso = (t: number) => {
        const p = Math.min(1, (t - t0) / DURACION_MS);
        // Desacelera al final: el número frena al llegar, como un marcador.
        const suave = 1 - Math.pow(1 - p, 3);
        setMostrado(Math.round(desde + (valor - desde) * suave));
        if (p < 1) bruto = requestAnimationFrame(paso);
      };
      bruto = requestAnimationFrame(paso);
    };

    const obs = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { arrancar(); obs.disconnect(); }
    }, { threshold: 0.5 });
    obs.observe(n);

    return () => { obs.disconnect(); cancelAnimationFrame(bruto); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  return <span ref={ref} className={className}>{mostrado}</span>;
};

export default Contador;

import React from 'react';
import useBarraInferior from '../hooks/useBarraInferior';

/**
 * Barra ancha pegada al borde inferior, justo encima de BottomNav.
 *
 * Se mide sola y publica su alto en `--bn-bar-h`, así que los botones
 * flotantes (tema, donar, FAB, buscar) se apartan hacia arriba mientras esté
 * en pantalla. Antes cada barra elegía su `bottom` a ojo y los botones no se
 * enteraban: el reproductor de radio del Home acababa debajo del FAB rosa y
 * el CTA "Ver mapa" de /cerca, debajo del botón de donar.
 *
 * El hook vive aquí y no en la página a propósito: este componente solo se
 * monta cuando la barra se ve, así que el hook se llama siempre que existe y
 * se limpia al desaparecer, sin condicionales dentro de una página grande.
 */
interface Props {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const BarraInferiorFija: React.FC<Props> = ({ className = '', style, children }) => {
  const ref = useBarraInferior<HTMLDivElement>();
  return (
    <div ref={ref} style={style} className={`fixed left-0 right-0 bottom-[var(--bn-nav-h)] ${className}`}>
      {children}
    </div>
  );
};

export default BarraInferiorFija;

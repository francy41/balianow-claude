/**
 * HomeBackground — fondo de la HomePage
 *
 * El rosa fuerte se reserva para la cabecera y los acentos (hero TV/Radio,
 * panel de Planes de baile, botones). El resto de la página vive sobre un
 * rosa muy claro, casi blanco, para que las fotos de las tarjetas destaquen
 * y la página respire.
 * - Posicionado absolute detrás del contenido, no interactivo
 * - Respeta dark mode
 */
import React from 'react';

const HomeBackground: React.FC = () => {
  return (
    <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden">
      {/* Base clara: un velo rosa muy suave sobre blanco. */}
      <div className="absolute inset-0 bg-gradient-to-b from-pink-50 via-white to-pink-50/60 dark:from-gray-900 dark:via-[#0a0a0a] dark:to-brand-deep/40" />

      {/* Halo rosa arriba: liga visualmente con la cabecera y el hero. */}
      <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-brand/15 to-transparent dark:from-brand-deep/30" />

      {/* Manchas de color ancladas a la PANTALLA, no a la página.
          Antes iban en absolute dentro de un documento de 7.000 px: quedaban
          repartidas por sitios que casi nadie llega a ver, y su animación no
          se percibía nunca. En fixed acompañan al dedo durante todo el
          scroll, y la portada deja de tener el fondo muerto. */}
      <div
        className="fixed -top-32 -right-32 w-[500px] h-[500px] rounded-full opacity-40 dark:opacity-25 blur-3xl bn-respira"
        style={{ background: 'radial-gradient(circle, rgba(229,18,125,0.18) 0%, transparent 70%)' }}
      />
      <div
        className="fixed -bottom-40 -left-40 w-[600px] h-[600px] rounded-full opacity-35 dark:opacity-25 blur-3xl bn-respira"
        style={{ background: 'radial-gradient(circle, rgba(192,38,211,0.14) 0%, transparent 70%)', animationDelay: '-4.5s', animationDuration: '18s' }}
      />
      <div
        className="fixed top-1/3 left-1/4 w-[420px] h-[420px] rounded-full opacity-30 dark:opacity-15 blur-3xl bn-respira"
        style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.16) 0%, transparent 70%)', animationDelay: '-9s', animationDuration: '22s' }}
      />
    </div>
  );
};

export default HomeBackground;

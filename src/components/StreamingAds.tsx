import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import VideoAdOverlay from './VideoAdOverlay';
import VastAdPlayer from './VastAdPlayer';
import { servirAnuncio, AnuncioServido } from '../lib/tvAds';

// Categorías donde puede saltar el pre-roll (primer segmento de la ruta)
// 'tv' NO va aquí: BailaNow TV tiene su propio pre-roll por vídeo (con atribución al creador).
const CATEGORY_SEGMENTS = new Set(['eventos', 'artistas', 'bailarinas', 'venues', 'clases', 'marketplace', 'comunidad', 'live', 'cerca']);
const MIN_GAP_MS = 6 * 60 * 1000; // no más de 1 anuncio cada 6 min
const LS_KEY = 'bn_ad_last';

/**
 * Pre-roll al cambiar de categoría en la web.
 *
 * El anuncio lo elige el SERVIDOR (`tv_servir_anuncio`), igual que en TV. Antes
 * este componente se traía `video_ads` entera —pesos, fechas de campaña y
 * contadores incluidos— y sorteaba en el navegador.
 *
 * Quién NO ve anuncios también se decide en el servidor: aquí se miraba
 * `user.isPremium`, que sale de `profiles.is_premium`, una columna que no
 * existe. Es decir, la promesa de "Sin anuncios" de los tres planes no la
 * cumplía ningún camino del código. Ahora se lee `subscriptions`, que es donde
 * escribe el webhook de Stripe.
 */
const StreamingAds: React.FC = () => {
  const loc = useLocation();
  const [current, setCurrent] = useState<AnuncioServido | null>(null);
  const [vale, setVale] = useState<string | null>(null);
  const lastSeg = useRef<string>('');
  const pidiendo = useRef(false);

  useEffect(() => {
    if (current || pidiendo.current) return;
    const seg = (loc.pathname.split('/')[1] || '').toLowerCase();
    if (seg === lastSeg.current) return;           // misma categoría → no repetir
    lastSeg.current = seg;
    if (!CATEGORY_SEGMENTS.has(seg)) return;

    // Límite de frecuencia. Se comprueba antes de pedir nada para no gastar
    // inventario del anunciante en un anuncio que no se va a enseñar.
    const last = Number(localStorage.getItem(LS_KEY) || 0);
    if (Date.now() - last < MIN_GAP_MS) return;

    let cancelled = false;
    pidiendo.current = true;
    servirAnuncio('web', { categoria: seg })
      .then(({ anuncio, vale: v }) => {
        pidiendo.current = false;
        if (cancelled || !anuncio) return;
        localStorage.setItem(LS_KEY, String(Date.now()));
        setVale(v);
        setCurrent(anuncio);
      })
      .catch(() => { pidiendo.current = false; });
    return () => { cancelled = true; };
  }, [loc.pathname, current]);

  const cerrar = () => { setCurrent(null); setVale(null); };

  if (!current) return null;
  if (current.provider === 'vast' && current.vast_tag_url) {
    return <VastAdPlayer tagUrl={current.vast_tag_url} vale={vale} advertiser={current.advertiser} onClose={cerrar} />;
  }
  return <VideoAdOverlay ad={current} vale={vale} onClose={cerrar} />;
};

export default StreamingAds;

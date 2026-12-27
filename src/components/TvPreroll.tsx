import React, { useEffect, useState } from 'react';
import VideoAdOverlay from './VideoAdOverlay';
import VastAdPlayer from './VastAdPlayer';
import { servirAnuncio, AnuncioServido } from '../lib/tvAds';

/**
 * Anuncio pre-roll antes de un vídeo de BailaNow TV.
 * Registra la impresión atribuida al creador del título (modelo 60/40).
 * Llama a onDone cuando termina, se salta, o si no hay anuncio disponible.
 *
 * El anuncio lo ELIGE EL SERVIDOR: aquí solo se pide uno. Antes este
 * componente leía `video_ads` entera y sorteaba él mismo, así que respetar los
 * pesos era voluntario y se podían dirigir todas las impresiones a un único
 * anunciante. La exclusión de suscriptores también se decide allí.
 */
const TvPreroll: React.FC<{ titleId: string; onDone: () => void }> = ({ titleId, onDone }) => {
  const [ad, setAd] = useState<AnuncioServido | null>(null);
  const [vale, setVale] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { anuncio, vale: v } = await servirAnuncio('tv', { titleId });
      if (cancelled) return;
      if (!anuncio) { onDone(); return; }
      setVale(v);
      setAd(anuncio);
    })().catch(() => onDone());
    return () => { cancelled = true; };
  }, [titleId, onDone]);

  if (!ad) return null;
  if (ad.provider === 'vast' && ad.vast_tag_url) {
    return <VastAdPlayer tagUrl={ad.vast_tag_url} vale={vale} advertiser={ad.advertiser} onClose={onDone} />;
  }
  return <VideoAdOverlay ad={ad} vale={vale} onClose={onDone} />;
};

export default TvPreroll;

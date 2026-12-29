import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getYouTubeId } from '../store/appStore';

/**
 * Vídeo de la ficha de un local. Admite dos orígenes en el mismo campo
 * (`venues.video_url`): una URL de YouTube, que se incrusta, o un .mp4 servido
 * por nosotros, que se reproduce aquí.
 *
 * SOBRE EL SONIDO AUTOMÁTICO, QUE ES LA PARTE QUE SORPRENDE:
 * ningún navegador deja que un vídeo empiece CON SONIDO si quien llega no ha
 * tocado antes la página. No es una limitación nuestra ni se arregla con una
 * opción: Chrome, Safari y Firefox lo bloquean igual, y es justo el caso de
 * quien abre el enlace desde WhatsApp. Lo único permitido es arrancar EN
 * SILENCIO.
 *
 * Así que se hace lo máximo que el navegador consiente, en este orden:
 *   1. arranca solo, en silencio (esto sí está permitido siempre);
 *   2. se intenta quitar el silencio de inmediato — funciona en los navegadores
 *      donde la persona ya ha visto vídeos en el sitio, y falla sin romper nada
 *      en el resto;
 *   3. si falló, el PRIMER toque en cualquier sitio de la página lo activa.
 *      No hace falta acertarle al botón: vale tocar donde sea.
 * El botón de sonido se enseña igualmente, porque si no nadie sabe que hay
 * audio esperando.
 */
const VideoLocal: React.FC<{ url: string; nombre: string; poster?: string }> = ({ url, nombre, poster }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [silenciado, setSilenciado] = useState(true);
  const ytId = getYouTubeId(url);

  // Los hooks van SIEMPRE antes de cualquier return: el orden es la identidad de
  // cada hook y colocarlos después de una salida temprana tira la aplicación
  // entera (ya pasó con DonationButton). Por eso el efecto comprueba `ytId`
  // dentro en vez de salirse antes.
  useEffect(() => {
    if (ytId) return;
    const v = ref.current;
    if (!v) return;

    const conSonido = () => {
      v.muted = false;
      return v.play().then(() => { setSilenciado(false); return true; }).catch(() => false);
    };

    // Intento 2: quitar el silencio ya. Si el navegador lo rechaza, se vuelve a
    // silencio y se arranca así, que eso no lo rechaza nadie.
    conSonido().then(ok => {
      if (ok) return;
      v.muted = true;
      setSilenciado(true);
      v.play().catch(() => {});
    });

    // Intento 3: el primer gesto en la página.
    // El toque SOBRE EL VÍDEO se deja pasar a propósito. Lo cazó una prueba en
    // Chromium, no leerlo: con `controls`, tocar el vídeo lo PAUSA, y si además
    // lo desilencio aquí el resultado es «con sonido y parado», que es lo peor
    // de los dos mundos. Tocando el vídeo manda el control nativo; para el
    // sonido está el botón de arriba a la derecha, que es un elemento aparte y
    // no llega al control nativo.
    const eventos: (keyof DocumentEventMap)[] = ['pointerdown', 'touchstart', 'keydown'];
    const quitar = () => eventos.forEach(e => document.removeEventListener(e, alPrimerToque));
    // No puede ser `once`: un toque sobre el vídeo lo gastaría sin desilenciar.
    // Se quita a mano en cuanto deja de haber silencio — si no, cada clic
    // posterior llamaría a play() y REANUDARÍA un vídeo que se pausó aposta.
    // Arrow en const, no `function`: una declaración se iza y TypeScript pierde
    // dentro de ella el estrechamiento de `v` del `if (!v) return` de arriba.
    const alPrimerToque = (ev: Event) => {
      if (!v.muted) { quitar(); return; }
      const t = ev.target as Node | null;
      if (t && (t === v || v.contains(t))) return;
      conSonido().then(ok => { if (ok) quitar(); });
    };
    eventos.forEach(e => document.addEventListener(e, alPrimerToque, { passive: true }));
    return quitar;
  }, [url, ytId]);

  if (ytId) {
    // YouTube bloquea igual el arranque con sonido, así que se pide `mute=1`:
    // sin eso muchos navegadores no arrancan el vídeo en absoluto, y es peor
    // quedarse con un cuadro negro que con un vídeo sin sonido.
    return (
      <div className="card-white rounded-2xl overflow-hidden">
        <div className="bg-black aspect-video">
          <iframe
            src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&playsinline=1&modestbranding=1&rel=0`}
            title={`Vídeo de ${nombre}`}
            className="w-full h-full"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
        <div className="px-5 py-3 border-t border-hairline/10 flex items-center justify-between gap-3">
          <p className="text-xs text-ink-tertiary">Toca el vídeo para activar el sonido</p>
          <a href={url} target="_blank" rel="noreferrer"
            className="text-[10px] text-red-500 font-bold hover:underline whitespace-nowrap">
            Ver en YouTube ↗
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="card-white rounded-2xl overflow-hidden relative">
      <video
        ref={ref}
        src={url}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        controls
        preload="metadata"
        className="w-full bg-black aspect-video object-contain"
      />
      {silenciado && (
        <button
          type="button"
          onClick={() => {
            const v = ref.current;
            if (!v) return;
            v.muted = false;
            v.play().then(() => setSilenciado(false)).catch(() => {});
          }}
          className="absolute top-3 right-3 flex items-center gap-2 px-3 py-2 rounded-full
                     bg-black/70 text-white text-xs font-bold backdrop-blur-sm
                     hover:bg-black/85 transition-colors"
          aria-label="Activar el sonido del vídeo"
        >
          <VolumeX className="w-4 h-4" />
          Activar sonido
        </button>
      )}
      {!silenciado && (
        <div className="absolute top-3 right-3 p-2 rounded-full bg-black/50 text-white" aria-hidden>
          <Volume2 className="w-4 h-4" />
        </div>
      )}
    </div>
  );
};

export default VideoLocal;

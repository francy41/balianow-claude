import { useCallback, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

// Contador de minutos vistos. Es la base del reparto de ingresos: sin esto no
// hay forma honesta de saber cuánto ha generado cada vídeo.
//
// Cuenta el AVANCE del vídeo, no el tiempo que la pestaña lleva abierta. Un
// salto hacia delante (buscar en la barra) no cuenta, y volver atrás tampoco
// resta: solo suman los tramos vistos de verdad.
//
// El servidor recorta cada latido a 60 s y aplica topes diarios, así que
// manipular esto desde el navegador no infla el pago de nadie.

const LATIDO_MS = 30_000;
// Un salto mayor que esto es una búsqueda en la barra, no tiempo visto.
const SALTO_MAX_S = 5;

export function useWatchMeter(lessonId: string | undefined, enabled: boolean) {
  const acumulado = useRef(0);      // segundos pendientes de enviar
  const ultimoT = useRef<number | null>(null);
  const lessonRef = useRef<string | undefined>(lessonId);

  const enviar = useCallback(async (lesson: string | undefined, segundos: number) => {
    if (!lesson || segundos < 1) return;
    try {
      await supabase.rpc('registrar_minutos_tv', {
        p_lesson_id: lesson,
        p_seconds: Math.min(Math.floor(segundos), 60),
      });
    } catch {
      // Perder un latido no debe romper la reproducción.
    }
  }, []);

  const vaciar = useCallback(() => {
    const seg = Math.floor(acumulado.current);
    if (seg >= 1) {
      acumulado.current -= seg;
      void enviar(lessonRef.current, seg);
    }
  }, [enviar]);

  // Al cambiar de clase, cerrar la cuenta de la anterior antes de empezar.
  useEffect(() => {
    if (lessonRef.current !== lessonId) {
      vaciar();
      acumulado.current = 0;
      ultimoT.current = null;
      lessonRef.current = lessonId;
    }
  }, [lessonId, vaciar]);

  // Latido periódico mientras se ve.
  useEffect(() => {
    if (!enabled || !lessonId) return;
    const t = window.setInterval(vaciar, LATIDO_MS);
    return () => { window.clearInterval(t); };
  }, [enabled, lessonId, vaciar]);

  // Cerrar la cuenta al salir de la página o al ocultar la pestaña.
  useEffect(() => {
    if (!enabled) return;
    const alOcultar = () => { if (document.visibilityState === 'hidden') vaciar(); };
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', vaciar);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', vaciar);
      vaciar();
    };
  }, [enabled, vaciar]);

  // Lo llama el reproductor en cada tic con la posición actual del vídeo.
  const marcar = useCallback((t: number, reproduciendo: boolean) => {
    if (!enabled) return;
    if (!reproduciendo) { ultimoT.current = null; return; }
    const prev = ultimoT.current;
    ultimoT.current = t;
    if (prev == null) return;
    const delta = t - prev;
    if (delta > 0 && delta <= SALTO_MAX_S) acumulado.current += delta;
  }, [enabled]);

  return { marcar, vaciar };
}

// ── Cloudflare Stream va en un iframe: no hay evento `timeupdate` que leer.
// Su SDK expone un reproductor con el que sí se puede medir. ──────────────
const SDK_URL = 'https://embed.cloudflarestream.com/embed/sdk.latest.js';
let sdkPromesa: Promise<void> | null = null;

function cargarSdkStream(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('sin window'));
  if ((window as any).Stream) return Promise.resolve();
  if (sdkPromesa) return sdkPromesa;
  sdkPromesa = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { sdkPromesa = null; reject(new Error('no se pudo cargar el SDK de Stream')); };
    document.head.appendChild(s);
  });
  return sdkPromesa;
}

/**
 * Engancha el medidor a un iframe de Cloudflare Stream.
 * Si el SDK no carga (bloqueador, CSP, red), la reproducción sigue igual y
 * simplemente no se contabilizan los minutos de esa sesión.
 */
export function useCfStreamMeter(
  iframeRef: React.RefObject<HTMLIFrameElement>,
  marcar: (t: number, reproduciendo: boolean) => void,
  enabled: boolean,
  deps: unknown[] = [],
) {
  const marcarRef = useRef(marcar);
  marcarRef.current = marcar;

  useEffect(() => {
    if (!enabled) return;
    const el = iframeRef.current;
    if (!el) return;

    let cancelado = false;
    let player: any = null;
    let quitar: (() => void) | null = null;

    cargarSdkStream().then(() => {
      if (cancelado) return;
      const Stream = (window as any).Stream;
      if (!Stream || !iframeRef.current) return;
      try {
        player = Stream(iframeRef.current);
        const onTime = () => {
          try { marcarRef.current(Number(player.currentTime) || 0, !player.paused); }
          catch { /* el iframe puede haberse ido */ }
        };
        const onPausa = () => { try { marcarRef.current(Number(player.currentTime) || 0, false); } catch { /* ignorar */ } };
        player.addEventListener('timeupdate', onTime);
        player.addEventListener('pause', onPausa);
        player.addEventListener('ended', onPausa);
        quitar = () => {
          try {
            player.removeEventListener('timeupdate', onTime);
            player.removeEventListener('pause', onPausa);
            player.removeEventListener('ended', onPausa);
          } catch { /* ignorar */ }
        };
      } catch { /* sin medicion en esta sesion */ }
    }, () => { /* sin medicion en esta sesion */ });

    return () => { cancelado = true; if (quitar) quitar(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, iframeRef, ...deps]);
}

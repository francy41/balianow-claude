// Google Analytics 4 — se activa solo si defines VITE_GA_ID (p. ej. G-XXXXXXX).
// Sin esa variable, todo es no-op (no carga nada, no rastrea).

import { supabase } from './supabase';
import { hayConsentimientoAnalitica } from './consent';

const GA_ID = import.meta.env.VITE_GA_ID as string | undefined;
let inited = false;

export function initAnalytics() {
  // SIN CONSENTIMIENTO NO SE CARGA NADA. Antes esta funcion se llamaba al
  // cargar `main.tsx`, o sea antes de que el banner se enseñara siquiera (que
  // ademas espera 1 segundo): Google Analytics ya habia puesto sus cookies
  // cuando el usuario veia la pregunta. Eso es el articulo 22.2 de la LSSI.
  if (!hayConsentimientoAnalitica()) return;
  if (inited || !GA_ID || typeof window === 'undefined') return;
  inited = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
  const w = window as any;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function () { w.dataLayer.push(arguments); };
  w.gtag('js', new Date());
  // Enviamos las páginas vistas a mano (SPA), no automáticamente.
  w.gtag('config', GA_ID, { send_page_view: false, anonymize_ip: true });
}

// ── Analítica propia (first-party) ──────────────────────────────
// Registra cada visita en la tabla `page_views` de Supabase para que el
// superadmin vea las visitas dentro de su propio panel, sin depender de
// Google Analytics ni de servicios externos. Es "fire-and-forget": nunca
// bloquea la navegación ni lanza errores visibles (si la tabla aún no existe
// o RLS lo rechaza, simplemente se ignora).
function getSessionId(): string {
  // El identificador de sesion ES un identificador: guardarlo en el
  // dispositivo sin permiso es justo lo que la norma prohibe, aunque sea
  // propio y no de Google.
  if (!hayConsentimientoAnalitica()) return '';
  try {
    let sid = localStorage.getItem('bn_sid');
    if (!sid) {
      sid = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem('bn_sid', sid);
    }
    return sid;
  } catch {
    return 'anon';
  }
}

function trackPageviewSupabase(path: string) {
  if (!hayConsentimientoAnalitica()) return;
  try {
    supabase
      .from('page_views')
      .insert({
        path: path.slice(0, 300),
        referrer: (document.referrer || '').slice(0, 300) || null,
        session_id: getSessionId(),
      })
      .then(() => {}, () => {}); // ignora éxito y error: nunca debe romper la navegación
  } catch {
    /* noop */
  }
}

export function trackPageview(path: string) {
  // Sin permiso no se mide NADA, ni siquiera la analitica propia. Que los
  // datos se queden en nuestro servidor no la convierte en necesaria: lo que
  // la norma mira es si se guarda o se lee algo en el dispositivo, y aqui se
  // guarda `bn_sid`. El panel de superadmin vera menos visitas, y es correcto
  // que asi sea.
  if (!hayConsentimientoAnalitica()) return;

  // 1) Analitica propia (alimenta el panel de superadmin)
  trackPageviewSupabase(path);

  // 2) Google Analytics (solo si VITE_GA_ID está definido)
  const w = window as any;
  if (!GA_ID || !w.gtag) return;
  w.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export function trackEvent(name: string, params?: Record<string, unknown>) {
  if (!hayConsentimientoAnalitica()) return;
  const w = window as any;
  if (!GA_ID || !w.gtag) return;
  w.gtag('event', name, params || {});
}

export const GA_ENABLED = !!GA_ID;

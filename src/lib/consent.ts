// Consentimiento de cookies — UNA sola fuente para toda la app.
//
// Antes del 1/1/2027 el banner era DECORATIVO para la analítica: `main.tsx`
// llamaba a `initAnalytics()` al cargar el módulo, `RouteAnalytics` registraba
// cada visita sin mirar nada, y el evento `bn:cookie-consent` solo lo escuchaba
// el botón de donar. Se podía pulsar «Rechazar» y seguir siendo rastreado, y se
// guardaba un identificador (`bn_sid`) en el dispositivo sin permiso.
//
// Eso es justo lo que sanciona la AEPD: el artículo 22.2 de la LSSI exige
// consentimiento para almacenar o recuperar información en el dispositivo
// salvo que sea estrictamente necesaria, y la analítica no lo es. Tener el
// banner y no respetarlo es peor que no tenerlo, porque prueba que se sabía.
//
// REGLA: sin consentimiento explícito, CERO identificadores y CERO peticiones
// de analítica. Ni Google, ni la propia.

export const COOKIE_KEY = 'bailanow-cookie-consent';
export const EVENTO_CONSENTIMIENTO = 'bn:cookie-consent';

export interface PrefsCookies {
  analytics: boolean;
  marketing: boolean;
}

interface ConsentGuardado {
  state?: 'accepted' | 'rejected' | 'custom';
  prefs?: PrefsCookies;
  date?: string;
}

function leer(): ConsentGuardado | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    return raw ? (JSON.parse(raw) as ConsentGuardado) : null;
  } catch {
    return null;
  }
}

/**
 * ¿Hay permiso para analítica?
 *
 * Por defecto NO. Mientras no haya respuesta del usuario no se mide nada: el
 * silencio no es consentimiento, y un «todavía no ha contestado» tratado como
 * sí es exactamente la infracción.
 */
export function hayConsentimientoAnalitica(): boolean {
  const c = leer();
  if (!c?.state) return false;
  if (c.state === 'rejected') return false;
  if (c.state === 'accepted') return true;
  return c.prefs?.analytics === true;
}

export function hayConsentimientoMarketing(): boolean {
  const c = leer();
  if (!c?.state) return false;
  if (c.state === 'rejected') return false;
  if (c.state === 'accepted') return true;
  return c.prefs?.marketing === true;
}

/** ¿Ya ha contestado? Lo usa el banner para saber si enseñarse. */
export function yaRespondio(): boolean {
  return leer()?.state != null;
}

/**
 * Guarda la respuesta y avisa al resto de la app, para que la analítica
 * arranque (o deje de medir) sin que haga falta recargar.
 */
export function guardarConsentimiento(
  state: 'accepted' | 'rejected' | 'custom',
  prefs: PrefsCookies
): void {
  try {
    localStorage.setItem(
      COOKIE_KEY,
      JSON.stringify({ state, prefs, date: new Date().toISOString() })
    );
  } catch {
    /* modo privado o almacenamiento lleno: no se puede guardar, y sin
       guardarlo el valor por defecto sigue siendo NO medir. */
  }
  window.dispatchEvent(new Event(EVENTO_CONSENTIMIENTO));
}

/**
 * Borra los rastros que dejó la analítica cuando el usuario la retira. Sin
 * esto, revocar el permiso no quitaría el identificador que ya tiene guardado,
 * y seguiría siendo el mismo dispositivo reconocible.
 */
export function limpiarRastrosAnalitica(): void {
  try {
    localStorage.removeItem('bn_sid');
  } catch {
    /* noop */
  }
  try {
    // Las de Google Analytics son _ga y _ga_<ID>. Se borran en el dominio y
    // en el dominio con punto delante, que es donde las pone gtag.
    const host = location.hostname;
    const dominios = [host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
    for (const c of document.cookie.split(';')) {
      const nombre = c.split('=')[0]?.trim();
      if (!nombre || !/^_ga/.test(nombre)) continue;
      for (const d of dominios) {
        document.cookie = `${nombre}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${d}`;
      }
      document.cookie = `${nombre}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
  } catch {
    /* noop */
  }
}

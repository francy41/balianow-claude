import React, { useState, useEffect } from 'react';
import { Cookie, X, Check, Settings } from 'lucide-react';

const COOKIE_KEY = 'bailanow-cookie-consent';

type ConsentState = 'accepted' | 'rejected' | 'custom' | null;

interface Prefs { analytics: boolean; marketing: boolean }

const CookieBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>({ analytics: true, marketing: false });

  useEffect(() => {
    const stored = localStorage.getItem(COOKIE_KEY);
    if (!stored) {
      // Show after 1 second
      const t = setTimeout(() => setVisible(true), 1000);
      return () => clearTimeout(t);
    }
    // Permite reabrir el banner desde otros sitios (ej. footer "Gestionar cookies")
    const reopen = () => {
      try {
        const prev = JSON.parse(localStorage.getItem(COOKIE_KEY) || '{}');
        if (prev?.prefs) setPrefs(prev.prefs);
      } catch {}
      setShowCustom(true);
      setVisible(true);
    };
    window.addEventListener('bn:open-cookie-settings', reopen);
    return () => window.removeEventListener('bn:open-cookie-settings', reopen);
  }, []);

  const save = (state: ConsentState, customPrefs?: Prefs) => {
    localStorage.setItem(COOKIE_KEY, JSON.stringify({ state, prefs: customPrefs || prefs, date: new Date().toISOString() }));
    setVisible(false);
    // Avisa a otros componentes (ej. botón de donación) que el banner ya no ocupa el borde inferior.
    window.dispatchEvent(new Event('bn:cookie-consent'));
  };

  if (!visible) return null;

  // Franja a todo el ancho, no tarjeta flotante: una tarjeta encima del
  // contenido tapa lo que hay debajo (en escritorio se comía el menú) y se lee
  // como un aviso aparte. Una franja de página se entiende de un vistazo y
  // deja ver lo que tapa en cuanto se contesta.
  return (
    <div className="fixed bottom-0 left-0 right-0 z-[100]">
      <div className="bg-gray-950 border-t border-pink-500/30 shadow-2xl shadow-black/50 overflow-y-auto max-h-[65vh]">
        <div className="mx-auto max-w-5xl">

        {!showCustom ? (
          /* Franja baja en vez de tarjetón: antes ocupaba el 40% de la primera
             pantalla en móvil, que es lo primero que ve quien llega. Las tres
             acciones siguen al mismo nivel — rechazar tiene que costar lo mismo
             que aceptar, eso lo pide el RGPD, no el diseño. */
          <div className="px-4 py-3 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
            <Cookie className="w-5 h-5 text-pink-400 flex-shrink-0 hidden sm:block" aria-hidden="true" />

            <p className="text-gray-300 text-xs sm:text-sm leading-snug flex-1 min-w-0">
              <span className="font-bold text-white">Usamos cookies</span>{' '}
              para que la web funcione, medir el uso y mostrarte lo que te interesa.{' '}
              <a href="/legal/cookies" className="text-pink-400 hover:text-pink-300 underline underline-offset-2">Más información</a>
            </p>

            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={() => save('accepted', { analytics: true, marketing: true })}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-brand text-white font-bold text-sm min-h-[44px] px-4 rounded-xl hover:opacity-90 transition-opacity"
              >
                <Check className="w-4 h-4" aria-hidden="true" /> Aceptar
              </button>
              <button
                onClick={() => save('rejected', { analytics: false, marketing: false })}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 border border-gray-700 text-gray-300 text-sm font-bold min-h-[44px] px-4 rounded-xl hover:bg-gray-800 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" /> Rechazar
              </button>
              <button
                onClick={() => setShowCustom(true)}
                className="flex items-center justify-center gap-1.5 border border-gray-700 text-gray-300 text-sm font-bold min-h-[44px] px-4 rounded-xl hover:bg-gray-800 transition-colors"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Ajustes</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-white text-sm">Gestionar preferencias</h3>
              <button onClick={() => setShowCustom(false)} className="text-gray-500 hover:text-gray-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 mb-4">
              {/* Técnicas */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-white text-xs font-bold">Necesarias</p>
                  <p className="text-gray-500 text-xs">Sesión, carrito, preferencias. Siempre activas.</p>
                </div>
                <div className="w-9 h-5 bg-green-600 rounded-full flex items-center justify-end px-0.5 flex-shrink-0 mt-0.5">
                  <div className="w-4 h-4 bg-white rounded-full" />
                </div>
              </div>

              {/* Análisis */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-white text-xs font-bold">Análisis</p>
                  <p className="text-gray-500 text-xs">Nos ayudan a mejorar la plataforma (anónimas).</p>
                </div>
                <button
                  onClick={() => setPrefs(p => ({ ...p, analytics: !p.analytics }))}
                  aria-pressed={prefs.analytics}
                  aria-label="Cookies de análisis"
                  className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-all flex-shrink-0 mt-0.5 box-content py-3 -my-2.5 bg-clip-content ${prefs.analytics ? 'bg-pink-500 justify-end' : 'bg-gray-700 justify-start'}`}
                >
                  <div className="w-4 h-4 bg-white rounded-full" />
                </button>
              </div>

              {/* Marketing */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-white text-xs font-bold">Marketing</p>
                  <p className="text-gray-500 text-xs">Anuncios relevantes en otras plataformas.</p>
                </div>
                <button
                  onClick={() => setPrefs(p => ({ ...p, marketing: !p.marketing }))}
                  aria-pressed={prefs.marketing}
                  aria-label="Cookies de marketing"
                  className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-all flex-shrink-0 mt-0.5 box-content py-3 -my-2.5 bg-clip-content ${prefs.marketing ? 'bg-pink-500 justify-end' : 'bg-gray-700 justify-start'}`}
                >
                  <div className="w-4 h-4 bg-white rounded-full" />
                </button>
              </div>
            </div>

            <button
              onClick={() => save('custom')}
              className="w-full bg-brand-orange text-white font-bold text-sm py-2.5 rounded-xl"
            >
              Guardar preferencias
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export default CookieBanner;

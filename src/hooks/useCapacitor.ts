import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Single source of truth is src/lib/plataforma.ts. These two are kept as
// re-exports so existing imports don't break; two copies of the same check
// would drift apart at the first edit.
import { esAppNativa, plataforma } from '../lib/plataforma';

export const isNative = esAppNativa;
export const getPlatform = plataforma;

/**
 * Call this once in App.tsx — handles:
 * - Android hardware back button
 * - StatusBar color
 * - SplashScreen hide
 */
export function useCapacitorApp() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isNative()) return;

    let App: any, StatusBar: any, SplashScreen: any;

    const setup = async () => {
      try {
        // Dynamic imports — only load if on native platform
        [{ App }, { StatusBar }, { SplashScreen }] = await Promise.all([
          import('@capacitor/app'),
          import('@capacitor/status-bar'),
          import('@capacitor/splash-screen'),
        ]);

        // Brand pink from src/index.css (--brand). It said #FF6B35 — an orange,
        // a THIRD different value, and from the same legacy orange family that
        // was already painting the emails the wrong colour.
        await StatusBar.setBackgroundColor({ color: '#E5127D' });
        await StatusBar.setStyle({ style: 'LIGHT' });

        // Hide splash after app is ready
        await SplashScreen.hide({ fadeOutDuration: 300 });

        // Handle Android back button
        App.addListener('backButton', ({ canGoBack }: { canGoBack: boolean }) => {
          if (canGoBack) {
            navigate(-1);
          } else {
            // At root — ask to exit (optional: could show confirm dialog)
            App.exitApp();
          }
        });

        // Handle app state changes (foreground/background)
        App.addListener('appStateChange', ({ isActive }: { isActive: boolean }) => {
          if (isActive) {
            // App came to foreground — could refresh data here
            console.log('[Capacitor] App resumed');
          }
        });

      } catch (err) {
        console.warn('[Capacitor] Plugin setup error:', err);
      }
    };

    setup();

    return () => {
      App?.removeAllListeners?.();
    };
  }, []);
}

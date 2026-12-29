/**
 * Where the app is running. Single source of truth: `useCapacitor` re-exports
 * from here instead of keeping its own copy.
 *
 * WHY it lives in lib/ and not in hooks/: `businessPlans.ts` needs it too, and
 * a lib importing from hooks/ is backwards. These are plain functions, not
 * hooks, so they work anywhere.
 */
export const esAppNativa = (): boolean =>
  typeof window !== 'undefined' &&
  typeof (window as any).Capacitor !== 'undefined' &&
  (window as any).Capacitor.isNativePlatform?.() === true;

export const plataforma = (): 'android' | 'ios' | 'web' => {
  if (typeof window === 'undefined') return 'web';
  if (typeof (window as any).Capacitor === 'undefined') return 'web';
  return (window as any).Capacitor.getPlatform?.() ?? 'web';
};

/**
 * WHY purchases don't happen inside the Android app.
 *
 * Google's Payments policy regulates linking to payment from INSIDE the app;
 * granting access to something bought outside it is allowed. Every purchase
 * path here is a `window.location.href` to a Stripe or PayPal checkout, and
 * Capacitor states in its own declarations that "by default, all external URLs
 * are opened in the external browser (not the Web View)". So in the app the
 * payment leaves to the phone's browser and Stripe's `success_url` lands
 * THERE, not in the app: the user pays and is left outside, with no way back
 * and with the app unaware until it reloads. That second half is a plain
 * defect, independent of how the policy is read.
 *
 * So in the native app the purchase is not started and this text is shown. It
 * names the website but is NOT a tappable payment link, on purpose.
 */
export const AVISO_COMPRA_EN_WEB =
  'Las compras y suscripciones se gestionan desde tu cuenta en bailanow.com. '
  + 'Al entrar aquí con esa cuenta tendrás tu plan activo.';

/**
 * Hide the native splash screen once React has actually painted.
 *
 * WHY: `capacitor.config.ts` has `launchAutoHide: true` with
 * `launchShowDuration: 2500`, and NOBODY called `SplashScreen.hide()` — the only
 * call lived in `useCapacitorApp`, which nothing imports. So the splash came
 * down at 2500 ms no matter what: too early on a slow phone (white screen
 * between splash and first paint) and too late on a fast one (1,5 s of staring
 * at a static image that was already done).
 *
 * WHY `launchAutoHide` is deliberately LEFT ON: it is the safety net. If this
 * import fails, or the plugin is missing, or React throws before mounting, the
 * splash still disappears on its own. Turning it off and relying on this call
 * would turn a cosmetic problem into a frozen app, which is far worse.
 *
 * WHY two `requestAnimationFrame`: a `useEffect` fires after React commits the
 * DOM but before the browser has painted it. Hiding there shows a blank frame.
 * Two frames puts us safely after the first real paint.
 *
 * Does nothing on the web.
 */
export const ocultarSplashNativo = (): void => {
  if (!esAppNativa()) return;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      import('@capacitor/splash-screen')
        .then(({ SplashScreen }) => SplashScreen.hide({ fadeOutDuration: 250 }))
        .catch(() => { /* autoHide lo recoge a los 2500 ms */ });
    });
  });
};

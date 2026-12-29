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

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
 * So in the native app the purchase is not started and this text is shown.
 *
 * WHY the text no longer names the domain (30/12/2026). The first version read
 * "...se gestionan desde tu cuenta en bailanow.com", on the reasoning that
 * naming a site is not linking to it. Then the policy was read in full, and it
 * says more than "no linking": apps "cannot lead users to a payment method
 * other than Google Play's billing system", and it bans "in-app UI flows ...
 * that direct users from an app to a payment method other than Google Play
 * billing". Naming the domain sits inside that sentence.
 *
 * The trade is one-sided TODAY: `subscriptions` has 0 rows, so the conversion
 * lost by not saying where to go is zero, while a policy flag on a first
 * submission costs weeks — on a brand-new personal account that already needs
 * 12 testers over 14 days. Reverting is this one constant.
 *
 * If subscriptions are ever sold inside the app, this whole mechanism goes away
 * and Play Billing replaces it. Until then, less is safer.
 */
export const AVISO_COMPRA_EN_WEB =
  'Esta función no está disponible en la aplicación. '
  + 'Si ya tienes un plan activo, al entrar con tu cuenta lo tendrás aquí.';

/**
 * DO NOT hide the splash from JavaScript. This is deliberate, and it is the
 * result of a measurement, not an opinion.
 *
 * It was tried: on 29/12/2026 this function called `SplashScreen.hide()` from a
 * mount effect, after two `requestAnimationFrame`s, reasoning that
 * `launchAutoHide`'s fixed 2500 ms was both too long on a fast phone and too
 * short on a slow one. The emulator test (`android-arranca.yml`) caught the
 * regression:
 *
 *   before:  1 s and 4 s -> 86-88 tones, splash visible
 *   after:   1 s and 4 s -> 8 tones, 0 brand pixels: a WHITE screen
 *
 * React's first paint is the empty shell, not content. The bundle is local so it
 * paints almost immediately — meaning the splash vanished in a few hundred ms
 * and the user was left staring at a blank white app for seconds. That is worse
 * than the 2500 ms it was meant to improve.
 *
 * Hiding it properly means waiting for real content, not for the first frame,
 * and that is an app-wide decision about what "ready" means — not something to
 * bolt onto a mount effect. Until then `launchAutoHide: true` in
 * `capacitor.config.ts` is what takes the splash down, and it is the safe
 * default: it cannot leave the app frozen behind a splash that never lifts.
 *
 * The white shell during those first seconds is a REAL and SEPARATE issue — the
 * splash was merely covering it. Fixing that is what would make the startup feel
 * fast; hiding the splash sooner only exposes it.
 */

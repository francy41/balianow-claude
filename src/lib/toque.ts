import { esAppNativa } from './plataforma';

/**
 * Respuesta fisica al tocar: vibracion corta en la app y un sonido para los
 * avisos. Es lo que separa una web metida en un APK de algo que se siente como
 * una app: el dedo recibe respuesta antes de que la pantalla cambie.
 *
 * Tres decisiones que no se deducen leyendo esto:
 *
 * - **`@capacitor/haptics` ya estaba instalado y no lo usaba nadie**, igual que
 *   paso con `useCapacitor` y el avatar VRM. El permiso VIBRATE ya viaja dentro
 *   del APK porque lo mete ese plugin, asi que esto **no pide ningun permiso
 *   nuevo** ni cambia la declaracion de Seguridad de Datos de Play.
 * - **Se carga en diferido** (`import()` dentro de la funcion). Importarlo
 *   arriba mete el plugin en el paquete principal, que es justo el peso que se
 *   acaba de quitar de la portada con Leaflet.
 * - **En la web no hace nada a proposito.** `navigator.vibrate` existe en
 *   Chrome de Android, pero vibrar una pestaña del navegador sin que nadie lo
 *   espere es molesto, y en iOS no existe. La vibracion es de la app.
 *
 * Quien no quiera animaciones tampoco quiere sacudidas: todo esto se calla con
 * `prefers-reduced-motion: reduce`.
 */

function sinMovimiento(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type Intensidad = 'ligero' | 'medio' | 'fuerte' | 'aviso' | 'error';

export async function vibrar(intensidad: Intensidad = 'ligero'): Promise<void> {
  if (!esAppNativa() || sinMovimiento()) return;
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
    if (intensidad === 'aviso') return void Haptics.notification({ type: NotificationType.Success });
    if (intensidad === 'error') return void Haptics.notification({ type: NotificationType.Error });
    const estilo = intensidad === 'fuerte' ? ImpactStyle.Heavy
                 : intensidad === 'medio'  ? ImpactStyle.Medium
                 : ImpactStyle.Light;
    await Haptics.impact({ style: estilo });
  } catch {
    /* El plugin puede no estar disponible; no es motivo para romper un toque. */
  }
}

/**
 * Sonido corto para un aviso que llega con la app abierta. Se sintetiza con la
 * Web Audio API en vez de cargar un fichero: son dos notas, pesaria mas la
 * peticion que el sonido, y un MP3 mas es otra cosa que se puede quedar sin
 * desplegar.
 *
 * El navegador **bloquea el audio hasta que la persona ha interactuado** con la
 * pagina. Por eso esto no puede fallar ruidosamente: si el contexto esta
 * suspendido, no suena y ya.
 */
let ctxAudio: AudioContext | null = null;

export function sonarAviso(): void {
  if (typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    ctxAudio = ctxAudio || new AC();
    if (ctxAudio.state === 'suspended') { void ctxAudio.resume(); }
    const ahora = ctxAudio.currentTime;
    // Dos notas ascendentes, cortas: se reconoce sin resultar una alarma.
    [[880, 0], [1174.7, 0.09]].forEach(([hz, retardo]) => {
      const osc = ctxAudio!.createOscillator();
      const vol = ctxAudio!.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      vol.gain.setValueAtTime(0.0001, ahora + retardo);
      vol.gain.exponentialRampToValueAtTime(0.12, ahora + retardo + 0.012);
      vol.gain.exponentialRampToValueAtTime(0.0001, ahora + retardo + 0.16);
      osc.connect(vol).connect(ctxAudio!.destination);
      osc.start(ahora + retardo);
      osc.stop(ahora + retardo + 0.18);
    });
  } catch {
    /* Sin audio disponible el aviso sigue viendose; no se insiste. */
  }
}

/** Aviso completo: vibra y suena. Lo usa la campana al llegar algo nuevo. */
export function avisar(): void {
  void vibrar('aviso');
  sonarAviso();
}

import React, { useEffect, useRef, useState } from 'react';
import { esAppNativa } from '../lib/plataforma';

/**
 * Pantalla de bienvenida animada.
 *
 * POR QUÉ VA POR CAPAS Y NO ES LA IMAGEN ENTERA. La pantalla nativa de Android
 * (`assets/splash.png`) es un PNG y un PNG no se puede animar. Para que el
 * logotipo tenga entrada, la foto respire y la barra avance de verdad, cada
 * pieza tiene que ser un elemento aparte. Las piezas son las MISMAS del diseño
 * oficial: la foto sale recortada de él (`public/splash/fondo.webp`, cortada
 * justo encima del logotipo, en y=470) y el logotipo es el emblema real
 * (`public/logo-emblema.png`). No se sustituye nada por dibujos genéricos.
 *
 * LAS DOS PANTALLAS SE RELEVAN, no se suman: en cuanto esta ha pintado, se le
 * pide a Android que retire la suya. Si esa llamada falla o el plugin no está,
 * `launchAutoHide` la retira igual a los 2,5 s — por eso NO se toca esa opción
 * de `capacitor.config.ts`. El peligro documentado es el contrario: dejar la
 * app congelada detrás de una pantalla que no se levanta.
 *
 * NO PUEDE QUEDARSE PUESTA. Además de su condición de salida normal hay un
 * tope duro: pasado ese tiempo se va, haya cargado lo que haya cargado.
 *
 * DÓNDE SE VE. Siempre en la app; en la web solo una vez por sesión del
 * navegador, porque tapar la portada en cada visita cuesta visitas y Google
 * renderiza con retraso. No lleva texto que importe para el posicionamiento:
 * el contenido real sigue en `#root` debajo.
 */

const MINIMO_MS = 900;    // por debajo de esto es un parpadeo, no una bienvenida
const TOPE_MS   = 3500;   // red de seguridad: nunca se queda puesta
const SALIDA_MS = 420;
const CLAVE_SESION = 'bailanow-bienvenida-vista';

function debeVerse(): boolean {
  if (typeof window === 'undefined') return false;
  if (esAppNativa()) return true;
  try {
    if (sessionStorage.getItem(CLAVE_SESION)) return false;
    sessionStorage.setItem(CLAVE_SESION, '1');
    return true;
  } catch {
    return false;   // navegación privada con almacenamiento cerrado: no insistir
  }
}

const SplashBienvenida: React.FC = () => {
  // El estado inicial se calcula UNA vez. Si se leyera en cada render, el
  // `sessionStorage.setItem` de arriba se ejecutaría de más.
  const [visible, setVisible] = useState<boolean>(debeVerse);
  const [saliendo, setSaliendo] = useState(false);
  const montado = useRef(Date.now());
  // El guardia va en un ref y NO en las dependencias del efecto. Con
  // `saliendo` en las dependencias, ponerlo a true reiniciaba el efecto: la
  // limpieza borraba el temporizador que desmonta la pantalla y la pasada
  // nueva salia antes por el propio guardia. Resultado: la bienvenida se
  // quedaba en el DOM para siempre. Lo vio una prueba, no leer el codigo.
  const saliendoRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    let vivo = true;
    const temporizadores: number[] = [];

    // Relevo: Android retira la suya en cuanto esta está pintada. Un frame de
    // margen para que no haya un hueco entre las dos.
    requestAnimationFrame(() => {
      requestAnimationFrame(async () => {
        if (!vivo || !esAppNativa()) return;
        try {
          const { SplashScreen } = await import('@capacitor/splash-screen');
          await SplashScreen.hide({ fadeOutDuration: 250 });
        } catch {
          // Sin plugin o sin permiso: `launchAutoHide` la quita igualmente.
        }
      });
    });

    const cerrar = () => {
      if (!vivo || saliendoRef.current) return;
      saliendoRef.current = true;
      setSaliendo(true);
      temporizadores.push(window.setTimeout(() => { if (vivo) setVisible(false); }, SALIDA_MS));
    };

    const restante = Math.max(0, MINIMO_MS - (Date.now() - montado.current));
    temporizadores.push(window.setTimeout(cerrar, restante));
    temporizadores.push(window.setTimeout(cerrar, TOPE_MS));   // tope duro

    return () => { vivo = false; temporizadores.forEach(clearTimeout); };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`bn-splash ${saliendo ? 'bn-splash--fuera' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Abriendo BailaNow"
    >
      <div className="bn-splash__foto" aria-hidden />
      <div className="bn-splash__velo" aria-hidden />

      <div className="bn-splash__centro">
        <div className="bn-splash__logo">
          <img src="/logo-emblema.png" alt="" aria-hidden width={224} height={224} />
          <span className="bn-splash__brillo" aria-hidden />
        </div>
        <p className="bn-splash__marca">BailaNow</p>
        <p className="bn-splash__lema">Conecta · Aprende · Baila</p>
        <div className="bn-splash__barra" aria-hidden><span /></div>
      </div>

      <p className="bn-splash__pie">Tu app de baile en un solo lugar</p>
    </div>
  );
};

export default SplashBienvenida;

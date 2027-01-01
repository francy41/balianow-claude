import React, { useState } from 'react';
import { Users, Download, Check, AlertCircle, Copy } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { vibrar } from '../lib/toque';

const GRUPO = 'https://groups.google.com/g/bailanow-testers';
const PLAY  = 'https://play.google.com/apps/testing/com.bailanow.app';

/**
 * Una sola URL que repartir para entrar en la prueba cerrada de Play.
 *
 * Por que existe esta pagina: Google autoriza la prueba cerrada **por cuenta**,
 * asi que quien quiera instalar tiene que estar en la lista. Antes eso obligaba
 * a la propietaria a recoger correos y meterlos a mano uno a uno. Con el grupo
 * publico ya se apunta cada cual, pero seguian siendo DOS enlaces que mandar y
 * un orden que explicar en cada mensaje. Aqui se manda uno y la pagina lo
 * cuenta.
 *
 * El paso de unirse al grupo NO se puede quitar mientras la prueba sea cerrada.
 * El enlace unico de instalacion directa existe —es la **prueba abierta**— pero
 * Play solo lo habilita despues de conceder produccion, y para eso hacen falta
 * los 12 testers durante 14 dias. O sea que es el final de esto, no un atajo.
 *
 * Va `noindex`: es una pagina de reclutamiento temporal, no catalogo. No esta
 * en el sitemap ni se prerenderiza por el mismo motivo.
 */
const ProbarAppPage: React.FC = () => {
  useSeo({
    title: 'Prueba BailaNow antes que nadie',
    description: 'Únete a la prueba de la app de BailaNow: dos pasos y la tienes en tu móvil.',
    path: '/probar',
    noindex: true,
  });

  const [copiado, setCopiado] = useState(false);

  const copiarEnlace = async () => {
    void vibrar('medio');
    try {
      await navigator.clipboard.writeText('https://www.bailanow.com/probar');
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* Sin permiso de portapapeles no se insiste: la URL esta en la barra. */
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-12">
      <header className="text-center mb-8">
        <p className="text-xs font-black tracking-[0.2em] text-accent mb-3">PRUEBA PRIVADA</p>
        <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight mb-3">
          Prueba BailaNow<br />antes que nadie
        </h1>
        <p className="text-ink-secondary text-sm sm:text-base">
          Locales, eventos, artistas y clases de baile latino. Son dos pasos y la tienes
          en el móvil.
        </p>
      </header>

      {/* El aviso va ARRIBA, no al final: el fallo numero uno es unirse con una
          cuenta y tener otra puesta en Play Store, y leerlo despues de haberlo
          hecho mal no sirve de nada. */}
      <div className="flex gap-3 items-start rounded-2xl border border-amber-300/60 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-4 mb-6">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-amber-900 dark:text-amber-200">
          Usa <strong>la misma cuenta de Gmail</strong> en los dos pasos: la que tengas
          puesta en Google Play. Si no coinciden, la descarga no aparece.
        </p>
      </div>

      <ol className="space-y-4">
        <li className="rounded-3xl border border-hairline/20 bg-surface-elevated p-5">
          <div className="flex items-center gap-3 mb-2">
            <span className="w-8 h-8 rounded-full bg-brand text-white font-black grid place-items-center flex-shrink-0">1</span>
            <h2 className="font-display font-black text-lg">Únete al grupo</h2>
          </div>
          <p className="text-sm text-ink-secondary mb-4">
            Es lo que autoriza tu cuenta. Dale a <strong>«Unirse al grupo»</strong> y vuelve aquí.
          </p>
          <a href={GRUPO} target="_blank" rel="noopener noreferrer"
            onClick={() => void vibrar('medio')}
            className="w-full min-h-[3.25rem] rounded-2xl bg-brand text-white font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform">
            <Users className="w-5 h-5" />
            Unirme al grupo
          </a>
        </li>

        <li className="rounded-3xl border border-hairline/20 bg-surface-elevated p-5">
          <div className="flex items-center gap-3 mb-2">
            <span className="w-8 h-8 rounded-full bg-brand text-white font-black grid place-items-center flex-shrink-0">2</span>
            <h2 className="font-display font-black text-lg">Descarga la app</h2>
          </div>
          <p className="text-sm text-ink-secondary mb-4">
            Pulsa <strong>«Conviértete en probador»</strong> y luego el enlace de Google Play.
            Si sale «no disponible», espera unos minutos y vuelve a entrar: el permiso
            tarda un poco en llegar.
          </p>
          <a href={PLAY} target="_blank" rel="noopener noreferrer"
            onClick={() => void vibrar('medio')}
            className="w-full min-h-[3.25rem] rounded-2xl bg-brand text-white font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform">
            <Download className="w-5 h-5" />
            Descargar en Google Play
          </a>
        </li>
      </ol>

      <div className="mt-8 rounded-3xl bg-surface-elevated-2 p-5 text-sm text-ink-secondary space-y-2">
        <p className="font-bold text-ink">Lo que te pido a cambio</p>
        <p>
          Que la tengas instalada unos días y me cuentes qué no te cuadra: lo que no se
          entienda, lo que falle, lo que echas en falta. Eso es literalmente lo que
          Google pide para dejarme publicarla.
        </p>
        <p>Es gratis, y la desinstalas cuando quieras.</p>
      </div>

      <button onClick={copiarEnlace}
        className="mt-6 w-full min-h-11 rounded-2xl border border-hairline/30 text-sm font-bold text-ink-secondary flex items-center justify-center gap-2 active:scale-95 transition-transform">
        {copiado ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
        {copiado ? '¡Copiado!' : 'Copiar este enlace para pasarlo'}
      </button>
    </div>
  );
};

export default ProbarAppPage;

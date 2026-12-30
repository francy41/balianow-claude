import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, PartyPopper } from 'lucide-react';
import { matchesParaPantalla, type MatchPantalla } from '../lib/matchPuntos';
import { supabase } from '../lib/supabase';

// Pantalla para proyectar en el local. El DJ la ve y anuncia el match.
//
// Por defecto NO sale ninguna identidad. Un nombre en una pantalla de
// discoteca puede delatar a quien ha venido acompañado, o sacar del armario a
// quien no quería anunciarlo. El nombre solo aparece si las DOS personas han
// pulsado "que se vea" desde su móvil, y aun así se va solo a los 30 s.
// El aplauso funciona igual de bien sin nombres.

interface Tarjeta extends MatchPantalla {
  visto: number;
}

export default function PantallaLocalPage() {
  const { venueId = '' } = useParams();
  const [nombreLocal, setNombreLocal] = useState('');
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [totalNoche, setTotalNoche] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const vistos = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!venueId) return;
    supabase
      .from('venues')
      .select('name')
      .eq('id', venueId)
      .maybeSingle()
      .then(({ data }) => setNombreLocal(data?.name ?? ''));
  }, [venueId]);

  useEffect(() => {
    if (!venueId) return;
    let vivo = true;

    const tick = async () => {
      try {
        const filas = await matchesParaPantalla(venueId);
        if (!vivo) return;
        setError(null);
        const nuevas = filas.filter((f) => !vistos.current.has(f.id));
        if (nuevas.length) {
          nuevas.forEach((f) => vistos.current.add(f.id));
          setTotalNoche((t) => t + nuevas.length);
          setTarjetas((prev) => [
            ...nuevas.map((f) => ({ ...f, visto: Date.now() })),
            ...prev,
          ].slice(0, 3));
        }
        // Una tarjeta retirada desde el móvil desaparece de la pantalla:
        // el botón de pánico tiene que funcionar de verdad.
        const vigentes = new Set(filas.map((f) => f.id));
        setTarjetas((prev) =>
          prev.filter((t) => vigentes.has(t.id) && Date.now() - t.visto < 30_000)
        );
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e.message : 'No se pudo leer la pantalla');
      }
    };

    tick();
    const id = window.setInterval(tick, 2500);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, [venueId]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-8">
        <div className="text-center max-w-lg">
          <p className="font-display font-black text-3xl text-white mb-3">Pantalla no disponible</p>
          <p className="text-ink-tertiary text-lg">{error}</p>
          <p className="text-gray-600 text-sm mt-6">
            Solo el local y su personal pueden abrir esta pantalla.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white overflow-hidden relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 0%, rgba(249,115,22,.35), transparent 70%), radial-gradient(50% 50% at 80% 100%, rgba(236,72,153,.25), transparent 70%)',
        }}
      />

      <header className="relative flex items-center justify-between px-10 pt-10">
        <div>
          <p className="font-display font-black text-4xl tracking-tight">
            Baila<span className="text-brand-orange">Now</span>
          </p>
          {nombreLocal && <p className="text-ink-tertiary text-xl mt-1">{nombreLocal}</p>}
        </div>
        <div className="text-right">
          <p className="font-display font-black text-6xl text-brand-orange leading-none">
            {totalNoche}
          </p>
          <p className="text-ink-tertiary text-lg uppercase tracking-widest">
            {totalNoche === 1 ? 'match esta noche' : 'matches esta noche'}
          </p>
        </div>
      </header>

      <main className="relative flex flex-col items-center justify-center" style={{ minHeight: '70vh' }}>
        {tarjetas.length === 0 ? (
          <div className="text-center px-8">
            <Heart className="w-24 h-24 mx-auto text-gray-800 mb-6" />
            <p className="font-display font-black text-5xl text-gray-700">
              Esta noche puede pasar
            </p>
            <p className="text-gray-600 text-2xl mt-4">
              Escanea el QR de la entrada y entra en BailaNow
            </p>
          </div>
        ) : (
          <div className="w-full px-10 space-y-6">
            {tarjetas.map((t, i) => (
              <div
                key={t.id}
                className={`rounded-3xl border border-brand-orange/40 bg-gradient-to-r from-brand-orange/20 to-pink-500/10 px-10 py-8 flex items-center gap-8 ${
                  i === 0 ? 'animate-pulse' : 'opacity-70'
                }`}
              >
                <PartyPopper className="w-20 h-20 text-brand-orange shrink-0" />
                <div className="min-w-0">
                  <p className="font-display font-black text-6xl leading-tight">
                    ¡NUEVO MATCH!
                  </p>
                  {t.anonimo ? (
                    <p className="text-gray-300 text-3xl mt-2">
                      Dos personas acaban de encontrarse
                    </p>
                  ) : (
                    <p className="text-brand-orange text-4xl font-bold mt-2 truncate">
                      {t.nombre_a} &amp; {t.nombre_b}
                    </p>
                  )}
                  <p className="text-ink-tertiary text-2xl mt-3">Un aplauso 👏</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <footer className="relative text-center pb-10 px-8">
        <p className="text-gray-600 text-base">
          Los nombres solo se muestran si las dos personas lo autorizan desde su móvil.
        </p>
      </footer>
    </div>
  );
}

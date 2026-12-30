import React, { useEffect, useState } from 'react';
import { Loader2, TrendingUp, Clock, Users, Euro } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Lo que ve el bailarín: cuántos minutos ha generado CADA vídeo suyo este mes
// y lo que cobró en los meses ya cerrados.
//
// El mes en curso se muestra SIN importe a propósito. El reparto es a prorrata:
// lo que vale un minuto depende de los minutos de todos los demás y de la
// facturación final del mes. Enseñar un euro "estimado" antes de cerrar sería
// prometer una cifra que va a cambiar.

interface PorVideo { id: string; title: string; minutos: number; espectadores: number; }
interface Historico {
  periodo: string; minutos: number; impresiones: number;
  importe_suscripciones: number; importe_anuncios: number;
  importe_total: number; estado: string; pagado_at: string | null;
}
interface Ingresos {
  monetizacion: string;
  mes_en_curso: { desde: string; minutos: number; impresiones: number; por_video: PorVideo[] };
  historico: Historico[];
  total_cobrado: number;
  total_pendiente: number;
}

const eur = (n: number) => `${Number(n || 0).toFixed(2)} €`;
const mes = (iso: string) => new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''))
  .toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

const TvIngresosPanel: React.FC = () => {
  const [data, setData] = useState<Ingresos | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelado = false;
    supabase.rpc('mis_ingresos_tv').then(({ data: d, error }) => {
      if (cancelado) return;
      if (!error && d) setData(d as Ingresos);
      setLoading(false);
    }, () => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, []);

  if (loading) return (
    <div className="card-white rounded-2xl p-5 mb-6 flex items-center justify-center">
      <Loader2 className="w-5 h-5 animate-spin text-fuchsia-500" />
    </div>
  );
  if (!data) return null;

  const { mes_en_curso: m, historico } = data;
  const conMinutos = (m.por_video || []).filter(v => v.minutos > 0);

  return (
    <div className="card-white rounded-2xl p-5 mb-6">
      <h2 className="font-bold text-gray-900 dark:text-white mb-1 flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-fuchsia-500" /> Tus ingresos
      </h2>
      <p className="text-xs text-gray-500 mb-4">
        El reparto se hace por minutos vistos por suscriptores. Se cierra a mes vencido.
      </p>

      {/* Totales cobrados / pendientes */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 p-3">
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-wide">Cobrado</p>
          <p className="font-display font-black text-xl text-emerald-700 dark:text-emerald-300">{eur(data.total_cobrado)}</p>
        </div>
        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 p-3">
          <p className="text-[11px] text-amber-700 dark:text-amber-400 font-bold uppercase tracking-wide">Pendiente de pago</p>
          <p className="font-display font-black text-xl text-amber-700 dark:text-amber-300">{eur(data.total_pendiente)}</p>
        </div>
      </div>

      {/* Mes en curso */}
      <div className="rounded-xl border border-gray-200 dark:border-white/10 p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <p className="font-bold text-sm text-gray-900 dark:text-white capitalize">{mes(m.desde)} · en curso</p>
          <span className="text-[11px] text-gray-500 flex items-center gap-1">
            <Clock className="w-3 h-3" /> {m.minutos} min
          </span>
        </div>

        {conMinutos.length === 0 ? (
          <p className="text-sm text-gray-500">
            Todavía no hay minutos vistos este mes.
            {data.monetizacion !== 'approved' && ' Para cobrar, solicita la monetización arriba.'}
          </p>
        ) : (
          <div className="space-y-2">
            {conMinutos.map(v => {
              const pct = m.minutos > 0 ? (v.minutos / m.minutos) * 100 : 0;
              return (
                <div key={v.id}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-gray-800 dark:text-gray-200">{v.title}</span>
                    <span className="flex-shrink-0 text-gray-500 text-xs flex items-center gap-2">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {v.espectadores}</span>
                      <span className="font-bold text-gray-700 dark:text-gray-300">{v.minutos} min</span>
                    </span>
                  </div>
                  <div className="h-1.5 bg-gray-100 dark:bg-white/10 rounded-full mt-1 overflow-hidden">
                    <div className="h-full bg-fuchsia-500 rounded-full" style={{ width: `${Math.min(pct, 100)}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-ink-tertiary pt-1">
              El importe de este mes se calcula cuando termine.
            </p>
          </div>
        )}
      </div>

      {/* Meses cerrados */}
      {historico.length > 0 && (
        <div>
          <p className="font-bold text-sm text-gray-900 dark:text-white mb-2 flex items-center gap-2">
            <Euro className="w-4 h-4 text-emerald-500" /> Meses cerrados
          </p>
          <div className="space-y-1.5">
            {historico.map(h => (
              <div key={h.periodo} className="flex items-center justify-between gap-3 text-sm rounded-lg bg-gray-50 dark:bg-white/[0.04] px-3 py-2">
                <span className="capitalize text-gray-700 dark:text-gray-300">{mes(h.periodo)}</span>
                <span className="text-xs text-gray-500">{h.minutos} min</span>
                <span className="font-bold text-gray-900 dark:text-white">{eur(h.importe_total)}</span>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                  h.estado === 'pagado'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                    : 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'}`}>
                  {h.estado}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TvIngresosPanel;

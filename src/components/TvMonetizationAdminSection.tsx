import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Loader2, Check, X, DollarSign, Shield, BarChart3, Save, Calculator, Lock, Clock } from 'lucide-react';

type Tab = 'solicitudes' | 'config' | 'reparto' | 'cierre';

// Fila del reparto mensual, tal como la devuelven calcular_reparto_tv (previo)
// y reparto_cerrado_tv (ya congelado).
interface FilaReparto {
  creator_id: string; nombre: string; minutos: number; impresiones: number;
  importe_suscripciones: number; importe_anuncios: number; importe_total: number;
  estado?: string; pagado_at?: string | null; payout_id?: string;
}
interface Reparto {
  periodo: string; cerrado: boolean;
  pool_suscripciones: number; pool_anuncios: number; creator_percent: number;
  total_minutos: number; total_impresiones: number;
  bolsa_creadores_suscripciones?: number; bolsa_creadores_anuncios?: number;
  creadores: FilaReparto[];
}

// Por defecto, el último mes YA terminado: un mes en curso no se puede cerrar.
const mesAnterior = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
interface AppRow { user_id: string; status: string; channel_name: string | null; payout_method: string | null; payout_details: string | null; motivation: string | null; applied_at: string; }
interface Config { platform_percent: number; creator_percent: number; }
interface Report { platform_percent: number; creator_percent: number; total_impressions: number; creators: { creator_id: string; name: string; impressions: number }[]; }

const eur = (n: number) => `€${(Number(n) || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const TvMonetizationAdminSection: React.FC<{ addToast: (t: any) => void }> = ({ addToast }) => {
  const [tab, setTab] = useState<Tab>('solicitudes');
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [config, setConfig] = useState<Config>({ platform_percent: 40, creator_percent: 60 });
  const [report, setReport] = useState<Report | null>(null);
  const [pool, setPool] = useState('');
  const [plat, setPlat] = useState('40');
  const [crea, setCrea] = useState('60');

  // Cierre mensual
  const [mesCierre, setMesCierre] = useState(mesAnterior());
  const [poolSubs, setPoolSubs] = useState('');
  const [poolAds, setPoolAds] = useState('');
  const [reparto, setReparto] = useState<Reparto | null>(null);
  const [calculando, setCalculando] = useState(false);
  const [cerrando, setCerrando] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [a, c, r] = await Promise.all([
      supabase.from('creator_monetization').select('*').order('applied_at', { ascending: false }),
      supabase.from('tv_revenue_config').select('*').eq('id', 1).maybeSingle(),
      supabase.rpc('tv_monetization_report'),
    ]);
    setApps((a.data as AppRow[]) || []);
    if (c.data) { setConfig(c.data as Config); setPlat(String((c.data as Config).platform_percent)); setCrea(String((c.data as Config).creator_percent)); }
    setReport((r.data as Report) || null);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const review = async (a: AppRow, status: 'approved' | 'rejected') => {
    const { error } = await supabase.from('creator_monetization').update({ status, reviewed_at: new Date().toISOString() }).eq('user_id', a.user_id);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: status === 'approved' ? 'Creador aprobado para monetizar ✔️' : 'Solicitud rechazada', type: 'success' }); load();
  };

  const saveConfig = async () => {
    const p = parseFloat(plat) || 0, cr = parseFloat(crea) || 0;
    const { error } = await supabase.from('tv_revenue_config').update({ platform_percent: p, creator_percent: cr, updated_at: new Date().toISOString() }).eq('id', 1);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: 'Reparto guardado', type: 'success' }); load();
  };

  // ── Cierre mensual ───────────────────────────────────────────────
  // Primero se mira si el mes ya está cerrado: si lo está, se enseñan las
  // cifras congeladas, no un cálculo nuevo que daría otro número.
  const cargarMes = useCallback(async (ym: string) => {
    const periodo = `${ym}-01`;
    setCalculando(true);
    const { data: cerrado } = await supabase.rpc('reparto_cerrado_tv', { p_periodo: periodo });
    if (cerrado) { setReparto(cerrado as Reparto); setCalculando(false); return; }
    const { data, error } = await supabase.rpc('calcular_reparto_tv', {
      p_periodo: periodo,
      p_pool_suscripciones: parseFloat(poolSubs) || 0,
      p_pool_anuncios: parseFloat(poolAds) || 0,
    });
    setCalculando(false);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    setReparto((data as Reparto) || null);
  }, [poolSubs, poolAds, addToast]);

  useEffect(() => { if (tab === 'cierre') cargarMes(mesCierre); }, [tab, mesCierre]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrarMes = async () => {
    const subs = parseFloat(poolSubs) || 0;
    const ads = parseFloat(poolAds) || 0;
    if (subs <= 0 && ads <= 0) { addToast({ message: 'Indica los ingresos del mes antes de cerrar', type: 'error' }); return; }
    if (!window.confirm(
      `Vas a cerrar ${mesCierre} con ${eur(subs)} de suscripciones y ${eur(ads)} de anuncios.\n\n` +
      'Las cifras quedan CONGELADAS y no se pueden recalcular. ¿Continuar?'
    )) return;
    setCerrando(true);
    const { data, error } = await supabase.rpc('cerrar_periodo_tv', {
      p_periodo: `${mesCierre}-01`, p_pool_suscripciones: subs, p_pool_anuncios: ads,
    });
    setCerrando(false);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    setReparto((data as Reparto) || null);
    addToast({ message: `Mes ${mesCierre} cerrado`, type: 'success' });
  };

  const marcarPagado = async (fila: FilaReparto) => {
    if (!fila.payout_id) return;
    const ref = window.prompt(`Referencia del pago a ${fila.nombre} (${eur(fila.importe_total)}):`, '');
    if (ref === null) return;
    const { error } = await supabase.rpc('marcar_pago_tv', { p_payout_id: fila.payout_id, p_referencia: ref || null });
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: 'Pago registrado', type: 'success' });
    cargarMes(mesCierre);
  };

  const pending = apps.filter(a => a.status === 'pending');
  const creatorPool = (parseFloat(pool) || 0) * (report?.creator_percent ?? config.creator_percent) / 100;
  const platformCut = (parseFloat(pool) || 0) * (report?.platform_percent ?? config.platform_percent) / 100;

  if (loading) return <div className="py-24 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-brand-orange" /></div>;

  const TABS: [Tab, string][] = [['solicitudes', `Solicitudes${pending.length ? ` (${pending.length})` : ''}`], ['config', 'Reparto %'], ['reparto', 'Informe de pagos'], ['cierre', 'Cierre mensual']];

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display font-black text-2xl text-gray-900 dark:text-white">Monetización de BailaNow TV</h2>
        <p className="text-gray-500 text-sm">Modelo YouTube: la plataforma se queda un {config.platform_percent}% y el {config.creator_percent}% se reparte entre los creadores aprobados.</p>
      </div>

      <div className="flex gap-1.5 mb-5">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`inline-flex items-center gap-1.5 text-sm font-bold px-3.5 py-2 rounded-xl ${tab === id ? 'bg-brand-orange text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
            {id === 'solicitudes' ? <DollarSign className="w-4 h-4" /> : id === 'config' ? <Shield className="w-4 h-4" /> : id === 'cierre' ? <Calculator className="w-4 h-4" /> : <BarChart3 className="w-4 h-4" />} {label}
          </button>
        ))}
      </div>

      {tab === 'solicitudes' && (
        apps.length === 0 ? <p className="text-ink-tertiary text-sm py-10 text-center">Aún no hay solicitudes de monetización.</p> : (
          <div className="space-y-3">
            {apps.map(a => (
              <div key={a.user_id} className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-gray-900 dark:text-white">{a.channel_name || a.user_id.slice(0, 8)}</p>
                  <p className="text-sm text-gray-500">{a.payout_method} · {a.payout_details || '—'}</p>
                  {a.motivation && <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 italic">"{a.motivation}"</p>}
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  {a.status === 'pending' ? (
                    <>
                      <button onClick={() => review(a, 'approved')} className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-500 text-white rounded-lg px-3 py-1.5"><Check className="w-3.5 h-3.5" /> Aprobar</button>
                      <button onClick={() => review(a, 'rejected')} className="inline-flex items-center gap-1 text-xs font-bold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg px-3 py-1.5"><X className="w-3.5 h-3.5" /> Rechazar</button>
                    </>
                  ) : <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${a.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>{a.status === 'approved' ? 'Aprobado' : 'Rechazado'}</span>}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'config' && (
        <div className="max-w-md rounded-2xl border border-gray-200 dark:border-gray-700 p-5 bg-white dark:bg-gray-800/50">
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">Define cómo se reparten los ingresos por anuncios de TV. Deben sumar 100%.</p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-bold text-gray-500">Plataforma %</label><input value={plat} onChange={e => setPlat(e.target.value)} type="number" className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-bold text-gray-500">Creadores %</label><input value={crea} onChange={e => setCrea(e.target.value)} type="number" className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" /></div>
          </div>
          {(parseFloat(plat) || 0) + (parseFloat(crea) || 0) !== 100 && <p className="text-amber-600 text-xs mt-2">⚠️ Ahora suman {(parseFloat(plat) || 0) + (parseFloat(crea) || 0)}%, deberían sumar 100%.</p>}
          <button onClick={saveConfig} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold bg-brand-orange text-white rounded-lg px-4 py-2"><Save className="w-4 h-4" /> Guardar reparto</button>
        </div>
      )}

      {tab === 'reparto' && (
        <div>
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 mb-4">
            <label className="text-sm font-bold text-gray-700 dark:text-gray-200">Ingresos totales por anuncios del periodo (€)</label>
            <input value={pool} onChange={e => setPool(e.target.value)} type="number" placeholder="Ej. 1000" className="w-full mt-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
            {parseFloat(pool) > 0 && (
              <div className="flex gap-4 mt-3 text-sm">
                <span className="text-gray-500">Plataforma: <b className="text-gray-900 dark:text-white">{eur(platformCut)}</b></span>
                <span className="text-gray-500">A repartir a creadores: <b className="text-emerald-600">{eur(creatorPool)}</b></span>
              </div>
            )}
          </div>
          <p className="text-sm text-gray-500 mb-2">Reparto por impresiones ({report?.total_impressions || 0} impresiones de creadores aprobados):</p>
          {!report || report.creators.length === 0 ? (
            <p className="text-ink-tertiary text-sm">Aún no hay impresiones de creadores aprobados.</p>
          ) : (
            <div className="rounded-2xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700 overflow-hidden">
              {report.creators.map(c => {
                const share = report.total_impressions ? (c.impressions / report.total_impressions) : 0;
                return (
                  <div key={c.creator_id} className="flex items-center justify-between p-3.5 bg-white dark:bg-gray-800/40">
                    <div>
                      <p className="font-bold text-gray-900 dark:text-white text-sm">{c.name}</p>
                      <p className="text-ink-tertiary text-xs">{c.impressions} impresiones · {(share * 100).toFixed(1)}%</p>
                    </div>
                    <span className="font-black text-emerald-600">{eur(creatorPool * share)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'cierre' && (
        <div>
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 mb-4">
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
              El reparto de suscripciones va <b>a prorrata por minutos vistos</b> por suscriptores;
              el de anuncios, por impresiones. Cerrar un mes <b>congela</b> las cifras: a partir de
              ahí ya no cambian aunque entren datos tardíos.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-500">Mes</label>
                <input type="month" value={mesCierre} max={mesAnterior()} onChange={e => setMesCierre(e.target.value)}
                  className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500">Ingresos suscripciones (€)</label>
                <input type="number" value={poolSubs} onChange={e => setPoolSubs(e.target.value)} placeholder="Ej. 1400"
                  disabled={!!reparto?.cerrado}
                  className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm disabled:opacity-50" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500">Ingresos anuncios (€)</label>
                <input type="number" value={poolAds} onChange={e => setPoolAds(e.target.value)} placeholder="Ej. 120"
                  disabled={!!reparto?.cerrado}
                  className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm disabled:opacity-50" />
              </div>
            </div>

            {!reparto?.cerrado && (
              <div className="flex flex-wrap gap-2 mt-4">
                <button onClick={() => cargarMes(mesCierre)} disabled={calculando}
                  className="inline-flex items-center gap-1.5 text-sm font-bold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg px-4 py-2 disabled:opacity-50">
                  {calculando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />} Calcular
                </button>
                <button onClick={cerrarMes} disabled={cerrando || calculando}
                  className="inline-flex items-center gap-1.5 text-sm font-bold bg-brand-orange text-white rounded-lg px-4 py-2 disabled:opacity-50">
                  {cerrando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} Cerrar mes y congelar
                </button>
              </div>
            )}
          </div>

          {calculando ? (
            <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-brand-orange" /></div>
          ) : !reparto ? (
            <p className="text-ink-tertiary text-sm py-8 text-center">Elige un mes y pulsa Calcular.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm mb-3">
                {reparto.cerrado && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 px-2.5 py-1 rounded-lg">
                    <Lock className="w-3.5 h-3.5" /> Mes cerrado
                  </span>
                )}
                <span className="text-gray-500">Minutos del mes: <b className="text-gray-900 dark:text-white">{reparto.total_minutos}</b></span>
                <span className="text-gray-500">Impresiones: <b className="text-gray-900 dark:text-white">{reparto.total_impresiones}</b></span>
                <span className="text-gray-500">A creadores: <b className="text-emerald-600">{reparto.creator_percent}%</b></span>
              </div>

              {reparto.creadores.length === 0 ? (
                <p className="text-ink-tertiary text-sm py-8 text-center">
                  Ningún creador aprobado tuvo minutos ni impresiones en este mes, así que no hay nada que repartir.
                </p>
              ) : (
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700 overflow-hidden">
                  {reparto.creadores.map(c => (
                    <div key={c.creator_id} className="flex items-center justify-between gap-3 p-3.5 bg-white dark:bg-gray-800/40">
                      <div className="min-w-0">
                        <p className="font-bold text-gray-900 dark:text-white text-sm truncate">{c.nombre}</p>
                        <p className="text-ink-tertiary text-xs flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {c.minutos} min</span>
                          {c.impresiones > 0 && <span>· {c.impresiones} impresiones</span>}
                          {reparto.total_minutos > 0 && <span>· {((c.minutos / reparto.total_minutos) * 100).toFixed(1)}%</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="font-black text-emerald-600">{eur(c.importe_total)}</span>
                        {reparto.cerrado && (
                          c.estado === 'pagado'
                            ? <span className="text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 px-2 py-1 rounded-full">Pagado</span>
                            : <button onClick={() => marcarPagado(c)} className="text-xs font-bold bg-brand-orange text-white rounded-lg px-3 py-1.5">Marcar pagado</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default TvMonetizationAdminSection;

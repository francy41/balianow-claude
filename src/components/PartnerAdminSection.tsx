import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  Loader2, Check, X, Globe, Users, Video, DollarSign, MapPin, Save, Ban, RotateCcw, Shield, FolderOpen, Plus, Trash2, ExternalLink, Image as ImageIcon, Link2,
} from 'lucide-react';
import { uploadImage } from '../lib/uploadHelper';

type Tab = 'solicitudes' | 'partners' | 'contenido' | 'retiros' | 'politicas' | 'recursos';

const RESOURCE_CATS = [
  { id: 'plan_trabajo', label: 'Plan de trabajo' },
  { id: 'politica', label: 'Política' },
  { id: 'formaciones', label: 'Formaciones' },
  { id: 'contratos', label: 'Contratos' },
  { id: 'disenos', label: 'Diseños gráficos' },
  { id: 'otros', label: 'Otros' },
];
const KINDS = [{ id: 'link', label: 'Enlace' }, { id: 'doc', label: 'Documento' }, { id: 'video', label: 'Vídeo' }, { id: 'image', label: 'Imagen' }];

interface AppRow { id: string; user_id: string; name: string | null; email: string | null; phone: string | null; city: string; is_content_creator: boolean; can_edit_video: boolean; portfolio_url: string | null; motivation: string | null; status: string; created_at: string; }
interface PartnerRow { user_id: string; display_name: string | null; cities: string[]; commission_percent: number; status: string; ghl_location_id?: string | null; slug?: string | null; bio?: string | null; logo_url?: string | null; cover_url?: string | null; }

const slugify = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
interface TaskRow { partner_id: string; status: string; commission: number; }
interface WithdrawalRow { id: string; partner_id: string; method: string | null; amount: number; status: string; requested_at: string; }
interface ContentRow { id: string; partner_id: string; city: string | null; title: string; video_url: string | null; needs_editing: boolean; status: string; created_at: string; }
interface PolicyRow { max_rrpp_percent: number; max_promoter_percent: number; default_rrpp_percent: number; default_promoter_percent: number; }
interface ResourceRow { id: string; category: string; title: string; description: string | null; url: string | null; kind: string; active: boolean; sort: number; }

const eur = (n: number) => `€${(Number(n) || 0).toFixed(2)}`;
const nowIso = () => new Date().toISOString();

const PartnerAdminSection: React.FC<{ addToast: (t: any) => void }> = ({ addToast }) => {
  const [tab, setTab] = useState<Tab>('solicitudes');
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<AppRow[]>([]);
  const [partners, setPartners] = useState<PartnerRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [content, setContent] = useState<ContentRow[]>([]);
  const [policy, setPolicy] = useState<PolicyRow | null>(null);
  const [resources, setResources] = useState<ResourceRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const safety = setTimeout(() => setLoading(false), 8000);
    const [a, p, t, w, c, pol, res] = await Promise.all([
      supabase.from('partner_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('partners').select('*').order('created_at', { ascending: false }),
      supabase.from('partner_tasks').select('partner_id,status,commission'),
      supabase.from('partner_withdrawals').select('*').order('requested_at', { ascending: false }),
      supabase.from('partner_content').select('*').order('created_at', { ascending: false }),
      supabase.from('partner_rep_policies').select('*').eq('id', 1).maybeSingle(),
      supabase.from('partner_resources').select('*').order('sort', { ascending: true }),
    ]);
    setApps((a.data as AppRow[]) || []);
    setPartners((p.data as PartnerRow[]) || []);
    setTasks((t.data as TaskRow[]) || []);
    setWithdrawals((w.data as WithdrawalRow[]) || []);
    setContent((c.data as ContentRow[]) || []);
    setPolicy((pol.data as PolicyRow) || null);
    setResources((res.data as ResourceRow[]) || []);
    clearTimeout(safety);
    setLoading(false);
  }, []);

  const savePolicy = async (patch: Partial<PolicyRow>) => {
    const { error } = await supabase.from('partner_rep_policies').update({ ...patch, updated_at: nowIso() }).eq('id', 1);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: 'Política actualizada', type: 'success' });
    load();
  };

  useEffect(() => { load(); }, [load]);

  // ── Aprobar / rechazar solicitud ──
  const approve = async (app: AppRow) => {
    const { error: e1 } = await supabase.from('profiles').update({ role: 'partner' }).eq('id', app.user_id);
    if (e1) { addToast({ message: `No se pudo cambiar el rol: ${e1.message}`, type: 'error' }); return; }
    const { error: e2 } = await supabase.from('partners').upsert({
      user_id: app.user_id, display_name: app.name, cities: app.city ? [app.city] : [],
      commission_percent: 10, status: 'active',
    }, { onConflict: 'user_id' });
    if (e2) { addToast({ message: e2.message, type: 'error' }); return; }
    await supabase.from('partner_applications').update({ status: 'approved', reviewed_at: nowIso() }).eq('id', app.id);
    // Correo de bienvenida al partner (best-effort).
    if (app.email) supabase.functions.invoke('send-email', { body: { to: app.email, type: 'partner_approved', data: { name: app.name } } }).catch(() => {});
    addToast({ message: `${app.name || 'Partner'} aprobado ✔️`, type: 'success' });
    load();
  };

  const reject = async (app: AppRow) => {
    await supabase.from('partner_applications').update({ status: 'rejected', reviewed_at: nowIso() }).eq('id', app.id);
    addToast({ message: 'Solicitud rechazada', type: 'success' });
    load();
  };

  // ── Editar partner ──
  const savePartner = async (p: PartnerRow, patch: Partial<PartnerRow>) => {
    const { error } = await supabase.from('partners').update(patch).eq('user_id', p.user_id);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: 'Partner actualizado', type: 'success' });
    load();
  };

  // ── Retiros ──
  const reviewWithdrawal = async (w: WithdrawalRow, status: 'paid' | 'rejected') => {
    const { error } = await supabase.from('partner_withdrawals').update({ status, reviewed_at: nowIso() }).eq('id', w.id);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    addToast({ message: status === 'paid' ? 'Retiro marcado como pagado' : 'Retiro rechazado', type: 'success' });
    load();
  };

  // ── Contenido ──
  const setContentStatus = async (c: ContentRow, status: string) => {
    const { error } = await supabase.from('partner_content').update({ status, updated_at: nowIso() }).eq('id', c.id);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    load();
  };

  const earningsByPartner = useMemo(() => {
    const map: Record<string, number> = {};
    tasks.forEach(t => { if (t.status === 'completed') map[t.partner_id] = (map[t.partner_id] || 0) + Number(t.commission || 0); });
    return map;
  }, [tasks]);

  const pendingApps = apps.filter(a => a.status === 'pending');
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending');
  const editQueue = content.filter(c => c.status === 'submitted' || c.status === 'in_editing');

  const TABS: { id: Tab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'solicitudes', label: 'Solicitudes', icon: <Globe className="w-4 h-4" />, count: pendingApps.length },
    { id: 'partners',    label: 'Partners',    icon: <Users className="w-4 h-4" />, count: partners.length },
    { id: 'contenido',   label: 'Contenido central', icon: <Video className="w-4 h-4" />, count: editQueue.length },
    { id: 'retiros',     label: 'Retiros',     icon: <DollarSign className="w-4 h-4" />, count: pendingWithdrawals.length },
    { id: 'politicas',   label: 'Políticas RRPP', icon: <Shield className="w-4 h-4" /> },
    { id: 'recursos',    label: 'Recursos', icon: <FolderOpen className="w-4 h-4" />, count: resources.length },
  ];

  if (loading) return <div className="py-24 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-brand-orange" /></div>;

  return (
    <div>
      <div className="mb-5">
        <h2 className="font-display font-black text-2xl text-gray-900 dark:text-white">Partners por ciudad</h2>
        <p className="text-gray-500 text-sm">Solicitudes, comisiones, contenido y retiros de tus partners.</p>
      </div>

      <div className="flex gap-1.5 mb-5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition ${tab === t.id ? 'bg-brand-orange text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}>
            {t.icon} {t.label}
            {!!t.count && <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${tab === t.id ? 'bg-white/25' : 'bg-brand-orange/15 text-brand-orange'}`}>{t.count}</span>}
          </button>
        ))}
      </div>

      {/* SOLICITUDES */}
      {tab === 'solicitudes' && (
        apps.length === 0 ? <Empty text="No hay solicitudes de partner todavía." /> : (
          <div className="space-y-3">
            {apps.map(a => (
              <div key={a.id} className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{a.name || '—'} <span className="text-ink-tertiary font-normal text-sm">· {a.email}</span></p>
                    <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5"><MapPin className="w-3.5 h-3.5" /> {a.city} {a.phone && `· ${a.phone}`}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2 text-xs">
                      <span className={`px-2 py-0.5 rounded-full ${a.is_content_creator ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>{a.is_content_creator ? '✔ Creador de contenido' : 'No creador'}</span>
                      <span className={`px-2 py-0.5 rounded-full ${a.can_edit_video ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{a.can_edit_video ? '✔ Sabe editar' : '✂️ Edita la central'}</span>
                      {a.portfolio_url && <a href={a.portfolio_url} target="_blank" rel="noreferrer" className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 underline">Ver contenido</a>}
                    </div>
                    {a.motivation && <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 italic">"{a.motivation}"</p>}
                  </div>
                  <div className="flex flex-col gap-1.5 flex-shrink-0">
                    {a.status === 'pending' ? (
                      <>
                        <button onClick={() => approve(a)} className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-500 text-white rounded-lg px-3 py-1.5"><Check className="w-3.5 h-3.5" /> Aprobar</button>
                        <button onClick={() => reject(a)} className="inline-flex items-center gap-1 text-xs font-bold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg px-3 py-1.5"><X className="w-3.5 h-3.5" /> Rechazar</button>
                      </>
                    ) : (
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${a.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>{a.status === 'approved' ? 'Aprobado' : 'Rechazado'}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* PARTNERS */}
      {tab === 'partners' && (
        partners.length === 0 ? <Empty text="Aún no hay partners activos. Aprueba una solicitud para crear el primero." /> : (
          <div className="space-y-3">
            {partners.map(p => <PartnerCard key={p.user_id} p={p} earned={earningsByPartner[p.user_id] || 0} onSave={savePartner} />)}
          </div>
        )
      )}

      {/* CONTENIDO CENTRAL */}
      {tab === 'contenido' && (
        content.length === 0 ? <Empty text="No hay contenido enviado por partners." /> : (
          <div className="space-y-3">
            {content.map(c => (
              <div key={c.id} className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-gray-900 dark:text-white">{c.title}</p>
                  <p className="text-sm text-gray-500">{c.city || '—'} {c.needs_editing && <span className="text-amber-600 font-bold">· ✂️ Necesita edición</span>}</p>
                  {c.video_url && <a href={c.video_url} target="_blank" rel="noreferrer" className="text-sm text-blue-600 underline">Abrir material</a>}
                </div>
                <div className="flex flex-col gap-1.5 flex-shrink-0">
                  <span className="text-[11px] text-center font-bold px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-500">{c.status}</span>
                  {c.status !== 'in_editing' && <button onClick={() => setContentStatus(c, 'in_editing')} className="text-xs font-bold bg-amber-500 text-white rounded-lg px-3 py-1.5">En edición</button>}
                  {c.status !== 'published' && <button onClick={() => setContentStatus(c, 'published')} className="text-xs font-bold bg-emerald-500 text-white rounded-lg px-3 py-1.5">Publicado</button>}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* POLÍTICAS RRPP */}
      {tab === 'politicas' && <PolicyEditor policy={policy} onSave={savePolicy} />}

      {/* RECURSOS */}
      {tab === 'recursos' && <ResourcesAdmin resources={resources} reload={load} addToast={addToast} />}

      {/* RETIROS */}
      {tab === 'retiros' && (
        withdrawals.length === 0 ? <Empty text="No hay retiros solicitados." /> : (
          <div className="space-y-3">
            {withdrawals.map(w => {
              const p = partners.find(x => x.user_id === w.partner_id);
              return (
                <div key={w.id} className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{eur(w.amount)} <span className="text-ink-tertiary font-normal text-sm">· {p?.display_name || w.partner_id.slice(0, 8)}</span></p>
                    <p className="text-sm text-gray-500">{w.method} · {new Date(w.requested_at).toLocaleDateString('es')}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {w.status === 'pending' ? (
                      <>
                        <button onClick={() => reviewWithdrawal(w, 'paid')} className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-500 text-white rounded-lg px-3 py-1.5"><Check className="w-3.5 h-3.5" /> Pagar</button>
                        <button onClick={() => reviewWithdrawal(w, 'rejected')} className="inline-flex items-center gap-1 text-xs font-bold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg px-3 py-1.5"><X className="w-3.5 h-3.5" /> Rechazar</button>
                      </>
                    ) : (
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${w.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>{w.status === 'paid' ? 'Pagado' : 'Rechazado'}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
};

const PartnerCard: React.FC<{ p: PartnerRow; earned: number; onSave: (p: PartnerRow, patch: Partial<PartnerRow>) => void }> = ({ p, earned, onSave }) => {
  const [commission, setCommission] = useState(String(p.commission_percent));
  const [cities, setCities] = useState((p.cities || []).join(', '));
  const [ghl, setGhl] = useState(p.ghl_location_id || '');
  const [slug, setSlug] = useState(p.slug || '');
  const [bio, setBio] = useState(p.bio || '');
  const [logo, setLogo] = useState<string | null>(p.logo_url || null);
  const [cover, setCover] = useState<string | null>(p.cover_url || null);
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null);

  const cleanSlug = slugify(slug);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.bailanow.com';

  const pick = async (e: React.ChangeEvent<HTMLInputElement>, which: 'logo' | 'cover') => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setUploading(which);
    const { url } = await uploadImage(f, which === 'logo' ? 'partner-logos' : 'partner-covers');
    setUploading(null);
    if (url) { if (which === 'logo') setLogo(url); else setCover(url); }
  };

  const saveAll = () => onSave(p, {
    commission_percent: parseFloat(commission) || 0,
    cities: cities.split(',').map(c => c.trim()).filter(Boolean),
    ghl_location_id: ghl.trim() || null,
    slug: cleanSlug || null,
    bio: bio.trim() || null,
    logo_url: logo,
    cover_url: cover,
  });

  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <p className="font-bold text-gray-900 dark:text-white">{p.display_name || p.user_id.slice(0, 8)}</p>
          <p className="text-sm text-gray-500">Ganado (comisiones completadas): <b className="text-emerald-600">{eur(earned)}</b></p>
        </div>
        {p.status === 'suspended'
          ? <button onClick={() => onSave(p, { status: 'active' })} className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-500 text-white rounded-lg px-3 py-1.5"><RotateCcw className="w-3.5 h-3.5" /> Reactivar</button>
          : <button onClick={() => onSave(p, { status: 'suspended' })} className="inline-flex items-center gap-1 text-xs font-bold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg px-3 py-1.5"><Ban className="w-3.5 h-3.5" /> Suspender</button>}
      </div>
      <div className="grid sm:grid-cols-2 gap-2.5">
        <div>
          <label className="text-xs font-bold text-gray-500">Ciudades (separadas por coma)</label>
          <input value={cities} onChange={e => setCities(e.target.value)} className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500">Comisión %</label>
          <input value={commission} onChange={e => setCommission(e.target.value)} type="number" className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        </div>
      </div>
      <div className="mt-2.5">
        <label className="text-xs font-bold text-gray-500">GHL Location ID (para la bandeja de redes)</label>
        <input value={ghl} onChange={e => setGhl(e.target.value)} placeholder="p. ej. abc123XYZ..." className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
      </div>

      {/* ── Perfil público ── */}
      <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
        <p className="text-xs font-black text-brand-orange uppercase tracking-wide mb-2 flex items-center gap-1.5"><Link2 className="w-3.5 h-3.5" /> Perfil público</p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-xs font-bold text-gray-500">Enlace (slug)</label>
            <div className="mt-1 flex items-center rounded-lg border border-gray-200 dark:border-gray-600 overflow-hidden">
              <span className="pl-2.5 pr-1 text-ink-tertiary text-xs whitespace-nowrap">/partner/</span>
              <input value={slug} onChange={e => setSlug(e.target.value)} placeholder="madridbachata" className="flex-1 bg-transparent px-1 py-2 text-sm outline-none" />
            </div>
          </div>
          <div className="flex items-end gap-2">
            <label className="flex-1 cursor-pointer text-center text-xs font-bold rounded-lg border border-dashed border-gray-300 dark:border-gray-600 px-2 py-2.5 inline-flex items-center justify-center gap-1.5 text-gray-600 dark:text-gray-300">
              {uploading === 'logo' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />} {logo ? 'Logo ✔' : 'Subir logo'}
              <input type="file" accept="image/*" className="hidden" onChange={e => pick(e, 'logo')} />
            </label>
            <label className="flex-1 cursor-pointer text-center text-xs font-bold rounded-lg border border-dashed border-gray-300 dark:border-gray-600 px-2 py-2.5 inline-flex items-center justify-center gap-1.5 text-gray-600 dark:text-gray-300">
              {uploading === 'cover' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />} {cover ? 'Portada ✔' : 'Subir portada'}
              <input type="file" accept="image/*" className="hidden" onChange={e => pick(e, 'cover')} />
            </label>
          </div>
        </div>
        <div className="mt-2.5">
          <label className="text-xs font-bold text-gray-500">Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} rows={2} placeholder="Descripción del partner para su página pública…" className="w-full mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm resize-none" />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <button onClick={saveAll} disabled={!!uploading} className="inline-flex items-center gap-1 text-sm font-bold bg-brand-orange text-white rounded-lg px-4 py-2 disabled:opacity-60"><Save className="w-4 h-4" /> Guardar</button>
        {cleanSlug && <a href={`${origin}/partner/${cleanSlug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-orange"><ExternalLink className="w-4 h-4" /> Ver perfil</a>}
      </div>
    </div>
  );
};

const PolicyEditor: React.FC<{ policy: PolicyRow | null; onSave: (patch: Partial<PolicyRow>) => void }> = ({ policy, onSave }) => {
  const [maxR, setMaxR] = useState(String(policy?.max_rrpp_percent ?? 20));
  const [maxP, setMaxP] = useState(String(policy?.max_promoter_percent ?? 15));
  const [defR, setDefR] = useState(String(policy?.default_rrpp_percent ?? 10));
  const [defP, setDefP] = useState(String(policy?.default_promoter_percent ?? 8));

  const field = (label: string, value: string, set: (v: string) => void) => (
    <div>
      <label className="text-xs font-bold text-gray-500">{label}</label>
      <div className="flex items-center mt-1">
        <input value={value} onChange={e => set(e.target.value)} type="number" className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        <span className="ml-2 text-ink-tertiary">%</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-xl">
      <div className="rounded-2xl bg-brand-orange/5 border border-brand-orange/20 p-4 mb-4">
        <p className="text-sm text-gray-700 dark:text-gray-200">Estos topes limitan la comisión que un partner puede asignar a sus RRPP y promotores. El sistema recorta automáticamente cualquier valor que los supere (se aplica también en base de datos).</p>
      </div>
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 space-y-4">
        <div>
          <p className="font-bold text-gray-900 dark:text-white mb-2">RRPP</p>
          <div className="grid grid-cols-2 gap-3">
            {field('Comisión máxima', maxR, setMaxR)}
            {field('Comisión por defecto', defR, setDefR)}
          </div>
        </div>
        <div>
          <p className="font-bold text-gray-900 dark:text-white mb-2">Promotores</p>
          <div className="grid grid-cols-2 gap-3">
            {field('Comisión máxima', maxP, setMaxP)}
            {field('Comisión por defecto', defP, setDefP)}
          </div>
        </div>
        <button
          onClick={() => onSave({
            max_rrpp_percent: parseFloat(maxR) || 0, max_promoter_percent: parseFloat(maxP) || 0,
            default_rrpp_percent: parseFloat(defR) || 0, default_promoter_percent: parseFloat(defP) || 0,
          })}
          className="inline-flex items-center gap-1.5 text-sm font-bold bg-brand-orange text-white rounded-lg px-4 py-2"><Save className="w-4 h-4" /> Guardar política</button>
      </div>
    </div>
  );
};

const ResourcesAdmin: React.FC<{ resources: ResourceRow[]; reload: () => Promise<void>; addToast: (t: any) => void }> = ({ resources, reload, addToast }) => {
  const [category, setCategory] = useState('plan_trabajo');
  const [kind, setKind] = useState('link');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const add = async () => {
    if (!title.trim()) { addToast({ message: 'Ponle un título al recurso', type: 'error' }); return; }
    setSaving(true);
    const { error } = await supabase.from('partner_resources').insert({
      category, kind, title: title.trim(), description: description.trim() || null, url: url.trim() || null, active: true,
    });
    setSaving(false);
    if (error) { addToast({ message: error.message, type: 'error' }); return; }
    setTitle(''); setDescription(''); setUrl('');
    addToast({ message: 'Recurso publicado', type: 'success' });
    reload();
  };
  const toggle = async (r: ResourceRow) => { await supabase.from('partner_resources').update({ active: !r.active }).eq('id', r.id); reload(); };
  const del = async (r: ResourceRow) => { await supabase.from('partner_resources').delete().eq('id', r.id); reload(); };

  const catLabel = (id: string) => RESOURCE_CATS.find(c => c.id === id)?.label || id;

  return (
    <div>
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-800/50 mb-5 space-y-3">
        <p className="font-bold text-gray-900 dark:text-white">Publicar recurso para los partners</p>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <select value={category} onChange={e => setCategory(e.target.value)} className="rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm">
            {RESOURCE_CATS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select value={kind} onChange={e => setKind(e.target.value)} className="rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm">
            {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
          </select>
        </div>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Título (ej. Plan de trabajo Q3, Contrato tipo, Kit de diseño…)" className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Descripción (opcional)" className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Enlace (Drive, PDF, Figma, YouTube…)" className="w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-transparent px-3 py-2 text-sm" />
        <button onClick={add} disabled={saving} className="inline-flex items-center gap-1.5 text-sm font-bold bg-brand-orange text-white rounded-lg px-4 py-2 disabled:opacity-60"><Plus className="w-4 h-4" /> {saving ? 'Publicando…' : 'Publicar recurso'}</button>
      </div>

      {resources.length === 0 ? <Empty text="Aún no has publicado recursos." /> : (
        <div className="space-y-2">
          {resources.map(r => (
            <div key={r.id} className={`rounded-xl border border-gray-200 dark:border-gray-700 p-3 bg-white dark:bg-gray-800/50 flex items-center justify-between gap-3 ${!r.active && 'opacity-50'}`}>
              <div className="min-w-0">
                <p className="font-bold text-sm text-gray-900 dark:text-white truncate">{r.title} <span className="text-[10px] font-black text-brand-orange ml-1">{catLabel(r.category)}</span></p>
                {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 inline-flex items-center gap-1">abrir <ExternalLink className="w-3 h-3" /></a>}
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button onClick={() => toggle(r)} className="text-xs font-bold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-lg px-2.5 py-1.5">{r.active ? 'Ocultar' : 'Mostrar'}</button>
                <button onClick={() => del(r)} className="p-1.5 text-ink-tertiary hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div className="py-16 text-center text-ink-tertiary">
    <Globe className="w-10 h-10 mx-auto mb-2 opacity-40" />
    <p className="text-sm">{text}</p>
  </div>
);

export default PartnerAdminSection;

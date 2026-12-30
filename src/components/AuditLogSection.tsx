import React, { useCallback, useEffect, useState } from 'react';
import { ScrollText, Loader2, Search, RotateCcw, ShieldAlert, User, Server } from 'lucide-react';
import { supabase } from '../lib/supabase';

// ── Registro de auditoría ───────────────────────────────────────────────────
// Lo escriben triggers en la base de datos, no el navegador: un registro que
// depende de que el cliente lo mande es un registro que se puede no mandar.
// La tabla es de solo añadir (un trigger rechaza UPDATE y el borrado de menos
// de 365 días), así que aquí no hay ninguna acción de escritura a propósito.

type Apunte = {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  diff: Record<string, { antes: unknown; despues: unknown }> | null;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
};

const POR_PAGINA = 50;

const ACCION_COLOR: Record<string, string> = {
  insert: 'bg-green-100 text-green-700 border-green-200',
  update: 'bg-amber-100 text-amber-700 border-amber-200',
  delete: 'bg-red-100 text-red-700 border-red-200',
};

// Las entidades que tocan poder o dinero se marcan: son las que hay que mirar
// primero cuando se abre este panel por un incidente.
const CRITICAS = new Set([
  'user_roles', 'admin_invitations', 'profiles', 'moderation_actions',
  'transactions', 'withdrawals', 'payout_queue', 'plan_prices',
]);

const valor = (v: unknown) => {
  if (v === null || v === undefined) return '∅';
  if (typeof v === 'string') return v.length > 60 ? v.slice(0, 60) + '…' : v;
  return JSON.stringify(v);
};

export default function AuditLogSection() {
  const [apuntes, setApuntes] = useState<Apunte[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entidad, setEntidad] = useState('');
  const [accion, setAccion] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    let q = supabase
      .from('audit_logs')
      .select('id,actor_id,actor_email,actor_role,action,entity,entity_id,diff,before_state,after_state,ip,created_at')
      .order('created_at', { ascending: false })
      .range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA);

    if (entidad) q = q.eq('entity', entidad);
    if (accion) q = q.eq('action', accion);
    if (busqueda.trim()) q = q.or(`actor_email.ilike.%${busqueda.trim()}%,entity_id.ilike.%${busqueda.trim()}%`);

    const { data, error: err } = await q;
    if (err) {
      // El error se enseña: si el panel se queda en blanco sin decir nada,
      // parece que no hay actividad cuando lo que hay es un fallo de permisos.
      setError(err.message);
      setApuntes([]);
    } else {
      const filas = (data || []) as Apunte[];
      setHayMas(filas.length > POR_PAGINA);
      setApuntes(filas.slice(0, POR_PAGINA));
    }
    setCargando(false);
  }, [entidad, accion, busqueda, pagina]);

  useEffect(() => { cargar(); }, [cargar]);

  const entidades = Array.from(new Set(apuntes.map(a => a.entity))).sort();

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <ScrollText className="w-6 h-6 text-gray-500 shrink-0 mt-1" />
        <div>
          <h2 className="text-xl font-display font-black text-gray-900">Registro de auditoría</h2>
          <p className="text-sm text-gray-600">
            Cambios de rol, acciones administrativas, aprobaciones, suspensiones, movimientos
            financieros y cambios de configuración. Lo escribe la base de datos y no se puede
            modificar ni borrar desde aquí.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={busqueda}
            onChange={e => { setPagina(0); setBusqueda(e.target.value); }}
            placeholder="Buscar por correo del autor o id del recurso"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm"
          />
        </div>
        <select
          value={entidad}
          onChange={e => { setPagina(0); setEntidad(e.target.value); }}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white"
        >
          <option value="">Todas las tablas</option>
          {entidades.map(e => <option key={e} value={e}>{e}</option>)}
        </select>
        <select
          value={accion}
          onChange={e => { setPagina(0); setAccion(e.target.value); }}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white"
        >
          <option value="">Toda acción</option>
          <option value="insert">Alta</option>
          <option value="update">Cambio</option>
          <option value="delete">Baja</option>
        </select>
        <button
          onClick={() => cargar()}
          className="px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white hover:bg-gray-50 flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> Actualizar
        </button>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 text-sm text-red-700 flex gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>No se pudo leer el registro: {error}</span>
        </div>
      )}

      {cargando && (
        <div className="rounded-xl border border-gray-200 bg-white p-8 flex items-center justify-center text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando…
        </div>
      )}

      {!cargando && !error && apuntes.length === 0 && (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-900 font-semibold">Todavía no hay apuntes</p>
          <p className="text-sm text-gray-600 mt-1">
            {entidad || accion || busqueda
              ? 'Ningún apunte coincide con el filtro.'
              : 'El registro empezó a funcionar el 27/12/2026 y solo recoge lo que pase a partir de ahí. No hay historial anterior porque antes no se guardaba nada.'}
          </p>
        </div>
      )}

      {!cargando && apuntes.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100 overflow-hidden">
          {apuntes.map(a => {
            const claves = a.diff ? Object.keys(a.diff) : [];
            const estaAbierto = abierto === a.id;
            return (
              <div key={a.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${ACCION_COLOR[a.action] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                    {a.action === 'insert' ? 'ALTA' : a.action === 'update' ? 'CAMBIO' : a.action === 'delete' ? 'BAJA' : a.action.toUpperCase()}
                  </span>
                  <span className={`font-mono text-xs px-2 py-0.5 rounded-md ${CRITICAS.has(a.entity) ? 'bg-brand/10 text-brand font-semibold' : 'bg-gray-100 text-gray-600'}`}>
                    {a.entity}
                  </span>
                  {a.entity_id && <span className="font-mono text-xs text-ink-tertiary">{a.entity_id.slice(0, 8)}…</span>}
                  <span className="ml-auto text-xs text-gray-500">
                    {new Date(a.created_at).toLocaleString('es-ES')}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-600">
                  {a.actor_id ? <User className="w-3.5 h-3.5" /> : <Server className="w-3.5 h-3.5" />}
                  <span>{a.actor_email || (a.actor_id ? 'sin correo en el perfil' : 'proceso del servidor')}</span>
                  {a.actor_role && (
                    <span className={`px-1.5 py-0.5 rounded ${a.actor_role === 'superadmin' || a.actor_role === 'admin' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100'}`}>
                      {a.actor_role}
                    </span>
                  )}
                  {a.ip && <span className="font-mono text-ink-tertiary">{a.ip}</span>}
                </div>

                {claves.length > 0 && (
                  <div className="mt-2 rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs space-y-1">
                    {claves.map(k => (
                      <div key={k} className="flex flex-wrap gap-1 items-baseline">
                        <span className="font-mono font-semibold text-gray-700">{k}</span>
                        <span className="text-red-600 line-through">{valor(a.diff![k].antes)}</span>
                        <span className="text-ink-tertiary">→</span>
                        <span className="text-green-700">{valor(a.diff![k].despues)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {(a.before_state || a.after_state) && (
                  <button
                    onClick={() => setAbierto(estaAbierto ? null : a.id)}
                    className="mt-2 text-xs text-brand hover:underline"
                  >
                    {estaAbierto ? 'Ocultar el detalle' : 'Ver el detalle completo'}
                  </button>
                )}
                {estaAbierto && (
                  <pre className="mt-2 rounded-lg bg-gray-900 text-gray-100 p-3 text-[11px] overflow-x-auto">
{JSON.stringify({ antes: a.before_state, despues: a.after_state }, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!cargando && (pagina > 0 || hayMas) && (
        <div className="flex justify-between items-center">
          <button
            disabled={pagina === 0}
            onClick={() => setPagina(p => Math.max(0, p - 1))}
            className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm disabled:opacity-40"
          >
            Anteriores
          </button>
          <span className="text-xs text-gray-500">Página {pagina + 1}</span>
          <button
            disabled={!hayMas}
            onClick={() => setPagina(p => p + 1)}
            className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm disabled:opacity-40"
          >
            Siguientes
          </button>
        </div>
      )}
    </div>
  );
}

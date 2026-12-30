import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Receipt, Loader2, AlertTriangle, Save, RotateCcw, Printer, FileWarning, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

// ── Facturación ─────────────────────────────────────────────────────────────
// Las facturas las emite la base de datos (`emitir_factura`), no este panel:
// aquí no hay ninguna acción que cree o modifique una factura a propósito. Una
// factura emitida es inmutable y solo se corrige con una rectificativa.

type DatosFiscales = {
  nombre: string; nif: string; direccion: string; cp: string;
  ciudad: string; provincia: string; pais: string; email: string;
  registro_mercantil: string;
};

type Factura = {
  id: string;
  numero_completo: string;
  fecha_emision: string;
  emisor: DatosFiscales;
  cliente: Record<string, string>;
  cliente_pais: string;
  cliente_nif: string | null;
  es_empresa: boolean;
  concepto: string;
  base: number;
  tipo_iva: number;
  cuota_iva: number;
  total: number;
  moneda: string;
  regimen: string;
  nota_legal: string | null;
  provider: string | null;
  rectifica_a: string | null;
  motivo_rectificacion: string | null;
};

type Linea = { id: string; orden: number; descripcion: string; cantidad: number; precio_unit: number; importe: number };

type Pendiente = {
  id: string; concepto: string; total: number; moneda: string;
  motivo_fallo: string; created_at: string; provider_id: string | null;
};

const VACIO: DatosFiscales = {
  nombre: '', nif: '', direccion: '', cp: '', ciudad: '',
  provincia: '', pais: 'ES', email: '', registro_mercantil: '',
};

const eur = (n: number, moneda = 'EUR') =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: moneda }).format(n);

const REGIMEN_TEXTO: Record<string, string> = {
  general: 'Régimen general',
  inversion_sujeto_pasivo: 'Inversión del sujeto pasivo',
  no_sujeta: 'No sujeta a IVA español',
  exenta: 'Exenta',
};

type AddToast = (opts: { message: string; type: 'success' | 'error' | 'warning' }) => void;

export default function FacturacionSection({ addToast }: { addToast?: AddToast }) {
  const aviso = (message: string, type: 'success' | 'error' | 'warning' = 'success') =>
    addToast?.({ message, type });
  const [datos, setDatos] = useState<DatosFiscales>(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [verFactura, setVerFactura] = useState<Factura | null>(null);
  const [lineas, setLineas] = useState<Linea[]>([]);

  const incompleto = useMemo(
    () => !datos.nombre.trim() || !datos.nif.trim() || !datos.direccion.trim(),
    [datos],
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);

    const [cfg, fac, pen] = await Promise.all([
      supabase.from('site_config').select('value').eq('key', 'datos_fiscales').maybeSingle(),
      supabase.from('invoices')
        .select('id,numero_completo,fecha_emision,emisor,cliente,cliente_pais,cliente_nif,es_empresa,concepto,base,tipo_iva,cuota_iva,total,moneda,regimen,nota_legal,provider,rectifica_a,motivo_rectificacion')
        .order('fecha_emision', { ascending: false }).order('numero_completo', { ascending: false }).limit(200),
      supabase.from('invoice_queue')
        .select('id,concepto,total,moneda,motivo_fallo,created_at,provider_id')
        .eq('resuelta', false).order('created_at', { ascending: false }).limit(100),
    ]);

    if (cfg.data?.value) setDatos({ ...VACIO, ...(cfg.data.value as DatosFiscales) });
    if (fac.error) setError(fac.error.message); else setFacturas((fac.data || []) as Factura[]);
    if (!pen.error) setPendientes((pen.data || []) as Pendiente[]);
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const guardarDatos = async () => {
    setGuardando(true);
    const { error: err } = await supabase.from('site_config')
      .update({ value: datos }).eq('key', 'datos_fiscales');
    setGuardando(false);
    if (err) aviso('No se pudieron guardar los datos fiscales: ' + err.message, 'error');
    else aviso('Datos fiscales guardados');
  };

  const reintentar = async () => {
    const { data, error: err } = await supabase.rpc('facturar_pendientes');
    if (err) { aviso('No se pudo reintentar: ' + err.message, 'error'); return; }
    const res = data as { emitidas: number; siguen_fallando: number };
    aviso(`Emitidas ${res.emitidas}. Siguen fallando ${res.siguen_fallando}.`,
      res.siguen_fallando > 0 ? 'error' : 'success');
    cargar();
  };

  const abrir = async (f: Factura) => {
    setVerFactura(f);
    const { data } = await supabase.from('invoice_lines')
      .select('id,orden,descripcion,cantidad,precio_unit,importe')
      .eq('invoice_id', f.id).order('orden');
    setLineas((data || []) as Linea[]);
  };

  const filtradas = facturas.filter(f =>
    !busqueda.trim() ||
    f.numero_completo.toLowerCase().includes(busqueda.toLowerCase()) ||
    (f.cliente?.nombre || '').toLowerCase().includes(busqueda.toLowerCase()) ||
    f.concepto.toLowerCase().includes(busqueda.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 print:hidden">
        <Receipt className="w-6 h-6 text-gray-500 shrink-0 mt-1" />
        <div>
          <h2 className="text-xl font-display font-black text-gray-900">Facturación</h2>
          <p className="text-sm text-gray-600">
            Las facturas se emiten solas al completarse un cobro propio. Una vez emitidas no se
            pueden modificar ni borrar: se corrigen con una factura rectificativa.
          </p>
        </div>
      </div>

      {/* Datos fiscales: sin ellos NO se emite nada */}
      {incompleto && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 flex gap-3 print:hidden">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm text-red-800">
            <p className="font-bold">Faltan tus datos fiscales, así que no se está emitiendo ninguna factura.</p>
            <p className="mt-1">
              Los cobros <strong>sí se completan</strong> — nadie se queda sin comprar por esto — pero quedan
              en la lista de abajo esperando factura. Rellena el nombre, el NIF y el domicilio y pulsa
              «Emitir las pendientes».
            </p>
          </div>
        </div>
      )}

      <details className="rounded-xl border border-gray-200 bg-white print:hidden" open={incompleto}>
        <summary className="p-4 cursor-pointer font-semibold text-gray-900">
          Datos fiscales del emisor {incompleto && <span className="text-red-600">· incompletos</span>}
        </summary>
        <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            ['nombre', 'Nombre o razón social *'], ['nif', 'NIF / CIF *'],
            ['direccion', 'Domicilio fiscal *'], ['cp', 'Código postal'],
            ['ciudad', 'Ciudad'], ['provincia', 'Provincia'],
            ['pais', 'País (código, p. ej. ES)'], ['email', 'Correo de facturación'],
            ['registro_mercantil', 'Registro Mercantil (si procede)'],
          ] as [keyof DatosFiscales, string][]).map(([k, label]) => (
            <label key={k} className="text-sm">
              <span className="text-gray-600">{label}</span>
              <input
                value={datos[k] || ''}
                onChange={e => setDatos(d => ({ ...d, [k]: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
              />
            </label>
          ))}
          <div className="sm:col-span-2 flex items-center gap-2">
            <button
              onClick={guardarDatos}
              disabled={guardando}
              className="px-4 py-2 rounded-lg bg-brand text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Guardar datos fiscales
            </button>
            <span className="text-xs text-gray-500">
              Se usan tal cual en cada factura y quedan congelados en ella.
            </span>
          </div>
        </div>
      </details>

      {/* Cola de pendientes */}
      {pendientes.length > 0 && (
        <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-4 print:hidden">
          <div className="flex items-center gap-2">
            <FileWarning className="w-5 h-5 text-amber-700" />
            <h3 className="font-bold text-amber-900">
              {pendientes.length} cobro{pendientes.length === 1 ? '' : 's'} sin factura
            </h3>
            <button
              onClick={reintentar}
              className="ml-auto px-3 py-1.5 rounded-lg bg-amber-600 text-white text-sm font-semibold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" /> Emitir las pendientes
            </button>
          </div>
          <div className="mt-3 space-y-1 text-xs text-amber-900">
            {pendientes.slice(0, 8).map(p => (
              <div key={p.id} className="flex flex-wrap gap-2">
                <span className="font-semibold">{eur(p.total, p.moneda)}</span>
                <span>{p.concepto}</span>
                <span className="text-amber-700">· {new Date(p.created_at).toLocaleDateString('es-ES')}</span>
                <span className="w-full font-mono text-amber-700">{p.motivo_fallo}</span>
              </div>
            ))}
            {pendientes.length > 8 && <p>…y {pendientes.length - 8} más.</p>}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 text-sm text-red-700 print:hidden">
          No se pudieron leer las facturas: {error}
        </div>
      )}

      <div className="relative print:hidden">
        <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          placeholder="Buscar por número, cliente o concepto"
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm"
        />
      </div>

      {cargando ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 flex items-center justify-center text-gray-500 print:hidden">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando…
        </div>
      ) : filtradas.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center print:hidden">
          <p className="text-gray-900 font-semibold">Todavía no hay facturas</p>
          <p className="text-sm text-gray-600 mt-1">
            {busqueda ? 'Ninguna coincide con la búsqueda.'
              : 'Se emitirán solas en cuanto se complete el primer cobro, siempre que los datos fiscales estén rellenos.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden print:hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
              <tr>
                <th className="text-left p-3">Número</th>
                <th className="text-left p-3">Fecha</th>
                <th className="text-left p-3">Cliente</th>
                <th className="text-left p-3">Concepto</th>
                <th className="text-right p-3">Base</th>
                <th className="text-right p-3">IVA</th>
                <th className="text-right p-3">Total</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtradas.map(f => (
                <tr key={f.id} className={f.rectifica_a ? 'bg-amber-50' : ''}>
                  <td className="p-3 font-mono font-semibold">{f.numero_completo}</td>
                  <td className="p-3 text-gray-600">{new Date(f.fecha_emision).toLocaleDateString('es-ES')}</td>
                  <td className="p-3">{f.cliente?.nombre || '—'}</td>
                  <td className="p-3 text-gray-600">{f.concepto}</td>
                  <td className="p-3 text-right">{eur(f.base, f.moneda)}</td>
                  <td className="p-3 text-right text-gray-600">{f.tipo_iva}%</td>
                  <td className="p-3 text-right font-semibold">{eur(f.total, f.moneda)}</td>
                  <td className="p-3">
                    <button onClick={() => abrir(f)} className="text-brand hover:underline text-xs">Ver</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Factura imprimible */}
      {verFactura && (
        <div className="fixed inset-0 z-50 bg-black/50 overflow-y-auto p-4 print:static print:bg-white print:p-0">
          <div className="max-w-2xl mx-auto bg-white rounded-xl p-8 print:rounded-none print:max-w-none">
            <div className="flex justify-between items-start mb-6 print:hidden">
              <button onClick={() => window.print()} className="px-3 py-2 rounded-lg border text-sm flex items-center gap-2">
                <Printer className="w-4 h-4" /> Imprimir o guardar en PDF
              </button>
              <button onClick={() => setVerFactura(null)} className="p-2 rounded-lg hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex justify-between items-start gap-6">
              <div className="text-sm">
                <p className="font-bold text-gray-900">{verFactura.emisor?.nombre}</p>
                <p className="text-gray-600">{verFactura.emisor?.nif}</p>
                <p className="text-gray-600">{verFactura.emisor?.direccion}</p>
                <p className="text-gray-600">
                  {[verFactura.emisor?.cp, verFactura.emisor?.ciudad, verFactura.emisor?.provincia]
                    .filter(Boolean).join(' · ')}
                </p>
                {verFactura.emisor?.registro_mercantil && (
                  <p className="text-gray-500 text-xs mt-1">{verFactura.emisor.registro_mercantil}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs uppercase text-gray-500">
                  {verFactura.rectifica_a ? 'Factura rectificativa' : 'Factura'}
                </p>
                <p className="font-mono font-black text-lg text-gray-900">{verFactura.numero_completo}</p>
                <p className="text-sm text-gray-600">
                  {new Date(verFactura.fecha_emision).toLocaleDateString('es-ES')}
                </p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-200 text-sm">
              <p className="text-xs uppercase text-gray-500">Cliente</p>
              <p className="font-semibold text-gray-900">{verFactura.cliente?.nombre}</p>
              {verFactura.cliente_nif && <p className="text-gray-600">{verFactura.cliente_nif}</p>}
              {verFactura.cliente?.email && <p className="text-gray-600">{verFactura.cliente.email}</p>}
              <p className="text-gray-600">{verFactura.cliente_pais}</p>
            </div>

            <table className="w-full mt-6 text-sm">
              <thead className="text-xs uppercase text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="text-left py-2">Descripción</th>
                  <th className="text-right py-2">Cant.</th>
                  <th className="text-right py-2">Precio</th>
                  <th className="text-right py-2">Importe</th>
                </tr>
              </thead>
              <tbody>
                {lineas.map(l => (
                  <tr key={l.id} className="border-b border-gray-100">
                    <td className="py-2">{l.descripcion}</td>
                    <td className="py-2 text-right">{l.cantidad}</td>
                    <td className="py-2 text-right">{eur(l.precio_unit, verFactura.moneda)}</td>
                    <td className="py-2 text-right">{eur(l.importe, verFactura.moneda)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 ml-auto w-full sm:w-64 text-sm space-y-1">
              <div className="flex justify-between"><span className="text-gray-600">Base imponible</span><span>{eur(verFactura.base, verFactura.moneda)}</span></div>
              <div className="flex justify-between"><span className="text-gray-600">IVA ({verFactura.tipo_iva}%)</span><span>{eur(verFactura.cuota_iva, verFactura.moneda)}</span></div>
              <div className="flex justify-between font-black text-base pt-2 border-t border-gray-300">
                <span>Total</span><span>{eur(verFactura.total, verFactura.moneda)}</span>
              </div>
            </div>

            <div className="mt-6 text-xs text-gray-500 space-y-1">
              <p>{REGIMEN_TEXTO[verFactura.regimen] || verFactura.regimen}</p>
              {verFactura.nota_legal && <p>{verFactura.nota_legal}</p>}
              {verFactura.motivo_rectificacion && (
                <p className="text-amber-700">Motivo de la rectificación: {verFactura.motivo_rectificacion}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Coins, QrCode, Ticket, Loader2, Info } from 'lucide-react';
import {
  abrirQrRecarga,
  canjearVale,
  cargarPacks,
  cargarSaldo,
  recargarConTarjeta,
  type PackPuntos,
  type SaldoPuntos,
} from '../lib/matchPuntos';
import { useUIStore } from '../store/appStore';
import { esAppNativa, AVISO_COMPRA_EN_WEB } from '../lib/plataforma';

// Los puntos se gastan en dar like a gente que todavía no te ha dado like.
// Cerrar un match es gratis siempre, así que quien viene a buscar a la
// persona con la que bailó no paga nunca. Paga quien dispara a cuarenta
// perfiles por noche — que es justo la conducta que molesta.

interface Props {
  venueId?: string;
  venueName?: string;
}

export default function PuntosMatchPanel({ venueId, venueName }: Props) {
  const addToast = useUIStore((s) => s.addToast);
  const [saldo, setSaldo] = useState<SaldoPuntos | null>(null);
  const [packs, setPacks] = useState<PackPuntos[]>([]);
  const [cargando, setCargando] = useState(true);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [segundos, setSegundos] = useState(0);
  const [abriendoQr, setAbriendoQr] = useState(false);

  const [codigoVale, setCodigoVale] = useState('');
  const [canjeando, setCanjeando] = useState(false);
  const [comprando, setComprando] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([cargarSaldo(), cargarPacks()]);
      setSaldo(s);
      setPacks(p);
    } catch {
      /* el saldo vacío ya se muestra como 0 */
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    refrescar();
  }, [refrescar]);

  // Cuenta atrás del QR. Caduca en 30 s a propósito: así una captura de
  // pantalla reenviada no sirve para nada.
  useEffect(() => {
    if (segundos <= 0) {
      if (qrDataUrl) setQrDataUrl(null);
      return;
    }
    const id = window.setTimeout(() => setSegundos((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [segundos, qrDataUrl]);

  const abrirQr = async () => {
    if (!venueId) return;
    setAbriendoQr(true);
    try {
      const { nonce, expira } = await abrirQrRecarga(venueId);
      const url = await QRCode.toDataURL(`bailanow:recarga:${nonce}`, {
        width: 320,
        margin: 1,
        color: { dark: '#111827', light: '#FFFFFF' },
      });
      setQrDataUrl(url);
      setSegundos(Math.max(1, Math.round((new Date(expira).getTime() - Date.now()) / 1000)));
    } catch (e) {
      addToast({
        message: e instanceof Error ? e.message : 'No se pudo abrir el código',
        type: 'error',
      });
    } finally {
      setAbriendoQr(false);
    }
  };

  const usarVale = async () => {
    if (!codigoVale.trim()) return;
    setCanjeando(true);
    try {
      const r = await canjearVale(codigoVale.trim());
      addToast({ message: `+${r.puntos} puntos. Saldo: ${r.saldo}`, type: 'success' });
      setCodigoVale('');
      refrescar();
    } catch (e) {
      addToast({
        message: e instanceof Error ? e.message : 'No se pudo canjear el vale',
        type: 'error',
      });
    } finally {
      setCanjeando(false);
    }
  };

  const comprar = async (packId: string) => {
    // En la app nativa no se recarga con tarjeta. Los otros dos caminos
    // (barra y vale) siguen funcionando dentro de la app, que además es
    // donde tienen sentido: se usan estando en el local.
    if (esAppNativa()) { addToast({ message: AVISO_COMPRA_EN_WEB, type: 'info' }); return; }
    setComprando(packId);
    try {
      const url = await recargarConTarjeta(packId);
      if (!url) {
        addToast({
          message: 'El pago con tarjeta aún no está configurado. Recarga en la barra o con un vale.',
          type: 'error',
        });
        return;
      }
      // Los puntos los acredita el webhook de Stripe al confirmar el cobro,
      // no esta llamada: así nadie se lleva puntos por abrir el checkout.
      window.location.href = url;
    } catch (e) {
      addToast({
        message: e instanceof Error ? e.message : 'No se pudo abrir el pago',
        type: 'error',
      });
    } finally {
      setComprando(null);
    }
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center py-10 text-ink-tertiary">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando tus puntos…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-br from-brand-orange to-orange-600 text-white p-6">
        <div className="flex items-center gap-2 text-white/80 text-sm font-medium">
          <Coins className="w-4 h-4" /> Tus puntos
        </div>
        <p className="font-display font-black text-5xl mt-1">{saldo?.saldo ?? 0}</p>
        {!!saldo?.de_regalo && (
          <p className="text-white/80 text-sm mt-2">
            {saldo.de_regalo} de consumición (caducan al cerrar la noche) ·{' '}
            {saldo.comprados} recargados
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <div className="flex items-start gap-3 text-sm text-gray-600">
          <Info className="w-4 h-4 text-brand-orange shrink-0 mt-0.5" />
          <p>
            Dar like a quien <strong>ya te dio like</strong> es gratis siempre, igual que tu
            primer like del día. Los puntos solo hacen falta para seguir dando likes sueltos
            en la misma noche.
          </p>
        </div>
      </div>

      {venueId && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h3 className="font-display font-black text-lg text-gray-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-brand-orange" /> Recargar en la barra
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Pide tu consumición{venueName ? ` en ${venueName}` : ''} y enseña este código al
            camarero. Te acredita el doble de puntos por euro que recargar con tarjeta.
          </p>

          {qrDataUrl ? (
            <div className="mt-4 text-center">
              <img
                src={qrDataUrl}
                alt="Código de recarga"
                className="mx-auto rounded-xl border border-gray-200"
                width={240}
                height={240}
              />
              <p className="text-sm text-gray-500 mt-3">
                Caduca en <strong className="text-brand-orange">{segundos}s</strong>. Si se
                agota, vuelve a abrirlo.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={abrirQr}
              disabled={abriendoQr}
              className="mt-4 w-full rounded-xl bg-gray-900 text-white font-semibold py-3 hover:bg-gray-800 disabled:opacity-60"
            >
              {abriendoQr ? 'Abriendo…' : 'Mostrar mi código'}
            </button>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-5">
        <h3 className="font-display font-black text-lg text-gray-900 flex items-center gap-2">
          <Ticket className="w-5 h-5 text-brand-orange" /> Tengo un vale del local
        </h3>
        <div className="mt-3 flex gap-2">
          <input
            value={codigoVale}
            onChange={(e) => setCodigoVale(e.target.value.toUpperCase())}
            placeholder="Código del vale"
            className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-brand-orange/40"
          />
          <button
            type="button"
            onClick={usarVale}
            disabled={canjeando || !codigoVale.trim()}
            className="rounded-xl bg-brand-orange text-white font-semibold px-5 disabled:opacity-60"
          >
            {canjeando ? '…' : 'Canjear'}
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Cada vale sirve una sola vez y solo estando en el local que lo emitió.
        </p>
      </div>

      {packs.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-5">
          <h3 className="font-display font-black text-lg text-gray-900">
            Recargar con tarjeta
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {packs.map((p) => (
              <button
                type="button"
                key={p.pack_id}
                onClick={() => comprar(p.pack_id)}
                disabled={!!comprando}
                className="rounded-xl border border-gray-200 p-4 text-center hover:border-brand-orange transition-colors disabled:opacity-60"
              >
                <p className="font-display font-black text-2xl text-gray-900">{p.puntos}</p>
                <p className="text-xs text-gray-500 uppercase tracking-wide">puntos</p>
                <p className="mt-2 font-semibold text-gray-900">
                  {p.precio.toFixed(2).replace('.', ',')} €
                </p>
                {p.bonus_texto && (
                  <p className="text-xs font-semibold text-brand-orange mt-1">{p.bonus_texto}</p>
                )}
                {comprando === p.pack_id && (
                  <p className="text-xs text-gray-500 mt-2">Abriendo pago…</p>
                )}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Los puntos recargados con tarjeta duran 12 meses y se pueden devolver sin usar.
            No son dinero y no se pueden retirar.
          </p>
        </div>
      )}
    </div>
  );
}

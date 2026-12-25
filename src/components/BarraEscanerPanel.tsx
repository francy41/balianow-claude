import { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { canjearQrRecarga } from '../lib/matchPuntos';
import { useUIStore } from '../store/appStore';

// Panel del personal del local: el camarero escanea al cliente, no al revés.
//
// El riesgo real de este sistema no es el cliente listo, es el camarero que
// le regala 500 puntos a sus amigos cada noche. Por eso la cuenta es nominal
// (esta función solo la puede llamar quien está en `local_personal`), hay tope
// por turno comprobado en el servidor, y cada acreditación queda firmada.

type Estado =
  | { tipo: 'inactivo' }
  | { tipo: 'escaneando' }
  | { tipo: 'importe'; nonce: string }
  | { tipo: 'enviando' }
  | { tipo: 'hecho'; puntos: number }
  | { tipo: 'error'; mensaje: string };

export default function BarraEscanerPanel() {
  const addToast = useUIStore((s) => s.addToast);
  const [estado, setEstado] = useState<Estado>({ tipo: 'inactivo' });
  const [importe, setImporte] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const bucleRef = useRef<number | null>(null);

  const pararCamara = () => {
    if (bucleRef.current) {
      cancelAnimationFrame(bucleRef.current);
      bucleRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  useEffect(() => pararCamara, []);

  const empezar = async () => {
    setEstado({ tipo: 'escaneando' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      leer();
    } catch {
      setEstado({ tipo: 'error', mensaje: 'No se pudo abrir la cámara' });
    }
  };

  const leer = () => {
    const bucle = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
        bucleRef.current = requestAnimationFrame(bucle);
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      try {
        const jsQR = (await import('jsqr')).default;
        const code = jsQR(img.data, img.width, img.height);
        const prefijo = 'bailanow:recarga:';
        if (code?.data?.startsWith(prefijo)) {
          pararCamara();
          setImporte('');
          setEstado({ tipo: 'importe', nonce: code.data.slice(prefijo.length) });
          return;
        }
      } catch {
        /* jsqr no disponible: se sigue intentando */
      }
      bucleRef.current = requestAnimationFrame(bucle);
    };
    bucleRef.current = requestAnimationFrame(bucle);
  };

  const acreditar = async (nonce: string) => {
    const euros = Number(importe.replace(',', '.'));
    if (!Number.isFinite(euros) || euros <= 0) {
      addToast({ message: 'Pon el importe de la consumición', type: 'error' });
      return;
    }
    setEstado({ tipo: 'enviando' });
    try {
      const r = await canjearQrRecarga(nonce, Math.round(euros * 100));
      setEstado({ tipo: 'hecho', puntos: r.puntos });
    } catch (e) {
      setEstado({
        tipo: 'error',
        mensaje: e instanceof Error ? e.message : 'No se pudo acreditar',
      });
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      <h3 className="font-display font-black text-lg text-gray-900 flex items-center gap-2">
        <Camera className="w-5 h-5 text-brand-orange" /> Acreditar puntos en barra
      </h3>
      <p className="text-sm text-gray-600 mt-1">
        Escanea el código que te enseñe el cliente y teclea el importe de su consumición.
        Cada acreditación queda registrada con tu cuenta.
      </p>

      <video ref={videoRef} playsInline muted className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      {estado.tipo === 'inactivo' && (
        <button
          type="button"
          onClick={empezar}
          className="mt-4 w-full rounded-xl bg-gray-900 text-white font-semibold py-3 hover:bg-gray-800"
        >
          Abrir cámara
        </button>
      )}

      {estado.tipo === 'escaneando' && (
        <div className="mt-4 rounded-xl bg-gray-50 border border-gray-200 p-6 text-center text-gray-600">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-orange" />
          Apunta al código del cliente…
          <button
            type="button"
            onClick={() => {
              pararCamara();
              setEstado({ tipo: 'inactivo' });
            }}
            className="block mx-auto mt-4 text-sm text-gray-500 underline"
          >
            Cancelar
          </button>
        </div>
      )}

      {estado.tipo === 'importe' && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Importe consumido (€)
            <input
              autoFocus
              inputMode="decimal"
              value={importe}
              onChange={(e) => setImporte(e.target.value)}
              placeholder="10,00"
              className="mt-1 w-full rounded-xl border border-gray-300 px-4 py-3 text-lg focus:outline-none focus:ring-2 focus:ring-brand-orange/40"
            />
          </label>
          <button
            type="button"
            onClick={() => acreditar(estado.nonce)}
            className="w-full rounded-xl bg-brand-orange text-white font-semibold py-3"
          >
            Acreditar puntos
          </button>
          <button
            type="button"
            onClick={() => setEstado({ tipo: 'inactivo' })}
            className="w-full text-sm text-gray-500 underline"
          >
            Cancelar
          </button>
        </div>
      )}

      {estado.tipo === 'enviando' && (
        <div className="mt-4 text-center text-gray-600 py-6">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-brand-orange" />
        </div>
      )}

      {estado.tipo === 'hecho' && (
        <div className="mt-4 rounded-xl bg-green-50 border border-green-200 p-5 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-600 mx-auto mb-2" />
          <p className="font-display font-black text-2xl text-green-800">
            +{estado.puntos} puntos
          </p>
          <button
            type="button"
            onClick={() => setEstado({ tipo: 'inactivo' })}
            className="mt-3 text-sm text-green-700 underline"
          >
            Siguiente cliente
          </button>
        </div>
      )}

      {estado.tipo === 'error' && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-200 p-5 text-center">
          <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
          <p className="text-red-800 font-medium">{estado.mensaje}</p>
          <button
            type="button"
            onClick={() => setEstado({ tipo: 'inactivo' })}
            className="mt-3 text-sm text-red-700 underline"
          >
            Volver a intentarlo
          </button>
        </div>
      )}
    </div>
  );
}

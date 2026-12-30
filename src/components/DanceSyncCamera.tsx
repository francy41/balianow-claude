/**
 * DanceSyncCamera — Cámara con sincronización adaptada a 4 dispositivos
 * mobile / tablet / desktop / smart TV
 */
import React, { useRef, useEffect, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Camera, CameraOff, Loader2, AlertCircle, SwitchCamera, FlipHorizontal2, Tv2, Smartphone, Wifi, User2 } from 'lucide-react';
import DanceSyncOverlay from './DanceSyncOverlay';
import DanceAvatarMirror from './DanceAvatarMirror';
import type { GamePhase } from '../hooks/useDanceGameLoop';
import type { SyncScore, Landmark } from '../lib/poseSync';
import type { DeviceType } from '../lib/deviceDetect';

export interface DanceSyncCameraHandle {
  videoEl: HTMLVideoElement | null;
}

interface Props {
  phase: GamePhase;
  countdown: number;
  attemptProgress: number;
  syncScore: SyncScore | null;
  landmarks: Landmark[] | null;
  worldLandmarks?: Landmark[] | null;
  label?: string;
  onCamReady?: (video: HTMLVideoElement) => void;
  onCamOff?: () => void;
  camOn: boolean;
  setCamOn: (v: boolean) => void;
  device?: DeviceType;
  vrmUrl?: string;
  // ── Modo cámara remota (móvil como webcam) ──
  remote?: boolean;
  remoteConnected?: boolean;
  remoteFrame?: string | null;   // miniatura JPEG (dataURL) recibida del móvil
  objectFit?: 'cover' | 'contain'; // recortar (cover) o ver completo (contain)
}

const DanceSyncCamera = forwardRef<DanceSyncCameraHandle, Props>((
  { phase, countdown, attemptProgress, syncScore, landmarks, worldLandmarks, label, onCamReady, onCamOff, camOn, setCamOn,
    device = 'mobile', remote = false, remoteConnected = false, remoteFrame = null, objectFit = 'cover', vrmUrl },
  ref,
) => {
  const videoRef    = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const streamRef   = useRef<MediaStream | null>(null);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [mirror, setMirror]       = useState(true);
  const [facingMode, setFacingMode] = useState<'user'|'environment'>('user');
  const [hasMultiple, setHasMultiple] = useState(false);
  const [dims, setDims] = useState({ w: 320, h: 180 });
  const [avatarMode, setAvatarMode] = useState(false);
  // Se DERIVA en vez de usar el estado a secas: sin modelo VRM no puede haber
  // modo avatar. Si vrmUrl desapareciera estando dentro, el estado seguiría a
  // true, la webcam oculta y el botón de salida no se pinta -> pantalla en
  // blanco sin salida. Derivarlo lo hace imposible por construcción, que es
  // mejor que un efecto que lo corrija después.
  const enAvatar = avatarMode && !!vrmUrl;

  useImperativeHandle(ref, () => ({ videoEl: videoRef.current }));

  // ResizeObserver para dims del canvas overlay
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(es => {
      const e = es[0];
      setDims({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) });
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (mode: 'user'|'environment' = facingMode) => {
    setLoading(true); setError(null); stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        onCamReady?.(videoRef.current);
      }
      setCamOn(true);
      const devs = await navigator.mediaDevices.enumerateDevices();
      setHasMultiple(devs.filter(d => d.kind === 'videoinput').length > 1);
    } catch (e: any) {
      const msg = e?.name === 'NotAllowedError'
        ? 'Permiso de cámara denegado. Actívalo en los ajustes del navegador.'
        : 'No se pudo acceder a la cámara.';
      setError(msg); setCamOn(false);
    } finally { setLoading(false); }
  }, [facingMode, stopStream, setCamOn, onCamReady]);

  const switchCamera = useCallback(() => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next); startCamera(next);
  }, [facingMode, startCamera]);

  const toggleCamera = useCallback(() => {
    if (camOn) { stopStream(); setCamOn(false); onCamOff?.(); }
    else startCamera();
  }, [camOn, stopStream, setCamOn, onCamOff, startCamera]);

  useEffect(() => () => stopStream(), [stopStream]);

  const isTV = device === 'tv';
  const isSyncing = phase === 'attempt' || phase === 'prepare';
  const dims2 = dims;

  // ── MODO REMOTO: el móvil es la cámara, aquí solo mostramos el esqueleto + miniatura ──
  if (remote) {
    return (
      <div ref={containerRef} className={`relative w-full overflow-hidden bg-[#0a0a18] ${isTV ? 'h-full rounded-3xl' : 'h-full rounded-2xl'}`}>
        {/* Miniatura del móvil como fondo (si llega) */}
        {remoteFrame ? (
          <img src={remoteFrame} alt="Tu cámara" className={`absolute inset-0 w-full h-full ${objectFit === 'contain' ? 'object-contain' : 'object-cover'}`} style={{ transform: 'scaleX(-1)' }} />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1a1030] to-[#0a0a18]" />
        )}

        {/* Esqueleto recibido */}
        {remoteConnected && (
          <DanceSyncOverlay
            landmarks={landmarks} syncScore={syncScore}
            phase={phase} countdown={countdown} attemptProgress={attemptProgress}
            width={dims2.w} height={dims2.h} device={device}
          />
        )}

        {/* Etiqueta */}
        {label && (
          <span className={`absolute top-2 left-2 z-20 bg-black/70 text-white font-bold px-3 py-1 rounded-full ${isTV ? 'text-2xl px-6 py-2' : 'text-[11px]'}`}>{label}</span>
        )}

        {/* Badge de estado del enlace */}
        <div className="absolute top-2 right-2 z-20">
          {remoteConnected ? (
            <span className={`flex items-center gap-1.5 bg-green-600/80 text-white font-bold rounded-full ${isTV ? 'text-xl px-6 py-3' : 'text-[10px] px-2 py-1'}`}>
              <Smartphone className={isTV ? 'w-5 h-5' : 'w-3 h-3'} /> Móvil
            </span>
          ) : (
            <span className={`flex items-center gap-1.5 bg-yellow-600/80 text-white font-bold rounded-full ${isTV ? 'text-xl px-6 py-3' : 'text-[10px] px-2 py-1'}`}>
              <Loader2 className={`${isTV ? 'w-5 h-5' : 'w-3 h-3'} animate-spin`} /> …
            </span>
          )}
        </div>

        {/* Si no hay conexión todavía */}
        {!remoteConnected && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-4">
            <Wifi className={`text-white/30 ${isTV ? 'w-20 h-20' : 'w-10 h-10'}`} />
            <p className={`text-white/50 ${isTV ? 'text-2xl' : 'text-sm'}`}>Esperando la cámara de tu móvil…</p>
          </div>
        )}
      </div>
    );
  }

  // ── SMART TV: sin cámara o con webcam externa ──
  if (isTV && !camOn) {
    return (
      <div ref={containerRef} className="relative w-full h-full rounded-3xl overflow-hidden bg-[#0a0a18] flex flex-col items-center justify-center gap-8 border-2 border-white/10">
        <Tv2 className="w-24 h-24 text-white/30" />
        <div className="text-center">
          <p className="text-3xl font-black text-white mb-3">Tu cámara</p>
          <p className="text-xl text-white/50 mb-8 max-w-md">Conecta una webcam o usa la app desde tu móvil para ver tus movimientos</p>
        </div>
        {error && <p className="text-xl text-red-400">{error}</p>}
        <button
          onClick={toggleCamera}
          disabled={loading}
          className="bg-gradient-to-r from-[#ff3e6c] to-[#ff8c42] text-white font-black px-16 py-8 rounded-3xl text-3xl flex items-center gap-4 focus:ring-4 focus:ring-white focus:outline-none hover:scale-105 transition-transform"
        >
          {loading ? <Loader2 className="w-10 h-10 animate-spin" /> : <Camera className="w-10 h-10" />}
          {loading ? 'Activando…' : 'Activar webcam'}
        </button>
        <p className="text-lg text-white/20">La cámara se procesa localmente. Nunca se envía a internet.</p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative w-full overflow-hidden bg-[#0a0a12] ${isTV ? 'h-full rounded-3xl' : 'h-full rounded-2xl'}`}>
      {/* Etiqueta */}
      {label && (
        <div className="absolute top-2 left-2 z-20">
          <span className={`bg-black/70 text-white font-bold px-3 py-1 rounded-full ${isTV ? 'text-2xl px-6 py-2' : 'text-[11px]'}`}>{label}</span>
        </div>
      )}

      {camOn ? (
        <>
          {/* Webcam (siempre activa en background para MediaPipe aunque avatar esté visible) */}
          <video
            ref={videoRef}
            autoPlay playsInline muted
            className={`absolute inset-0 w-full h-full ${objectFit === 'contain' ? 'object-contain' : 'object-cover'} ${enAvatar ? 'opacity-0 pointer-events-none' : ''}`}
            style={{ transform: mirror ? 'scaleX(-1)' : 'none' }}
          />

          {/* Modo avatar 3D: VRM que espeja tus movimientos */}
          {enAvatar && (
            <DanceAvatarMirror
              landmarks={landmarks}
              worldLandmarks={worldLandmarks}
              vrmUrl={vrmUrl}
              width={dims.w}
              height={dims.h}
              side="user"
              className="absolute inset-0"
            />
          )}

          {/* Esqueleto 2D (solo visible cuando NO está en modo avatar) */}
          {!enAvatar && (
            <DanceSyncOverlay
              landmarks={landmarks} syncScore={syncScore}
              phase={phase} countdown={countdown} attemptProgress={attemptProgress}
              width={dims.w} height={dims.h} device={device}
            />
          )}

          {/* Badge SYNC / LIVE */}
          <div className="absolute top-2 right-2 z-20">
            {isSyncing ? (
              <span className={`flex items-center gap-1 bg-[#ff3e6c] text-white font-bold rounded-full animate-pulse ${isTV ? 'text-xl px-6 py-3' : 'text-[10px] px-2 py-1'}`}>
                🎯 SYNC
              </span>
            ) : (
              <span className={`flex items-center gap-1.5 bg-red-600 text-white font-bold rounded-full ${isTV ? 'text-xl px-6 py-3' : 'text-[10px] px-2 py-1'}`}>
                <span className={`bg-white rounded-full animate-pulse ${isTV ? 'w-3 h-3' : 'w-1.5 h-1.5'}`} /> LIVE
              </span>
            )}
          </div>

          {/* Controles */}
          <div className={`absolute z-20 flex gap-2 ${isTV ? 'bottom-4 left-4 gap-4' : 'bottom-2 left-2 gap-1.5'}`}>
            <CtrlBtn onClick={toggleCamera} title="Apagar cámara" isTV={isTV}><CameraOff className={isTV ? 'w-7 h-7' : 'w-3.5 h-3.5'} /></CtrlBtn>
            {!enAvatar && <CtrlBtn onClick={() => setMirror(m => !m)} title="Espejo" active={mirror} isTV={isTV}><FlipHorizontal2 className={isTV ? 'w-7 h-7' : 'w-3.5 h-3.5'} /></CtrlBtn>}
            {hasMultiple && !enAvatar && <CtrlBtn onClick={switchCamera} title="Cambiar cámara" isTV={isTV}><SwitchCamera className={isTV ? 'w-7 h-7' : 'w-3.5 h-3.5'} /></CtrlBtn>}
            {/* Solo si hay un modelo VRM configurado (dance_choreographers.vrm_url
                o site_config.danceflow_vrm_default). Sin él, el botón llevaba a
                un visor que cargaba un modelo de muestra de pixiv desde un
                servidor ajeno: contenido de terceros en una app comercial, y una
                función que se rompe en pantalla el día que ese servidor falle.
                Ofrecer un botón que no lleva a nada es peor que no ofrecerlo. */}
            {vrmUrl && (
              <CtrlBtn onClick={() => setAvatarMode(m => !m)} title={enAvatar ? 'Ver cámara' : 'Ver avatar 3D'} active={enAvatar} isTV={isTV}>
                <User2 className={isTV ? 'w-7 h-7' : 'w-3.5 h-3.5'} />
              </CtrlBtn>
            )}
          </div>
        </>
      ) : (
        /* Pantalla de activar cámara */
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4 text-center gap-3">
          {error ? (
            <>
              <AlertCircle className={isTV ? 'w-20 h-20 text-red-400' : 'w-10 h-10 text-red-400'} />
              <p className={`text-red-300 max-w-xs ${isTV ? 'text-2xl' : 'text-sm'}`}>{error}</p>
            </>
          ) : (
            <>
              <div className={isTV ? 'text-8xl mb-4' : 'text-5xl mb-1'}>📷</div>
              <p className={`text-white/60 max-w-xs ${isTV ? 'text-2xl mb-6' : 'text-sm mb-3'}`}>
                Activa tu cámara para que el sistema detecte tus movimientos y te puntúe
              </p>
            </>
          )}
          <button
            onClick={toggleCamera}
            disabled={loading}
            className={`bg-gradient-to-r from-[#ff3e6c] to-[#ff8c42] text-white font-bold flex items-center gap-2 hover:scale-105 active:scale-95 transition-transform shadow-xl focus:ring-4 focus:ring-white focus:outline-none ${isTV ? 'px-16 py-8 rounded-3xl text-3xl gap-4' : 'px-6 py-3 rounded-2xl text-sm'}`}
          >
            {loading
              ? <><Loader2 className={isTV ? 'w-10 h-10 animate-spin' : 'w-5 h-5 animate-spin'} /> Activando…</>
              : <><Camera className={isTV ? 'w-10 h-10' : 'w-5 h-5'} /> Activar cámara y sincronizar</>}
          </button>
          <p className={`text-white/25 mt-2 ${isTV ? 'text-lg' : 'text-[10px]'}`}>Procesado localmente. Nunca se sube a internet.</p>
        </div>
      )}
    </div>
  );
});

DanceSyncCamera.displayName = 'DanceSyncCamera';

const CtrlBtn: React.FC<{ onClick: () => void; title: string; active?: boolean; isTV?: boolean; children: React.ReactNode }> = ({ onClick, title, active, isTV, children }) => (
  <button onClick={onClick} title={title}
    className={`flex items-center justify-center backdrop-blur-md border border-white/20 transition-all active:scale-90 focus:ring-2 focus:ring-white focus:outline-none ${active ? 'bg-pink-500 text-white' : 'bg-black/40 text-white'} ${isTV ? 'w-16 h-16 rounded-2xl' : 'w-8 h-8 rounded-full'}`}>
    {children}
  </button>
);

export default DanceSyncCamera;

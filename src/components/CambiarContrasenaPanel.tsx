import React, { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, KeyRound } from 'lucide-react';
import { Button, Modal, Input } from './ui';
import { useUIStore } from '../store/appStore';
import { cambiarContrasena, tengoContrasena, requisitos, REGLA_CONTRASENA } from '../lib/contrasena';

/**
 * Cambiar (o crear) la contraseña desde el perfil.
 *
 * Antes solo se podía desde `/auth/reset`, que únicamente se alcanza por el
 * enlace de un correo: en el perfil no había nada.
 *
 * SE ADAPTA A LA CUENTA, y no es un detalle: quien entró con «Continuar con
 * Google» NO tiene contraseña, así que pedirle la actual la dejaría encerrada
 * sin poder crear una. Es un caso real de este proyecto, no hipotético.
 */
const CambiarContrasenaPanel: React.FC = () => {
  const addToast = useUIStore(s => s.addToast);
  const [abierto, setAbierto] = useState(false);
  const [tiene, setTiene] = useState<boolean | null>(null);
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [verActual, setVerActual] = useState(false);
  const [verNueva, setVerNueva] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Se pregunta al abrir, no al montar: así el perfil no hace una consulta de
  // más en cada carga por un panel que casi nadie abre.
  useEffect(() => {
    if (!abierto || tiene !== null) return;
    let vivo = true;
    tengoContrasena().then(r => { if (vivo) setTiene(r); });
    return () => { vivo = false; };
  }, [abierto, tiene]);

  const cerrar = () => {
    if (guardando) return;
    setAbierto(false);
    setActual(''); setNueva(''); setRepetir(''); setError(null);
  };

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    const res = await cambiarContrasena(nueva, tiene ? actual : undefined);
    setGuardando(false);
    if (!res.ok) { setError(res.error || 'No se pudo guardar.'); return; }
    addToast({ type: 'success', message: tiene ? 'Contraseña actualizada.' : 'Contraseña creada. Ya puedes entrar con correo y contraseña.' });
    setTiene(true);
    cerrar();
  };

  const listo =
    REGLA_CONTRASENA.test(nueva) && nueva === repetir && (!tiene || actual.length > 0);

  return (
    <>
      <div className="mt-6 pt-6 border-t border-gray-100">
        <h3 className="font-display font-bold text-gray-900 mb-1 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-accent" /> Contraseña
        </h3>
        <p className="text-sm text-gray-500 mb-3">
          Cambia tu contraseña, o crea una si entras con Google y quieres poder entrar también con tu correo.
        </p>
        <Button variant="outline" size="sm" icon={<Lock className="w-4 h-4" />} onClick={() => setAbierto(true)}>
          Cambiar contraseña
        </Button>
      </div>

      <Modal isOpen={abierto} onClose={cerrar} title={tiene === false ? 'Crear contraseña' : 'Cambiar contraseña'} size="sm">
        {tiene === null ? (
          <p className="text-sm text-gray-500 py-4">Comprobando tu cuenta…</p>
        ) : (
          <div className="space-y-4">
            {!tiene && (
              <p className="text-sm text-gray-600 bg-gray-50 rounded-lg px-3 py-2">
                Tu cuenta se creó con Google, así que todavía no tiene contraseña. Al crear una
                podrás entrar de las dos formas.
              </p>
            )}

            {tiene && (
              <div className="relative">
                <Input
                  label="Contraseña actual"
                  type={verActual ? 'text' : 'password'}
                  value={actual}
                  onChange={e => setActual(e.target.value)}
                  icon={<Lock className="w-4 h-4" />}
                  autoComplete="current-password"
                  disabled={guardando}
                />
                <button type="button" onClick={() => setVerActual(v => !v)}
                  className="absolute right-3 bottom-3 text-ink-tertiary hover:text-gray-600"
                  aria-label={verActual ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                  {verActual ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            <div className="relative">
              <Input
                label={tiene ? 'Contraseña nueva' : 'Contraseña'}
                type={verNueva ? 'text' : 'password'}
                placeholder="Mínimo 8 caracteres"
                value={nueva}
                onChange={e => setNueva(e.target.value)}
                icon={<Lock className="w-4 h-4" />}
                autoComplete="new-password"
                disabled={guardando}
              />
              <button type="button" onClick={() => setVerNueva(v => !v)}
                className="absolute right-3 bottom-3 text-ink-tertiary hover:text-gray-600"
                aria-label={verNueva ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                {verNueva ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {nueva.length > 0 && (
              <div className="space-y-1 -mt-2">
                {requisitos(nueva).map(r => (
                  <div key={r.texto} className="flex items-center gap-1.5">
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 transition-colors ${r.ok ? 'bg-green-500' : 'bg-gray-200'}`} />
                    <span className={`text-[10px] ${r.ok ? 'text-green-600' : 'text-ink-tertiary'}`}>{r.texto}</span>
                  </div>
                ))}
              </div>
            )}

            <Input
              label="Repetir contraseña"
              type="password"
              value={repetir}
              onChange={e => setRepetir(e.target.value)}
              icon={<Lock className="w-4 h-4" />}
              autoComplete="new-password"
              disabled={guardando}
            />
            {repetir.length > 0 && nueva !== repetir && (
              <p className="text-red-500 text-xs -mt-2">Las contraseñas no coinciden</p>
            )}

            {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

            <div className="flex gap-2 justify-end pt-1">
              <Button variant="ghost" onClick={cerrar} disabled={guardando}>Cancelar</Button>
              <Button variant="orange" loading={guardando} disabled={!listo} onClick={guardar}>
                {tiene ? 'Guardar contraseña' : 'Crear contraseña'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

export default CambiarContrasenaPanel;

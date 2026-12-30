import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Button, Modal, Input } from './ui';
import { useUIStore } from '../store/appStore';
import { eliminarMiCuenta } from '../lib/eliminarCuenta';

/**
 * Eliminación de cuenta desde dentro de la app.
 *
 * Google Play lo exige a toda app que permita crear una cuenta: no basta con la
 * página web, tiene que poder iniciarse aquí. Vive en /perfil, que es donde
 * está "Editar perfil" y va detrás de ProtectedRoute.
 *
 * Decisiones de la pantalla, no cosméticas:
 *
 * - SE DICE QUÉ SE CONSERVA, no solo qué se borra. Las facturas y los apuntes
 *   contables se guardan 6 años por obligación legal (art. 30 del Código de
 *   Comercio), y enterarse de eso DESPUÉS de borrar la cuenta es justo lo que
 *   genera una reclamación. Lo mismo con las fichas de locales: no se destruyen.
 * - HAY QUE ESCRIBIR "ELIMINAR". Un doble clic en un botón rojo es un accidente
 *   a un dedo de distancia, y esto no tiene vuelta atrás.
 * - No se pide la contraseña: la sesión abierta ya es la prueba de identidad, y
 *   pedirla obligaría a manejarla aquí sin ninguna ganancia.
 */
const EliminarCuentaPanel: React.FC = () => {
  const navigate = useNavigate();
  const addToast = useUIStore(s => s.addToast);
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cerrar = () => {
    if (enviando) return;
    setAbierto(false);
    setTexto('');
    setError(null);
  };

  const confirmar = async () => {
    setEnviando(true);
    setError(null);
    const res = await eliminarMiCuenta(texto.trim().toUpperCase());
    setEnviando(false);

    if (!res.ok) {
      setError(res.error || 'No se pudo eliminar la cuenta.');
      return;
    }

    // Se dice la verdad si algún fichero no se pudo quitar, en vez de dar el
    // borrado por completo: la cuenta sí se ha eliminado.
    addToast({
      type: res.ficherosNoBorrados ? 'warning' : 'success',
      message: res.ficherosNoBorrados
        ? 'Cuenta eliminada. Algunos archivos no se pudieron borrar; escríbenos a hola@bailanow.com.'
        : 'Tu cuenta se ha eliminado.',
    });
    navigate('/', { replace: true });
  };

  return (
    <>
      <div className="mt-6 pt-6 border-t border-gray-100">
        <h3 className="font-display font-bold text-gray-900 mb-1 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" /> Eliminar mi cuenta
        </h3>
        <p className="text-sm text-gray-500 mb-3">
          Borra tu perfil y tu contenido de BailaNow. No se puede deshacer.{' '}
          <Link to="/legal/eliminar-cuenta" className="text-accent underline">
            Qué se borra y qué se conserva
          </Link>
        </p>
        <Button
          variant="outline"
          size="sm"
          icon={<Trash2 className="w-4 h-4" />}
          className="!border-red-500 !text-red-600 hover:!bg-red-600 hover:!text-white"
          onClick={() => setAbierto(true)}
        >
          Eliminar mi cuenta
        </Button>
      </div>

      <Modal isOpen={abierto} onClose={cerrar} title="Eliminar tu cuenta" size="md">
        <div className="space-y-4 text-sm">
          <p className="text-gray-700">
            Esta acción <strong>no se puede deshacer</strong>.
          </p>

          <div>
            <p className="font-bold text-gray-900 mb-1">Se elimina</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-0.5">
              <li>Tu perfil, tu foto y tus datos de contacto</li>
              <li>Tus publicaciones, comentarios y «me gusta» del muro</li>
              <li>Tus mensajes, tus matches y tus presencias en locales</li>
              <li>Tus reseñas de baile y tus vídeos del estudio coreográfico</li>
              <li>Los anuncios y servicios que hayas publicado</li>
            </ul>
          </div>

          <div>
            <p className="font-bold text-gray-900 mb-1">Se conserva</p>
            <ul className="list-disc pl-5 text-gray-600 space-y-0.5">
              <li>
                Las facturas y los apuntes contables de tus pagos, <strong>6 años</strong>,
                porque la ley obliga a guardarlos. Dejan de estar asociados a ti.
              </li>
              <li>
                Las fichas de locales o eventos que hayas creado: no se borran, se quedan
                sin propietario.
              </li>
            </ul>
          </div>

          <p className="text-gray-500">
            Más detalle en{' '}
            <Link to="/legal/eliminar-cuenta" className="text-accent underline" onClick={cerrar}>
              Eliminar tu cuenta
            </Link>
            .
          </p>

          <div>
            <Input
              label="Escribe ELIMINAR para confirmar"
              value={texto}
              onChange={e => setTexto(e.target.value)}
              placeholder="ELIMINAR"
              autoComplete="off"
              disabled={enviando}
            />
          </div>

          {error && (
            <p className="text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex gap-2 justify-end pt-2">
            <Button variant="ghost" onClick={cerrar} disabled={enviando}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 className="w-4 h-4" />}
              loading={enviando}
              disabled={texto.trim().toUpperCase() !== 'ELIMINAR'}
              onClick={confirmar}
            >
              Eliminar definitivamente
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default EliminarCuentaPanel;

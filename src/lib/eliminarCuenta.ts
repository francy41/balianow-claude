import { supabase } from './supabase';

/**
 * Eliminación de la propia cuenta, iniciada desde dentro de la app.
 *
 * Google Play lo exige a toda app que permita crear una cuenta, y no basta con
 * la página web (/legal/eliminar-cuenta): hacen falta las dos.
 *
 * El trabajo de verdad lo hace `eliminar_mi_cuenta()` en la base de datos, que
 * conserva la contabilidad desatándola en vez de borrarla y deja las fichas de
 * locales y eventos sin reclamar en lugar de destruirlas. Aquí solo queda la
 * parte que SQL no puede hacer.
 */

export type ResultadoBorrado = {
  ok: boolean;
  /** Mensaje para la persona. Vacío si todo fue bien. */
  error?: string;
  /** Ficheros que no se pudieron quitar. La cuenta se borra igual. */
  ficherosNoBorrados?: number;
};

/**
 * Quita los ficheros que subió la persona.
 *
 * POR QUE ESTO NO ESTA EN LA FUNCION SQL: Supabase prohíbe el `delete` directo
 * sobre `storage.objects` con un trigger propio —
 *   "Direct deletion from storage tables is not allowed. Use the Storage API
 *    instead."
 * — porque borrar la fila dejaría el fichero huérfano en el almacén. Se
 * descubrió ejecutándolo; leyendo el código el `delete` parecía correcto.
 *
 * Las rutas salen de `mis_ficheros()`, que lee `storage.objects.owner`. No se
 * adivinan: `choreo-moves` usa `<uid>/...` pero `uploadHelper` usa
 * `<carpeta>/<nombre>`, así que una regla por prefijo dejaría ficheros atrás.
 */
async function quitarMisFicheros(): Promise<number> {
  const { data, error } = await supabase.rpc('mis_ficheros');
  if (error || !Array.isArray(data)) {
    console.warn('[eliminarCuenta] no se pudo listar los ficheros', error?.message);
    return -1;
  }

  const porBucket = new Map<string, string[]>();
  for (const f of data as Array<{ bucket: string; ruta: string }>) {
    if (!f?.bucket || !f?.ruta) continue;
    const rutas = porBucket.get(f.bucket) || [];
    rutas.push(f.ruta);
    porBucket.set(f.bucket, rutas);
  }

  let fallidos = 0;
  for (const [bucket, rutas] of porBucket) {
    const { error: errBorrado } = await supabase.storage.from(bucket).remove(rutas);
    if (errBorrado) {
      console.warn(`[eliminarCuenta] ${bucket}: ${errBorrado.message}`);
      fallidos += rutas.length;
    }
  }
  return fallidos;
}

/**
 * Elimina la cuenta de quien tiene la sesión abierta.
 *
 * El orden importa: primero los ficheros, porque después de borrar la cuenta ya
 * no hay sesión con la que pedirle nada a Storage.
 *
 * Si los ficheros no se pueden quitar, la cuenta SE BORRA IGUAL y se informa.
 * Bloquear el borrado por un fallo de almacenamiento sería negarle a alguien un
 * derecho por un problema que no es suyo; los ficheros quedan inalcanzables de
 * todos modos (el perfil desaparece y las URLs firmadas caducan).
 */
export async function eliminarMiCuenta(confirmacion: string): Promise<ResultadoBorrado> {
  if (confirmacion !== 'ELIMINAR') {
    return { ok: false, error: 'Escribe ELIMINAR para confirmar.' };
  }

  const { data: sesion } = await supabase.auth.getSession();
  if (!sesion?.session) {
    return { ok: false, error: 'Tu sesión ha caducado. Vuelve a entrar e inténtalo otra vez.' };
  }

  const fallidos = await quitarMisFicheros();

  const { error } = await supabase.rpc('eliminar_mi_cuenta', { p_confirmacion: 'ELIMINAR' });

  if (error) {
    // 42501 es el único caso con un mensaje útil para la persona: la función
    // rechaza a propósito las cuentas de administración.
    const esAdmin = error.message?.includes('administracion') || error.message?.includes('administración');
    return {
      ok: false,
      error: esAdmin
        ? 'Esta cuenta tiene permisos de administración y no se puede eliminar desde aquí. Escribe a hola@bailanow.com.'
        : 'No se pudo eliminar la cuenta. Inténtalo otra vez o escribe a hola@bailanow.com.',
    };
  }

  // La cuenta ya no existe, así que el token guardado en el navegador no sirve
  // para nada. Se limpia para que la app no se quede creyendo que hay sesión.
  // `signOut` puede fallar (el usuario ya no existe en el servidor) y da igual.
  try {
    await supabase.auth.signOut();
  } catch {
    /* la cuenta ya está borrada; esto solo limpia el navegador */
  }

  return { ok: true, ficherosNoBorrados: fallidos > 0 ? fallidos : undefined };
}

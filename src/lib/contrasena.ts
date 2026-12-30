import { supabase } from './supabase';

/**
 * Cambiar o crear la contraseña desde el perfil.
 *
 * Hasta ahora la única forma de poner una contraseña era `/auth/reset`, que
 * solo se alcanza por el enlace de un correo. Funciona, pero depende de que
 * alguien conozca esa URL: en el perfil no había nada.
 */

/** Mínimo 8 caracteres, al menos una letra y al menos un número. */
export const REGLA_CONTRASENA = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

/** Los tres requisitos, para pintarlos uno a uno mientras se escribe. */
export const requisitos = (v: string) => [
  { ok: v.length >= 8, texto: 'Mínimo 8 caracteres' },
  { ok: /[A-Za-z]/.test(v), texto: 'Al menos una letra' },
  { ok: /\d/.test(v), texto: 'Al menos un número' },
];

/**
 * ¿La cuenta tiene ya una contraseña?
 *
 * Una cuenta creada con «Continuar con Google» NO la tiene, y pedirle la
 * actual la dejaría encerrada. No se puede deducir de `user.identities` con
 * fiabilidad, así que lo dice la base de datos.
 */
export async function tengoContrasena(): Promise<boolean> {
  const { data, error } = await supabase.rpc('tengo_contrasena');
  if (error) {
    console.warn('[contrasena] no se pudo comprobar', error.message);
    // Ante la duda se pide la actual: es el camino seguro. Quien no la tenga
    // sigue teniendo /auth/reset, que no la pide.
    return true;
  }
  return data === true;
}

export type ResultadoContrasena = { ok: boolean; error?: string };

/**
 * Cambia la contraseña. Si la cuenta ya tenía una, se exige la actual.
 *
 * POR QUE SE COMPRUEBA LA ACTUAL A MANO: `updateUser({ password })` de Supabase
 * NO la verifica — con la sesión abierta basta. Sin esta comprobación, quien se
 * encontrase un móvil desbloqueado podría cambiar la contraseña y quedarse con
 * la cuenta. Se verifica iniciando sesión con ella, que es la única forma desde
 * el cliente de saber si es correcta sin mandarla a ningún sitio nuevo.
 */
export async function cambiarContrasena(
  nueva: string,
  actual?: string,
): Promise<ResultadoContrasena> {
  if (!REGLA_CONTRASENA.test(nueva)) {
    return { ok: false, error: 'La contraseña debe tener al menos 8 caracteres, una letra y un número.' };
  }

  const { data: ses } = await supabase.auth.getSession();
  const correo = ses?.session?.user?.email;
  if (!correo) {
    return { ok: false, error: 'Tu sesión ha caducado. Vuelve a entrar e inténtalo otra vez.' };
  }

  if (actual !== undefined) {
    if (actual === nueva) {
      return { ok: false, error: 'La contraseña nueva tiene que ser distinta de la actual.' };
    }
    // Reautenticación. Devuelve una sesión nueva para la MISMA persona, así que
    // no cierra nada ni cambia de cuenta.
    const { error: errActual } = await supabase.auth.signInWithPassword({
      email: correo,
      password: actual,
    });
    if (errActual) {
      return { ok: false, error: 'La contraseña actual no es correcta.' };
    }
  }

  const { error } = await supabase.auth.updateUser({ password: nueva });
  if (error) {
    // Supabase rechaza la igual a la anterior y las filtradas, si está activada
    // la protección. Su mensaje es más útil que uno genérico, pero viene en
    // inglés, así que se traducen los dos casos que se dan de verdad.
    const m = error.message || '';
    if (/should be different/i.test(m)) {
      return { ok: false, error: 'La contraseña nueva tiene que ser distinta de la actual.' };
    }
    if (/pwned|compromised|leaked/i.test(m)) {
      return { ok: false, error: 'Esa contraseña aparece en filtraciones conocidas. Elige otra.' };
    }
    return { ok: false, error: 'No se pudo guardar la contraseña. Inténtalo otra vez.' };
  }

  return { ok: true };
}

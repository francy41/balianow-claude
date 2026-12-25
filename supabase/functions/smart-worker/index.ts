// Supabase Edge Function — smart-worker (RETIRADA)
//
// Igual que `create-checkout`: estaba DESPLEGADA Y ACTIVA desde agosto de 2026
// pero NO existía en el repositorio. Al recuperar su código (25/12/2026)
// resultó ser una COPIA ANTIGUA de `send-email`: mismas plantillas, mismo CORS,
// mismo limitador, y hasta el mismo `console.error('[send-email]')` sin
// renombrar. Nadie la llama: no hay una sola referencia en `src/` ni en el
// resto de funciones.
//
// Por qué se apaga en vez de arreglarla:
//
//  1. Es una segunda puerta a la clave de Resend, y nadie la mantiene. Cada
//     endurecimiento que ha recibido `send-email` desde agosto —el escapado de
//     las plantillas de administración, `contarReportes`, el caso `default` sin
//     contenido libre— no está aquí. Dos copias de la misma función divergen
//     siempre, y la que nadie mira es la que acaba siendo el agujero.
//
//  2. `verify_jwt: true` no protegía nada. No significa "usuario con sesión":
//     la clave anon es un JWT válido firmado por el proyecto, y va dentro del
//     paquete del navegador. Lo dice la documentación de Supabase con todas
//     las letras: "The verify_jwt check alone doesn't authenticate a caller
//     that sends only an API key". O sea: cualquiera en internet.
//
//  3. Lo que se podía hacer con ella: el destinatario (`to`) sale de la
//     petición y, en las plantillas de usuario, el contenido también iba en
//     crudo. Es un relay — correo con la imagen de BailaNow, desde el dominio
//     real de BailaNow, con el texto y los enlaces que elija quien llame. El
//     daño no es solo el phishing: quema la reputación del dominio, y con ella
//     caen los correos que sí importan (altas, recibos, reclamaciones).
//
// El escapado se ha arreglado en `send-email`, que es la que está viva y sí se
// usa. Aquí no hacía falta arreglar nada porque aquí no hace falta la función.
//
// No se borra, se apaga: si algo que no hemos visto la llamara, queremos
// enterarnos por los registros. Para mandar correo, `send-email`.

import { getCorsHeaders } from '../_shared/cors.ts';

Deno.serve((req: Request) => {
  const corsH = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsH });

  console.warn('[smart-worker] Llamada a una funcion retirada desde', req.headers.get('origin') ?? 'origen desconocido');

  return new Response(
    JSON.stringify({
      error: 'Esta función ya no está disponible. Usa send-email.',
      retirada: true,
    }),
    { status: 410, headers: { ...corsH, 'Content-Type': 'application/json' } },
  );
});

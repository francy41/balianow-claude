// Supabase Edge Function — create-checkout (RETIRADA)
//
// Esta función estaba DESPLEGADA Y ACTIVA en producción desde el 30/04/2026
// pero NO existía en el repositorio: código cobrando que nadie podía revisar.
// Al recuperarla de Supabase (25/12/2026) resultó tener cuatro problemas:
//
//  1. El precio venía del cliente: `unit_amount: Math.round(amount * 100)`
//     con `amount` sacado del body. El mismo agujero que se cerró en Stripe y
//     en PayPal, pero en una función que nadie había mirado.
//  2. `success_url` y `cancel_url` también venían del cliente: una redirección
//     abierta. Se podía montar un checkout de Stripe con la marca BailaNow
//     que al terminar devolviese al usuario al sitio del atacante.
//  3. Ni CORS restringido ni límite de peticiones, al contrario que el resto
//     de funciones de cobro.
//  4. Nada ataba el pago a un usuario: sin `client_reference_id` ni
//     `metadata.userId`, un cobro completado no se podía asociar a nadie.
//
// Y sobre todo: NO LA LLAMA NADIE. No hay una sola referencia en `src/`, la
// tabla `contracts` que presupone está vacía, y el flujo de contratos de
// servicio nunca se construyó. Era un prototipo olvidado.
//
// No se borra, se apaga: si algo que no hemos visto la llamara, queremos
// enterarnos por los registros en vez de que siga cobrando importes que elige
// quien llama. Para resucitar el flujo de contratos, partir de
// `create-subscription-checkout`, que sí lee el precio de la base de datos.

import { getCorsHeaders } from '../_shared/cors.ts';

Deno.serve((req: Request) => {
  const corsH = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsH });

  console.warn('[create-checkout] Llamada a una funcion retirada desde', req.headers.get('origin') ?? 'origen desconocido');

  return new Response(
    JSON.stringify({
      error: 'Esta forma de pago ya no está disponible.',
      retirada: true,
    }),
    { status: 410, headers: { ...corsH, 'Content-Type': 'application/json' } },
  );
});

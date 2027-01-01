// Supabase Edge Function — tmp-resend-setup (RETIRADA)
//
// La desplegué yo (Claude) el 26/12/2026 para una sola cosa: preguntarle a la
// API de Resend por el estado real del dominio, porque su error 403 decía que
// `bailanow.com` no estaba verificado y resultó ser falso — lo que fallaba era
// `EMAIL_FROM`, que caía a `onboarding@resend.dev`. Ver «El correo YA SALE» en
// CLAUDE.md. Cumplió su función ese mismo día.
//
// Y se quedó ACTIVA seis días, con la clave de Resend a mano y sin fuente en
// el repositorio. Eso es EXACTAMENTE el patrón de `smart-worker` y de
// `create-checkout`: una función viva que nadie mira acaba siendo el agujero.
// Una función de diagnóstico no es menos peligrosa por llamarse `tmp-`; es más
// peligrosa, porque el nombre promete una limpieza que nadie hace.
//
// No se borra, se apaga, por la misma razón que las otras dos: si algo que no
// hemos visto la llamara, queremos enterarnos por los registros. Para volver a
// consultar el estado de Resend, usar su API directamente con la clave desde
// un sitio controlado, no dejando un endpoint público desplegado.

Deno.serve((req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok');

  console.warn(
    '[tmp-resend-setup] Llamada a una funcion retirada desde',
    req.headers.get('origin') ?? 'origen desconocido',
  );

  return new Response(
    JSON.stringify({
      error: 'Esta función de diagnóstico fue retirada.',
      retirada: true,
    }),
    { status: 410, headers: { 'Content-Type': 'application/json' } },
  );
});

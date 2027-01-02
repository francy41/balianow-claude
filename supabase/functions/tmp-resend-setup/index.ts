// RETIRADA el 2/1/2027. Devuelve 410 y registra quién llama.
//
// Se desplegó el 26/12/2026 para preguntarle a la API de Resend por el estado
// real del dominio, cuando su 403 hacía creer que faltaba verificarlo. Cumplió
// su cometido —el dominio estaba verificado desde mayo y lo que fallaba era el
// remitente por defecto— y se quedó viva. Una función temporal que nadie
// mantiene es exactamente lo que fue `smart-worker`: una segunda puerta a la
// clave de Resend, divergiendo en silencio de la función buena.
//
// No se borra, se apaga: si algo la estuviera llamando, aquí queda el rastro.
// Para volver a consultar el estado del dominio, usar la API de Resend
// directamente con la clave del proyecto; no hace falta una función desplegada.

Deno.serve((req) => {
  console.warn('[tmp-resend-setup] llamada a una función retirada', {
    metodo: req.method,
    origen: req.headers.get('origin') ?? '(sin origen)',
    agente: req.headers.get('user-agent') ?? '(sin agente)',
  });

  return new Response(
    JSON.stringify({
      error: 'gone',
      mensaje: 'tmp-resend-setup se retiró el 2/1/2027. Era una sonda temporal.',
    }),
    { status: 410, headers: { 'Content-Type': 'application/json' } },
  );
});

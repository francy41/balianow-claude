// Supabase Edge Function — Stripe Checkout para recargar puntos del match
// POST /functions/v1/create-points-checkout
//
// Body: { packId: 'puntos_10' | 'puntos_20' | 'puntos_50' }
// Returns: { url } | { notConfigured: true }
//
// El navegador dice QUÉ pack compra; cuánto cuesta y cuántos puntos da lo dice
// `puntos_packs` leída con la clave de servicio. Si el cliente manda un precio
// o un número de puntos, se ignoran: ese fue el agujero que tuvieron las tres
// funciones de cobro hasta noviembre de 2026.
//
// Los puntos NO se acreditan aquí. Los acredita el webhook de Stripe cuando el
// cobro está confirmado, llamando a `acreditar_recarga_puntos()`. Acreditarlos
// al crear la sesión regalaría puntos a quien abre el checkout y no paga.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';
import { checkRateLimit } from '../_shared/rateLimit.ts';

const SECRET = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
const APP_URL = Deno.env.get('APP_URL') ?? 'https://www.bailanow.com';

serve(async (req) => {
  const corsH = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsH });

  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { ...corsH, 'Content-Type': 'application/json' },
    });

  const rl = checkRateLimit(req, { max: 10, windowMs: 60_000, keyPrefix: 'points-checkout' });
  if (!rl.ok) return rl.response;

  if (!SECRET || SECRET.includes('XXXX')) return json({ notConfigured: true });

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'No autorizado' }, 401);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: 'No autorizado' }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Cuerpo invalido' }, 400); }

  const packId = String(body.packId ?? '');
  if (!/^[a-z0-9_]{3,40}$/.test(packId)) return json({ error: 'Pack invalido' }, 400);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  // Una cuenta suspendida no compra puntos para seguir contactando a gente.
  const { data: suspendido } = await admin.rpc('esta_suspendido', { p_user: user.id });
  if (suspendido === true) return json({ error: 'Cuenta suspendida' }, 403);

  const { data: pack } = await admin
    .from('puntos_packs')
    .select('pack_id, nombre, precio, currency, puntos, activo')
    .eq('pack_id', packId)
    .maybeSingle();

  if (!pack || pack.activo === false) return json({ error: 'Pack no disponible' }, 400);

  const precio = Number(pack.precio);
  if (!Number.isFinite(precio) || precio <= 0 || precio > 500) {
    return json({ error: 'Pack sin precio valido' }, 400);
  }
  const currency = String(pack.currency ?? 'eur').toLowerCase();

  const stripe = new Stripe(SECRET, {
    apiVersion: '2023-10-16',
    httpClient: Stripe.createFetchHttpClient(),
  });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{
        quantity: 1,
        price_data: {
          currency,
          unit_amount: Math.round(precio * 100),
          product_data: {
            name: `BailaNow — ${pack.nombre}`,
            description: 'Puntos para dar like y conversar en los locales. No son dinero ni se pueden retirar.',
          },
        },
      }],
      customer_email: user.email ?? undefined,
      // El webhook lee de aquí a quién acreditar y qué pack. Nunca del cliente.
      metadata: { type: 'points', userId: user.id, packId: pack.pack_id },
      success_url: `${APP_URL}/pago-exitoso?type=points&pack=${encodeURIComponent(pack.pack_id)}`,
      cancel_url: `${APP_URL}/venues`,
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('[create-points-checkout] stripe error');
    return json({ error: (err as Error).message || 'Error creando la sesion de pago' }, 400);
  }
});

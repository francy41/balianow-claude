// Supabase Edge Function — PayPal Create Order
// POST /functions/v1/create-paypal-order

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';
import { checkRateLimit } from '../_shared/rateLimit.ts';

const PAYPAL_BASE = Deno.env.get('PAYPAL_ENV') === 'production'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

// El tipo lo resuelve la base de datos (`comision_para_venta`), igual que en
// create-payment-intent. Este valor solo entra si la consulta falla.
const TIPO_DE_RESPALDO = 15;

// `services.category` es texto libre, así que el concepto se deduce de él.
const conceptoDe = (categoria: unknown): string => {
  const c = String(categoria ?? '').toLowerCase();
  if (c.includes('clase') || c.includes('curso') || c.includes('taller')) return 'course';
  return 'default';
};
const MIN_AMOUNT = 0.50;
const MAX_AMOUNT = 9999;

async function getPayPalToken(): Promise<string> {
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID') ?? '';
  const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? '';
  if (!clientId || !clientSecret) throw new Error('PayPal credentials not configured');

  const credentials = btoa(`${clientId}:${clientSecret}`);
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = await res.json();
  if (!data.access_token) throw new Error('Failed to get PayPal token');
  return data.access_token;
}

serve(async (req) => {
  const corsH = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsH });

  // ── RATE LIMIT ─────────────────────────────────────────────
  const rl = checkRateLimit(req, { max: 10, windowMs: 60_000, keyPrefix: 'pp' });
  if (!rl.ok) return rl.response;

  // ── AUTH CHECK ─────────────────────────────────────────────
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), {
      status: 401, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), {
      status: 401, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  // ── INPUT VALIDATION ───────────────────────────────────────
  let body: { amount?: unknown; currency?: unknown; items?: unknown; userId?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Cuerpo de solicitud inválido' }), {
      status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  const { currency = 'EUR', items, userId } = body;

  // El importe que llegue en la petición se IGNORA, igual que en
  // create-payment-intent. Antes se cobraba `body.amount` y se usaba
  // `item.price` del carrito: bastaba con abrir las herramientas del
  // navegador para pagar 0,50 € por un servicio de 500 €, y `sellerId`
  // también venía del cliente, así que la comisión se podía desviar a
  // otra cuenta. El total y el vendedor se calculan más abajo contra
  // la tabla `services`.

  const ALLOWED_CURRENCIES = ['EUR', 'USD', 'GBP'];
  if (typeof currency !== 'string' || !ALLOWED_CURRENCIES.includes(currency.toUpperCase())) {
    return new Response(JSON.stringify({ error: 'Moneda no soportada' }), {
      status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return new Response(JSON.stringify({ error: 'Lista de artículos inválida' }), {
      status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  if (typeof userId !== 'string' || userId !== user.id) {
    return new Response(JSON.stringify({ error: 'No autorizado' }), {
      status: 403, headers: { ...corsH, 'Content-Type': 'application/json' },
    });
  }

  // ── BUSINESS LOGIC ─────────────────────────────────────────
  try {
    // El cliente dice QUÉ compra; cuánto cuesta y de quién es lo dice la
    // base de datos.
    const serviceIds = (items as any[]).map((i) => (i && typeof i.serviceId === 'string' ? i.serviceId : null));
    if (serviceIds.some((id) => !id)) {
      return new Response(JSON.stringify({ error: 'Artículo inválido en el carrito' }), {
        status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );
    const { data: servicios } = await admin
      .from('services')
      .select('id, title, name, price, artist_id, owner_id, user_id, category')
      .in('id', serviceIds as string[]);

    const porId = new Map((servicios ?? []).map((s: any) => [String(s.id), s]));
    if (porId.size !== new Set(serviceIds).size) {
      return new Response(JSON.stringify({ error: 'Algún servicio del carrito ya no existe' }), {
        status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
      });
    }

    // Agrupado por vendedor Y concepto, igual que create-payment-intent. Con
    // una sola clave por vendedor se aplicaba el concepto del PRIMER servicio
    // del carrito a todos los suyos: hoy no se nota porque los tipos coinciden,
    // pero el dia que cursos suba a 20% las dos pasarelas cobrarian distinto
    // sobre el mismo carrito.
    const sellerMap = new Map<string, { sid: string; name: string; gross: number; concepto: string }>();
    const lineas: { nombre: string; importe: number }[] = [];
    let totalCents = 0;
    for (const id of serviceIds as string[]) {
      const s: any = porId.get(id);
      const precio = Number(s.price);
      if (!Number.isFinite(precio) || precio <= 0) {
        return new Response(JSON.stringify({ error: 'Servicio sin precio válido' }), {
          status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
        });
      }
      const sid = String(s.artist_id ?? s.owner_id ?? s.user_id ?? '');
      if (!sid) {
        return new Response(JSON.stringify({ error: 'Servicio sin vendedor asignado' }), {
          status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
        });
      }
      const itemCents = Math.round(precio * 100);
      totalCents += itemCents;
      const concepto = conceptoDe(s.category);
      const clave = `${sid}|${concepto}`;
      const prev = sellerMap.get(clave);
      if (prev) prev.gross += itemCents / 100;
      else sellerMap.set(clave, { sid, name: '', gross: itemCents / 100, concepto });
      lineas.push({ nombre: String(s.title ?? s.name ?? 'Servicio BailaNow'), importe: itemCents / 100 });
    }

    const amount = totalCents / 100;
    if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      return new Response(JSON.stringify({ error: 'Importe fuera de rango permitido' }), {
        status: 400, headers: { ...corsH, 'Content-Type': 'application/json' },
      });
    }

    const token = await getPayPalToken();
    const appUrl = Deno.env.get('APP_URL') ?? 'https://www.bailanow.com';

    const order = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': `bailanow-${user.id}-${Date.now()}`,
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          amount: {
            currency_code: currency.toUpperCase(),
            value: amount.toFixed(2),
            breakdown: {
              item_total: { currency_code: currency.toUpperCase(), value: amount.toFixed(2) },
            },
          },
          items: lineas.map((l) => ({
            // Nombre e importe salen de la base de datos, no del carrito.
            name: l.nombre.replace(/<[^>]*>/g, '').slice(0, 127) || 'Servicio BailaNow',
            unit_amount: {
              currency_code: currency.toUpperCase(),
              value: l.importe.toFixed(2),
            },
            quantity: '1',
            category: 'DIGITAL_GOODS',
          })),
          description: `BailaNow — ${lineas.length} servicio(s)`,
          custom_id: user.id, // Use verified user.id, not body userId
          soft_descriptor: 'BAILANOW',
        }],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: 'BailaNow',
              locale: 'es-ES',
              landing_page: 'LOGIN',
              user_action: 'PAY_NOW',
              return_url: `${appUrl}/pago-exitoso`,
              cancel_url: `${appUrl}/promocionate`,
            },
          },
        },
      }),
    });

    const orderData = await order.json();
    if (!order.ok) {
      console.error('[create-paypal-order] PayPal API error:', orderData);
      throw new Error('Error al crear la orden en PayPal');
    }

    // EN CENTIMOS ENTEROS, igual que Stripe. Antes iba en euros con dos
    // decimales, así que la MISMA columna `transactions.seller_breakdown`
    // llevaba una unidad por pasarela. El reparto divide entre 100, así que una
    // venta por PayPal habría pagado la centésima parte de lo que toca, sin un
    // solo error a la vista. Si se vuelve a tocar, que siga en céntimos.
    const sellerBreakdown: Array<Record<string, unknown>> = [];
    for (const [clave, s] of sellerMap.entries()) {
      const concepto = s.concepto;
      let pct = TIPO_DE_RESPALDO;
      const { data: p, error: errP } = await admin
        .rpc('comision_para_venta', { p_vendedor: s.sid, p_concepto: concepto });
      if (errP || p === null || p === undefined || !Number.isFinite(Number(p))) {
        console.error('[create-paypal-order] No se pudo leer la comision de', clave, errP?.message);
      } else { pct = Number(p); }
      const grossCent = Math.round(Number(s.gross) * 100);
      const commissionCent = Math.round(grossCent * pct / 100);
      sellerBreakdown.push({
        sellerId: s.sid,
        sellerName: s.name,
        gross: grossCent,
        commission: commissionCent,
        net: grossCent - commissionCent,
        rate: pct,
        concepto,
      });
    }

    // Se guarda el reparto AQUÍ, calculado en el servidor. capture-paypal-order
    // lo lee de esta tabla e ignora lo que mande el navegador: antes acreditaba
    // los monederos con los importes del cliente y se podía crear dinero.
    const { error: errGuardar } = await admin
      .from('paypal_order_breakdown')
      .insert({ order_id: orderData.id, user_id: user.id, total: amount, breakdown: sellerBreakdown });
    if (errGuardar) {
      console.error('[create-paypal-order] No se pudo guardar el reparto:', errGuardar.message);
      return new Response(
        JSON.stringify({ error: 'Error al preparar el pago. Inténtalo de nuevo.' }),
        { status: 500, headers: { ...corsH, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        orderId: orderData.id,
        status: orderData.status,
        links: orderData.links,
        // Suma exacta de las comisiones del reparto, no un tipo plano sobre el
        // total: con tipos distintos por concepto las dos cifras no coinciden.
        platformFee: sellerBreakdown.reduce((a, s) => a + Number(s.commission ?? 0), 0) / 100,
        sellerBreakdown,
      }),
      { headers: { ...corsH, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('[create-paypal-order] Error:', err instanceof Error ? err.message : err);
    return new Response(
      JSON.stringify({ error: 'Error al procesar el pago. Inténtalo de nuevo.' }),
      { status: 500, headers: { ...corsH, 'Content-Type': 'application/json' } }
    );
  }
});

// Supabase Edge Function — Stripe Webhook
// Escucha eventos de Stripe y registra transacciones en Supabase
// Configura en: https://dashboard.stripe.com/webhooks
// URL: https://<project>.supabase.co/functions/v1/stripe-webhook

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

serve(async (req) => {
  const corsH = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsH });

  // Stripe webhooks come from Stripe servers, not browsers — no need for CORS,
  // but we still validate the signature before processing anything.
  const signature = req.headers.get('stripe-signature');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';

  if (!webhookSecret) {
    console.error('[stripe-webhook] STRIPE_WEBHOOK_SECRET not configured');
    return new Response(JSON.stringify({ error: 'Server misconfiguration' }), { status: 500 });
  }

  const body = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature!, webhookSecret);
  } catch (err) {
    // Only log the type, not the full error (may contain key material)
    console.error('[stripe-webhook] Signature verification failed');
    return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 400 });
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object as Stripe.PaymentIntent;
      const { userId, sellerBreakdown } = pi.metadata;

      const breakdown = JSON.parse(sellerBreakdown || '[]');

      // Antes se ponía `id: pi.id`, pero `transactions.id` es uuid y el de
      // Stripe es `pi_...`: el insert fallaba siempre, nadie comprobaba el
      // error, y el monedero se acreditaba sin dejar rastro contable. El id
      // del proveedor va en `provider_id`, que además es único: si Stripe
      // reenvía el mismo evento, el insert choca en vez de duplicar la fila.
      const { data: txFila, error: errTx } = await supabase.from('transactions').insert({
        user_id: userId,
        amount: pi.amount / 100,
        currency: pi.currency,
        type: 'payment',
        status: 'completed',
        provider: 'stripe',
        provider_id: pi.id,
        seller_breakdown: breakdown,
        // Quién vendió la operación, si la trajo un RRPP o un promotor. No se
        // puede deducir después, así que si no viaja aquí se pierde.
        vendedor_user_id: typeof pi.metadata.vendedorId === 'string' && pi.metadata.vendedorId
          ? pi.metadata.vendedorId : null,
        description: `Pago de ${pi.amount / 100} ${String(pi.currency).toUpperCase()}`,
      }).select('id').single();

      if (errTx) {
        // Un reenvío del mismo evento choca con el índice único: ya estaba
        // cobrado y los monederos ya se acreditaron, así que no se repite.
        if (errTx.code === '23505') {
          console.log(`[stripe-webhook] Evento repetido ignorado: ${pi.id}`);
          break;
        }
        // Cualquier otro fallo sí importa: sin fila no hay contabilidad ni
        // reembolso posible. Se devuelve 500 para que Stripe lo reintente.
        console.error('[stripe-webhook] No se pudo registrar la transaccion:', errTx.message);
        return new Response(JSON.stringify({ error: 'No se pudo registrar el pago' }), {
          status: 500, headers: { ...corsH, 'Content-Type': 'application/json' },
        });
      }

      // El reparto lo hace la BASE DE DATOS, en una sola transacción y en
      // céntimos enteros. Antes este bucle acreditaba al vendedor el neto
      // ÍNTEGRO: al añadir las comisiones de RRPP y promotores habría pagado
      // 170 al titular MÁS 68 al promotor sobre un neto de 170, o sea 38 € de
      // su bolsillo en cada venta. El reparto no puede vivir en dos sitios.
      //
      // `liquidar_transaccion` decide sola si es marketplace (monederos +
      // comisiones de vendedores) o ingreso de BailaNow (afiliado y partners),
      // es idempotente, y se niega a confirmar si lo repartido no cuadra al
      // céntimo con el neto.
      if (!txFila?.id) {
        console.error('[stripe-webhook] Sin id de transaccion: no se puede liquidar', pi.id);
        return new Response(JSON.stringify({ error: 'No se pudo liquidar el pago' }), {
          status: 500, headers: { ...corsH, 'Content-Type': 'application/json' },
        });
      }
      const { data: liq, error: errLiq } = await supabase
        .rpc('liquidar_transaccion', { p_transaction_id: txFila.id });
      if (errLiq || liq?.ok === false) {
        // Sin reparto nadie ha cobrado. Se devuelve 500 para que Stripe lo
        // reintente, igual que con la fila de la transacción.
        console.error('[stripe-webhook] No se pudo liquidar:', errLiq?.message ?? JSON.stringify(liq));
        return new Response(JSON.stringify({ error: 'No se pudo liquidar el pago' }), {
          status: 500, headers: { ...corsH, 'Content-Type': 'application/json' },
        });
      }

      console.log(`✅ Pago completado: ${pi.id} — ${pi.amount / 100}€`);
      break;
    }

    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent;
      console.log(`❌ Pago fallido: ${pi.id}`);
      await supabase.from('transactions').insert({
        user_id: pi.metadata.userId,
        amount: pi.amount / 100,
        currency: pi.currency,
        type: 'payment',
        status: 'failed',
        provider: 'stripe',
        provider_id: pi.id,
        description: 'Pago rechazado',
      });
      break;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      console.log(`↩️ Reembolso: ${charge.id}`);
      const { data: txDev } = await supabase.from('transactions')
        .update({ status: 'refunded' })
        .eq('provider_id', charge.payment_intent)
        .select('id');
      // Las comisiones de una venta devuelta se anulan: si no, el promotor y
      // el afiliado cobran por dinero que ya no existe. Las condiciones para
      // profesionales lo dicen, así que tiene que estar también en el código.
      for (const fila of txDev ?? []) {
        const { error: errAnular } = await supabase
          .rpc('anular_comisiones', { p_transaction_id: fila.id, p_motivo: 'reembolso' });
        if (errAnular) {
          console.error('[stripe-webhook] No se pudieron anular las comisiones:', errAnular.message);
        }
      }
      break;
    }

    // ── SUSCRIPCIONES ──────────────────────────────────────────
    case 'checkout.session.completed': {
      const s = event.data.object as Stripe.Checkout.Session;
      // Donaciones (pago único) → registrar recaudación
      if (s.metadata?.type === 'donation') {
        await supabase.from('donations').upsert({
          stripe_session_id: s.id,
          amount: (s.amount_total ?? 0) / 100,
          currency: s.currency ?? 'eur',
          email: s.customer_details?.email ?? null,
          message: (s.metadata?.message as string) || null,
          status: 'completed',
        }, { onConflict: 'stripe_session_id' });
        console.log('✅ Donación registrada');
        break;
      }
      // Recarga de puntos del match (pago único).
      // Los puntos se acreditan AQUÍ, con el cobro ya confirmado por Stripe:
      // hacerlo al crear la sesión los regalaría a quien abre el checkout y
      // no paga. `acreditar_recarga_puntos` es idempotente por la referencia
      // del pago, así que un reenvío del evento no acredita dos veces, y lee
      // los puntos de `puntos_packs`, no del metadata.
      if (s.metadata?.type === 'points') {
        const userId = s.metadata.userId;
        const packId = s.metadata.packId;
        if (!userId || !packId) {
          console.error('[stripe-webhook] Recarga de puntos sin userId o packId');
          break;
        }
        const { data: res, error: errPuntos } = await supabase.rpc('acreditar_recarga_puntos', {
          p_user: userId,
          p_pack: packId,
          p_referencia: s.id,
        });
        if (errPuntos) {
          // Sin fila de puntos el cliente ha pagado y no tiene nada. Que
          // Stripe lo reintente.
          console.error('[stripe-webhook] No se pudieron acreditar los puntos:', errPuntos.message);
          return new Response(JSON.stringify({ error: 'No se pudieron acreditar los puntos' }), {
            status: 500, headers: { ...corsH, 'Content-Type': 'application/json' },
          });
        }
        if (!res?.repetida) {
          await supabase.from('transactions').insert({
            user_id: userId,
            amount: (s.amount_total ?? 0) / 100,
            currency: s.currency ?? 'eur',
            type: 'points_topup',
            status: 'completed',
            provider: 'stripe',
            provider_id: s.id,
            description: `Recarga de ${res?.puntos ?? 0} puntos`,
          });
        }
        console.log(`✅ Puntos acreditados (${packId}${res?.repetida ? ', evento repetido' : ''})`);
        break;
      }
      // Compra de módulo de creador (pago único)
      if (s.metadata?.type === 'module') {
        await supabase.from('creator_module_purchases').upsert({
          creator_id: s.metadata.creator_id,
          module_id: s.metadata.module_id,
          price: Number(s.metadata.price ?? 0),
          status: 'active',
          stripe_session_id: s.id,
        }, { onConflict: 'stripe_session_id' });
        console.log('✅ Módulo de creador comprado');
        break;
      }
      if (s.mode !== 'subscription') break;
      const rowId = s.client_reference_id || s.metadata?.subscriptionRowId;
      if (!rowId) break;
      await supabase.from('subscriptions').update({
        status: 'active',
        provider: 'stripe',
        provider_sub_id: typeof s.subscription === 'string' ? s.subscription : null,
        updated_at: new Date().toISOString(),
      }).eq('id', rowId);
      console.log(`✅ Suscripción activada (row ${rowId})`);
      break;
    }

    case 'invoice.paid': {
      const inv = event.data.object as Stripe.Invoice;
      const subId = typeof inv.subscription === 'string' ? inv.subscription : null;
      if (!subId) break;
      const periodEnd = inv.lines?.data?.[0]?.period?.end;
      const { data: subFila } = await supabase.from('subscriptions').update({
        status: 'active',
        current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : undefined,
        updated_at: new Date().toISOString(),
      }).eq('provider_sub_id', subId).select('user_id').maybeSingle();

      // Un cobro de suscripción NO dejaba ninguna fila en `transactions`, ni
      // el primero ni las renovaciones. Dos consecuencias: el afiliado que
      // trajo al cliente no podía cobrar nunca, y —más grave— la suscripción
      // no se facturaba, porque la facturación se dispara desde esta tabla.
      // Toda la línea de suscripciones estaba sin rastro contable.
      //
      // Se usa `invoice.paid` y no `checkout.session.completed` porque aquí
      // llega tanto el primer cobro como cada renovación, y así no se cuenta
      // dos veces. `provider_id` es único: un reenvío choca en vez de duplicar.
      const importeFactura = (inv.amount_paid ?? 0) / 100;
      if (subFila?.user_id && importeFactura > 0) {
        const { data: txSub, error: errTxSub } = await supabase.from('transactions').insert({
          user_id: subFila.user_id,
          amount: importeFactura,
          currency: inv.currency ?? 'eur',
          type: 'payment',
          status: 'completed',
          provider: 'stripe',
          provider_id: inv.id,
          description: `Suscripción — ${importeFactura} ${String(inv.currency ?? 'eur').toUpperCase()}`,
        }).select('id').single();

        if (errTxSub) {
          if (errTxSub.code === '23505') {
            console.log(`[stripe-webhook] Factura repetida ignorada: ${inv.id}`);
            break;
          }
          console.error('[stripe-webhook] No se pudo registrar la suscripcion:', errTxSub.message);
          return new Response(JSON.stringify({ error: 'No se pudo registrar el cobro' }), {
            status: 500, headers: { ...corsH, 'Content-Type': 'application/json' },
          });
        }
        if (txSub?.id) {
          // Comisión del afiliado y de los partners de ciudad y país. Un fallo
          // aquí NO deshace el cobro —quien paga no tiene la culpa— pero sí se
          // registra, que es lo que no hacía `add_to_wallet`.
          const { error: errLiqSub } = await supabase
            .rpc('liquidar_transaccion', { p_transaction_id: txSub.id });
          if (errLiqSub) {
            console.error('[stripe-webhook] No se pudieron repartir comisiones:', errLiqSub.message);
          }
        }
      }
      console.log(`✅ Factura pagada — suscripción ${subId} renovada`);
      break;
    }

    case 'invoice.payment_failed': {
      const inv = event.data.object as Stripe.Invoice;
      const subId = typeof inv.subscription === 'string' ? inv.subscription : null;
      if (!subId) break;
      await supabase.from('subscriptions')
        .update({ status: 'past_due', updated_at: new Date().toISOString() })
        .eq('provider_sub_id', subId);
      console.log(`⚠️ Pago de suscripción fallido: ${subId}`);
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await supabase.from('subscriptions')
        .update({ status: 'canceled', updated_at: new Date().toISOString() })
        .eq('provider_sub_id', sub.id);
      console.log(`↩️ Suscripción cancelada: ${sub.id}`);
      break;
    }
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { ...corsH, 'Content-Type': 'application/json' },
  });
});

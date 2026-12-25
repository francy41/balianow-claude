-- ============================================================================
-- `transactions`: la tabla donde van TODOS los cobros no admitia lo que sus
-- tres escritores le mandaban. Aplicado el 25/12/2026 en las migraciones
-- `transactions_columnas_que_faltaban` y `transactions_estados_que_el_codigo_usa`.
--
-- La tabla tenia solo: id, user_id, amount, type, status, description, created_at.
-- Pero stripe-webhook y capture-paypal-order le insertan tambien currency,
-- provider, provider_id y seller_breakdown, y ademas ponian `id` = el id de
-- Stripe o de PayPal, que no es un uuid.
--
-- Resultado: TODOS esos insert fallaban. Y como ninguna de las dos funciones
-- comprobaba el error devuelto, el cobro seguia adelante y los monederos se
-- acreditaban igual. La tabla tenia 0 filas: no habia rastro contable de un
-- solo pago. Tres consecuencias encadenadas:
--
--  * Sin fila no hay contabilidad ni justificante para el cliente.
--  * `charge.refunded` filtraba por provider_id, que no existia, asi que
--    ningun reembolso encontraba nunca la fila que marcar.
--  * Y aunque la hubiese encontrado, el CHECK de `status` solo admitia
--    completed/pending/failed: 'refunded' lo habria rechazado igualmente.
--
-- El CHECK de `type` tampoco admitia 'points_topup', que necesita la recarga
-- de puntos del match.
--
-- Se arregla la tabla, no el codigo que la usa: los nombres de columna que
-- usaban las funciones eran los razonables, lo que faltaba era la tabla.
-- ============================================================================

alter table public.transactions
  add column if not exists currency         text not null default 'eur',
  add column if not exists provider         text,
  add column if not exists provider_id      text,
  add column if not exists seller_breakdown jsonb not null default '[]'::jsonb;

-- Un mismo cobro no puede figurar dos veces. Esto es lo que convierte un
-- reenvio del webhook de Stripe en un choque detectable (23505) en vez de en
-- una fila duplicada y un monedero acreditado dos veces.
create unique index if not exists transactions_provider_id_uniq
  on public.transactions (provider, provider_id)
  where provider_id is not null;

create index if not exists transactions_user_idx
  on public.transactions (user_id, created_at desc);

comment on column public.transactions.provider_id is
  'Id del cobro en el proveedor (payment_intent de Stripe, captura de PayPal). NO usar como clave primaria: `id` es uuid.';

alter table public.transactions drop constraint if exists transactions_status_check;
alter table public.transactions add constraint transactions_status_check
  check (status = any (array['completed','pending','failed','refunded','disputed']));

alter table public.transactions drop constraint if exists transactions_type_check;
alter table public.transactions add constraint transactions_type_check
  check (type = any (array['deposit','withdrawal','payment','payout','commission','points_topup']));

-- RLS: cada cual ve lo suyo; escribir, solo la clave de servicio. Comprobado
-- cambiando de rol de verdad (`set local role authenticated`), no solo
-- simulando el JWT: con el rol de la consola el RLS no se aplica y la prueba
-- sale falsamente en verde.
alter table public.transactions enable row level security;

drop policy if exists transactions_leer on public.transactions;
create policy transactions_leer on public.transactions
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists transactions_admin on public.transactions;
create policy transactions_admin on public.transactions
  for all using (public.is_admin()) with check (public.is_admin());

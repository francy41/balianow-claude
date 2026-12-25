-- BailaNow · Cerrar las escrituras abiertas de los formularios públicos
-- y el guardia de notificaciones que rompía la vía de contacto.
-- Aplicado el 25/12/2026. Idempotente.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- 1. CINCO TABLAS ACEPTABAN `with check (true)`
-- ─────────────────────────────────────────────────────────────────────────────
-- Cualquiera, sin sesión, podía insertar las filas que quisiera, del tamaño que
-- quisiera y con los campos de estado que quisiera. Son formularios públicos de
-- verdad, así que NO se cierran: se les pone forma.
--
-- Lo que no era solo spam:
--   · `creator_applications.status` venía del cliente → se podía dar de alta una
--     solicitud ya marcada como 'approved'. Y `user_id` no se comprobaba → se
--     podía presentar una solicitud a nombre de otra persona.
--   · `partner_inquiries.status` igual → una consulta que nace 'answered' no la
--     ve nadie en la bandeja.
--   · `page_views.user_id` no se comprobaba → se podían atribuir visitas a otro
--     usuario y ensuciar la analítica de quien fuera.
--   · `bot_logs` además tenía `SELECT using (true)`: lectura pública. Es una
--     tabla muerta (0 filas, nadie la escribe ni en `src/` ni en
--     `supabase/functions/`), así que se le quitan las dos políticas abiertas.
--
-- Las Edge Functions que escriben en estas tablas (social-webhook, ghl-inbound,
-- social-send) van con la clave de servicio, que salta el RLS: por eso se puede
-- fijar `channel = 'web'` en la política de cliente sin romper whatsapp/email.
--
-- `newsletter_subscribers` mantiene el UPDATE solo para admin A PROPÓSITO: si se
-- abriera para que el `upsert` del formulario completase su segunda mitad,
-- cualquiera podría sobrescribir la fila de cualquier suscriptor. El formulario
-- se cambió a `insert` tratando el 23505 como éxito (`src/components/NewsletterForm.tsx`).

drop policy if exists "Enable insert for all users"      on public.bot_logs;
drop policy if exists "Enable read access for all users"  on public.bot_logs;

drop policy if exists "page_views insert anon" on public.page_views;
create policy "page_views insert anon" on public.page_views
  for insert to anon, authenticated
  with check (
    path is not null and length(path) between 1 and 300
    and (referrer   is null or length(referrer)   <= 300)
    and (session_id is null or length(session_id) <= 100)
    and (user_id    is null or user_id = auth.uid())
  );

drop policy if exists newsletter_insert on public.newsletter_subscribers;
create policy newsletter_insert on public.newsletter_subscribers
  for insert to anon, authenticated
  with check (
    email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and length(email) <= 254
    and (name   is null or length(name)   <= 120)
    and (source is null or length(source) <= 60)
  );

drop policy if exists ca_insert on public.creator_applications;
create policy ca_insert on public.creator_applications
  for insert to anon, authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and status = 'pending'
    and name  is not null and length(name) between 1 and 120
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and length(email) <= 254
    and (phone         is null or length(phone)         <= 40)
    and (role          is null or length(role)          <= 40)
    and (city          is null or length(city)          <= 120)
    and (portfolio_url is null or length(portfolio_url) <= 500)
    and (message       is null or length(message)       <= 4000)
  );

drop policy if exists pi_insert on public.partner_inquiries;
create policy pi_insert on public.partner_inquiries
  for insert to anon, authenticated
  with check (
    partner_id is not null
    and status  = 'new'
    and channel = 'web'
    and message is not null and length(message) between 1 and 4000
    and (contact_name   is null or length(contact_name)   <= 120)
    and (contact_handle is null or length(contact_handle) <= 120)
    and (contact_email  is null or length(contact_email)  <= 254)
    and (city           is null or length(city)           <= 120)
    and (subject        is null or length(subject)        <= 200)
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. EL GUARDIA DE `push_notification` ROMPÍA EL CONTACTO CON EL PARTNER
-- ─────────────────────────────────────────────────────────────────────────────
-- `push_notification` lleva dentro: "si auth.uid() no es nulo y es distinto del
-- destinatario y no eres admin → No autorizado". La intención es buena, pero
-- TRES TRIGGERS la usan para avisar a la OTRA parte, y ahí el guardia se vuelve
-- en contra: el remitente nunca es el destinatario, así que salta la excepción y
-- deshace el insert entero.
--
-- Efecto real, comprobado antes y después: un visitante CON SESIÓN no podía
-- contactar con el partner de su ciudad. Sin sesión sí funcionaba, porque
-- entonces `auth.uid()` es nulo y el guardia no se activa — por eso no se había
-- notado: fallaba justo para los usuarios registrados.
--
-- Detalle que encontramos al probarlo: `authenticated` ni siquiera tiene permiso
-- de EXECUTE sobre `push_notification`, así que su guardia interno nunca estuvo
-- protegiendo de llamadas directas de usuarios. Solo estorbaba a los triggers.
-- Se deja igualmente, como defensa en profundidad.
--
-- Se separan los dos casos en vez de aflojar el guardia.

create or replace function public.push_notification_sistema(
  p_user uuid, p_type text, p_title text, p_body text, p_link text
) returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- Sin comprobación de llamante A PROPÓSITO: solo la invocan triggers, que ya
  -- han decidido a quién toca avisar. Por eso se le quita el permiso a anon y
  -- authenticated justo debajo.
  if p_user is null then return; end if;
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link);
end
$$;

revoke all on function public.push_notification_sistema(uuid, text, text, text, text)
  from public, anon, authenticated;

-- Consulta a un partner: es la que estaba rota en producción.
create or replace function public.notify_partner_inquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.push_notification_sistema(
    new.partner_id, 'consulta', 'Nueva consulta',
    coalesce(new.contact_name, 'Alguien') || ': ' || left(coalesce(new.message,''), 80), '/partner');
  return new;
end $$;

-- Venta en escrow: el MISMO fallo, pero latente — quien inserta es el pagador y
-- a quien se avisa es el cobrador. No se había manifestado porque en `escrows`
-- no se ha insertado nunca y de hecho nadie la escribe todavía.
--
-- OJO: aquí se quita `new.concept` respecto a lo que hay en `MASTER-setup.sql` y
-- `notifications-realtime.sql`, porque la tabla `escrows` NO tiene esa columna
-- (amount, commission, created_at, id, net_amount, payee_id, payer_id,
-- project_id, release_date, status). Tal como está en esos ficheros, el trigger
-- reventaría al primer insert.
create or replace function public.notify_escrow_sale()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.push_notification_sistema(
    new.payee_id, 'sale', 'Nueva venta 💸',
    'Has recibido un pago de €' || coalesce(new.amount::text,'0'),
    '/dashboard');
  return new;
end $$;

-- Retiros del partner: se deja con `push_notification`. Aquí el guardia nunca
-- estorbó, porque quien cambia el estado es un admin (pasa por is_admin) o el
-- propio partner (auth.uid() = partner_id). Se incluye solo para dejar constancia
-- de que es AFTER UPDATE y de que la condición de cambio de estado es esencial:
-- sin ella avisaría en cualquier actualización de la fila.
create or replace function public.notify_partner_withdrawal()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    perform public.push_notification(
      new.partner_id, 'withdrawal', 'Retiro ' ||
      case new.status when 'paid' then 'pagado ✔️' when 'rejected' then 'rechazado' else new.status end,
      'Importe: €' || new.amount, '/partner');
  end if;
  return new;
end $$;

-- ============================================================================
-- Clases online, reservas de local y avisos (1/1/2027)
--
-- Cuatro fallos encontrados al auditar lo que la propietaria preguntó:
-- "clases online, reservas, notificaciones, baile con IA". Los tres primeros
-- estaban rotos; el cuarto (IA) solo le falta el modelo del avatar, que se
-- compra, no se programa.
--
--   1. notifications: CUALQUIER usuario con sesión podía meter una fila en la
--      bandeja de OTRO, eligiendo título, cuerpo y enlace. Phishing dentro de
--      la propia app, y desde el 31/12 además suena y vibra.
--   2. reservations: cualquiera SIN CUENTA podía crear reservas y ponerlas a
--      nombre de otro usuario.
--   3. availability_slots.booked_count no subía nunca -> sobreventa infinita.
--   4. No existía ningún aviso para reserva de clase, reserva de local ni
--      mensaje nuevo. Solo había tres triggers, todos de partner.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- 1. La bandeja de avisos ya no se puede falsificar
--
-- Había DOS políticas de INSERT y las permisivas SE SUMAN, así que la correcta
-- (`notif_insert`: is_admin() o auth.uid() = user_id) no servía de nada
-- mientras la otra dijera "cualquiera con sesión". Es exactamente el fallo de
-- `site_config`, donde tocar una sola política no arreglaba nada.
--
-- Probado antes de tocar nada, en un bloque que se deshace: con
-- `set local role authenticated` y el JWT de un usuario normal, se insertó
-- "Has vendido un curso - cobra aqui" con un enlace ajeno en la bandeja de
-- otra persona. 1 fila.
-- ---------------------------------------------------------------------------
drop policy if exists "Auth users create notifications" on public.notifications;

-- El GRANT es la bomba y el RLS solo la tapa (lección de
-- venues_backup_20261208). anon no pinta nada aquí: sin sesión no hay bandeja.
revoke all on public.notifications from anon;
revoke delete, truncate, references, trigger on public.notifications from authenticated;
-- Se conserva INSERT para `authenticated` a propósito: lo usa el panel de
-- administración (AdminPage), y quien manda es `notif_insert`, que exige
-- is_admin() o que la fila sea para uno mismo.
grant select, insert, update on public.notifications to authenticated;


-- ---------------------------------------------------------------------------
-- 2. Reservas de local: sin suplantar a nadie
--
-- `res_insert` solo comprobaba `status = 'pending'`. Probado como anon, sin
-- ninguna sesión: se creó una reserva de 99 personas y otra A NOMBRE DEL
-- SUPERADMIN. Las dos se insertaron.
--
-- NO se exige sesión, y es deliberado: `VenueReservationModal` manda
-- `customer_id: user?.id ?? null`, o sea que la reserva de invitado (con
-- email/WhatsApp de contacto) es una función del producto. Lo que se cierra es
-- poder atribuirsela a OTRA persona, que es el fallo de `page_views.user_id`.
-- ---------------------------------------------------------------------------
drop policy if exists res_insert on public.reservations;
create policy res_insert on public.reservations
  for insert with check (
    status = 'pending'
    and (customer_id is null or customer_id = auth.uid())
    and party_size between 1 and 50
    and reservation_date >= current_date - 1   -- margen de zona horaria
  );

revoke all on public.reservations from anon;
grant insert on public.reservations to anon;   -- reserva de invitado
revoke delete, truncate, references, trigger on public.reservations from authenticated;

-- PENDIENTE, y NO se arregla aquí porque rompería el cobro que hoy funciona:
-- `total_amount`, `unit_price` y `payment_status` los pone el cliente, así que
-- se puede insertar una reserva marcada como 'paid' sin haber pagado. Es la
-- familia de "el precio nunca viaja del cliente". La solución es que el
-- webhook de Stripe/PayPal marque el pago, como en `subscriptions`.


-- ---------------------------------------------------------------------------
-- 3. El contador de plazas sube, y no se puede sobrevender
--
-- El cliente hacía `supabase.from('availability_slots').update(...)` SIN
-- `await`. En supabase-js la petición se envía dentro de `then()`, así que sin
-- await NI SIQUIERA SE MANDA (comprobado en PostgrestBuilder.ts). Y aunque se
-- mandara, la única política de UPDATE es `auth.uid() = vendor_id`: el alumno
-- no es el profesor.
--
-- Por eso el contador lo lleva la BASE DE DATOS y no el navegador: es la misma
-- lección que el resumen de reportes, que lo disparaban cuatro sitios del
-- cliente. Lo que depende de que el cliente lo mande es lo que se puede no
-- mandar.
-- ---------------------------------------------------------------------------
create or replace function public.slot_comprobar_aforo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select booked_count, max_students, starts_at, status
    into s from public.availability_slots where id = new.slot_id for update;

  if not found then return new; end if;   -- reserva de paquete, sin hueco

  if s.status is not null and s.status not in ('open', 'available', 'free') then
    raise exception 'Ese horario ya no admite reservas'
      using errcode = '53400';
  end if;

  if s.max_students is not null and s.booked_count >= s.max_students then
    raise exception 'No quedan plazas en ese horario'
      using errcode = '53400';
  end if;

  return new;
end $$;

create or replace function public.slot_mover_contador()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- El alta suma; pasar a cancelada resta. Nunca baja de cero.
  if tg_op = 'INSERT' then
    if new.slot_id is not null and new.status <> 'cancelled' then
      update public.availability_slots
         set booked_count = coalesce(booked_count, 0) + 1
       where id = new.slot_id;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.slot_id is not null
       and old.status <> 'cancelled' and new.status = 'cancelled' then
      update public.availability_slots
         set booked_count = greatest(coalesce(booked_count, 0) - 1, 0)
       where id = new.slot_id;
    end if;
  end if;
  return null;
end $$;

drop trigger if exists trg_slot_aforo on public.class_bookings;
create trigger trg_slot_aforo
  before insert on public.class_bookings
  for each row execute function public.slot_comprobar_aforo();

drop trigger if exists trg_slot_contador on public.class_bookings;
create trigger trg_slot_contador
  after insert or update of status on public.class_bookings
  for each row execute function public.slot_mover_contador();

revoke execute on function public.slot_comprobar_aforo() from public, anon, authenticated;
revoke execute on function public.slot_mover_contador()  from public, anon, authenticated;


-- ---------------------------------------------------------------------------
-- 4. Los avisos que faltaban
--
-- Solo existían tres triggers de notificación, los tres de partner
-- (`partner_inquiries`, `partner_withdrawals` y `escrows`, que está vacía).
-- O sea que reserva de clase, reserva de local y mensaje nuevo NO avisaban.
--
-- Los tres van con `exception when others then null`: un aviso que falla NO
-- puede deshacer la reserva ni tragarse el mensaje. Es el criterio de la
-- facturación -- el cobro nunca falla por falta de factura.
-- ---------------------------------------------------------------------------

-- 4a. Reserva de clase -> avisa al profesor
create or replace function public.notify_class_booking()
returns trigger language plpgsql security definer set search_path = '' as $$
declare titulo text;
begin
  begin
    select coalesce(o.title, 'tu clase') into titulo
      from public.class_offerings o where o.id = new.offering_id;
  exception when others then titulo := 'tu clase'; end;

  begin
    perform public.push_notification_sistema(
      new.vendor_id, 'booking', 'Nueva reserva de clase',
      'Alguien ha reservado ' || coalesce(titulo, 'tu clase'), '/dashboard');
  exception when others then null; end;
  return null;
end $$;

drop trigger if exists trg_notify_class_booking on public.class_bookings;
create trigger trg_notify_class_booking
  after insert on public.class_bookings
  for each row execute function public.notify_class_booking();

-- 4b. Reserva de local -> avisa al dueño de la ficha
create or replace function public.notify_venue_reservation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare duenyo uuid; nombre text;
begin
  begin
    select coalesce(v.owner_id, v.user_id), v.name into duenyo, nombre
      from public.venues v where v.id = new.venue_id;
  exception when others then return null; end;

  begin
    perform public.push_notification_sistema(
      duenyo, 'reservation', 'Nueva reserva',
      new.party_size || ' personas el ' || to_char(new.reservation_date, 'DD/MM')
        || coalesce(' a las ' || to_char(new.reservation_time, 'HH24:MI'), ''),
      '/partner');
  exception when others then null; end;
  return null;
end $$;

drop trigger if exists trg_notify_venue_reservation on public.reservations;
create trigger trg_notify_venue_reservation
  after insert on public.reservations
  for each row execute function public.notify_venue_reservation();

-- 4c. Mensaje nuevo -> avisa a quien lo recibe
--
-- Solo avisa si NO hay ya un aviso de mensaje sin leer de esa misma persona.
-- Sin esto, una conversación viva deja 40 avisos y la campana se vuelve
-- inservible -- que es justo la lección del resumen diario de reportes.
create or replace function public.notify_new_message()
returns trigger language plpgsql security definer set search_path = '' as $$
declare quien text;
begin
  if new.receiver_id is null or new.receiver_id = new.sender_id then
    return null;
  end if;

  begin
    if exists (
      select 1 from public.notifications n
       where n.user_id = new.receiver_id and n.type = 'message'
         and n.read = false and n.created_at > now() - interval '6 hours'
    ) then
      return null;
    end if;

    select coalesce(p.full_name, 'Alguien') into quien
      from public.profiles p where p.id = new.sender_id;

    perform public.push_notification_sistema(
      new.receiver_id, 'message', 'Mensaje nuevo',
      coalesce(quien, 'Alguien') || ' te ha escrito', '/chat');
  exception when others then null; end;
  return null;
end $$;

drop trigger if exists trg_notify_new_message on public.messages;
create trigger trg_notify_new_message
  after insert on public.messages
  for each row execute function public.notify_new_message();

revoke execute on function public.notify_class_booking()     from public, anon, authenticated;
revoke execute on function public.notify_venue_reservation() from public, anon, authenticated;
revoke execute on function public.notify_new_message()       from public, anon, authenticated;

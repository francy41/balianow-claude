-- ============================================================================
-- MATCH EN EL LOCAL: ECONOMIA DE PUNTOS, RECARGA EN BARRA Y PANTALLA DEL DJ
--
-- Aplicado en produccion el 25/12/2026 en las migraciones:
--   match_puntos_tablas, match_puntos_funciones_saldo,
--   match_puntos_funciones_acciones, match_puntos_recarga_barra,
--   match_puntos_recarga_tarjeta, presencia_simple_para_la_barra,
--   arreglar_colision_expira_at
--
-- DECISIONES QUE EXPLICAN EL DISENO (no se deducen leyendo el codigo):
--
-- 1. SE COBRA LA CONDUCTA, NO EL SEXO.
--    La idea original era cobrar puntos a los hombres y dejar a las mujeres
--    sin restriccion. Eso es discriminacion directa por razon de sexo en el
--    acceso a un servicio (Directiva 2004/113/CE, Ley 15/2022) y ademas
--    castiga justo el caso de uso: el chico timido que da dos likes. En su
--    lugar: cerrar un match es GRATIS siempre, el primer like del dia es
--    gratis, y el precio sube con los likes sueltos de esa noche. Quien busca
--    a la persona con la que bailo no paga nunca; quien dispara a cuarenta
--    perfiles, si. Mismo efecto economico, sin regla por genero.
--
-- 2. LOS PUNTOS NO SON DINERO.
--    Tabla aparte de profiles.wallet_balance y sin conversion a euros. Si se
--    pudieran retirar seria dinero electronico y lo regula el Banco de Espana.
--    Los puntos COMPRADOS con tarjeta duran 12 meses y son reembolsables sin
--    usar (compra anticipada, derecho de desistimiento); los REGALADOS por
--    consumir caducan al cerrar la noche. Se gasta primero el regalo.
--
-- 3. CONSUMIR EN LA BARRA RENTA EL DOBLE QUE RECARGAR.
--    2 puntos por euro en barra, 1 por euro con tarjeta. La tarifa inicial
--    propuesta (cerveza 5 / copa 10 / botella 30) hacia que pagar con tarjeta
--    fuese hasta 10 veces mejor negocio que consumir, que es lo contrario de
--    lo que interesa al local.
--
-- 4. LA PANTALLA DEL LOCAL ES ANONIMA POR DEFECTO.
--    Un nombre en una pantalla de discoteca puede delatar a quien vino
--    acompanado o sacar del armario a quien no queria anunciarlo. El nombre
--    solo sale si AMBOS consienten, dura 30 s y cualquiera de los dos lo
--    retira al instante.
--
-- 5. EL CAMARERO ESCANEA AL CLIENTE, NO AL REVES.
--    Un codigo impreso en la factura es un billete al portador: se queda en la
--    mesa, se fotografia y se reenvia. El cliente ensena un QR que caduca en
--    30 s (como una tarjeta de embarque) y el camarero lo escanea desde su
--    cuenta NOMINAL, con tope por turno. El riesgo real no es el cliente
--    listo: es el camarero que regala puntos a sus amigos cada noche.
--
-- 6. PARA LA BARRA NO VALE presencia_valida().
--    Esa funcion exige ademas seguir el local con antelacion, lo que protege
--    la LISTA SOCIAL (quien aparece y quien ve a quien). Para cobrar sobra y
--    estorba: un cliente que no siguio el local dos horas antes no podria ni
--    pagarse sus puntos. Para el dinero basta presencia_simple().
--
-- 7. EL CANJE DE UN SOLO USO SE DECIDE CON UN UNICO UPDATE.
--    Leer y luego escribir se gana por carrera con dos moviles a la vez. Lo
--    que decide es cuantas filas afecta el UPDATE con la condicion de estado:
--    1 = tuyo, 0 = ya estaba usado. Vale tanto para recarga_qr como para
--    vales_local.
--
-- Depende de: presencia_valida, hay_bloqueo, hay_match, esta_suspendido,
-- is_admin, config_num (ver quien-estuvo-aqui.sql, presencia-verificada.sql).
-- ============================================================================


-- ─────────────────────────── TABLAS ───────────────────────────

create table if not exists public.match_puntos (
  user_id         uuid primary key references auth.users(id) on delete cascade,
  saldo_regalo    integer not null default 0 check (saldo_regalo >= 0),
  saldo_comprado  integer not null default 0 check (saldo_comprado >= 0),
  regalo_expira   timestamptz,
  actualizado_at  timestamptz not null default now()
);
alter table public.match_puntos enable row level security;
create policy match_puntos_leer on public.match_puntos
  for select using (user_id = auth.uid() or public.is_admin());
-- Sin politicas de escritura a proposito: solo lo mueven las funciones.

create table if not exists public.match_puntos_mov (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  delta      integer not null,
  motivo     text not null,
  origen     text not null check (origen in ('consumicion','recarga','regalo','gasto','caducidad','reembolso','ajuste')),
  venue_id   uuid references public.venues(id) on delete set null,
  referencia text,
  creado_at  timestamptz not null default now()
);
create index if not exists match_puntos_mov_user_idx on public.match_puntos_mov (user_id, creado_at desc);
alter table public.match_puntos_mov enable row level security;
create policy match_puntos_mov_leer on public.match_puntos_mov
  for select using (user_id = auth.uid() or public.is_admin());

create table if not exists public.tarifa_puntos (
  accion         text primary key,
  puntos         integer not null check (puntos >= 0),
  descripcion    text,
  activo         boolean not null default true,
  actualizado_at timestamptz not null default now()
);
alter table public.tarifa_puntos enable row level security;
create policy tarifa_leer  on public.tarifa_puntos for select using (true);
create policy tarifa_admin on public.tarifa_puntos for all
  using (public.is_admin()) with check (public.is_admin());

insert into public.tarifa_puntos (accion, puntos, descripcion) values
  ('like_cierra_match',        0, 'Dar like a quien ya te dio like: cerrar un match es gratis siempre'),
  ('like_1',                   0, 'Primer like del dia'),
  ('like_2_5',                 1, 'Likes 2 a 5 de la noche'),
  ('like_6_mas',               3, 'Like 6 en adelante en la misma noche'),
  ('mensajes_extra',           1, 'Un punto por cada 10 mensajes a partir del 30 en una conversacion'),
  ('puntos_por_euro_barra',    2, 'Puntos por cada euro consumido en el local'),
  ('puntos_por_euro_recarga',  1, 'Puntos por cada euro recargado con tarjeta')
on conflict (accion) do nothing;

create table if not exists public.local_personal (
  id                uuid primary key default gen_random_uuid(),
  venue_id          uuid not null references public.venues(id) on delete cascade,
  user_id           uuid not null references auth.users(id) on delete cascade,
  puesto            text not null default 'camarero' check (puesto in ('camarero','encargado','puerta')),
  tope_puntos_turno integer not null default 2000,
  activo            boolean not null default true,
  creado_at         timestamptz not null default now(),
  unique (venue_id, user_id)
);
alter table public.local_personal enable row level security;
create policy local_personal_leer on public.local_personal
  for select using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.venues v where v.id = venue_id and coalesce(v.owner_id, v.user_id) = auth.uid())
  );
create policy local_personal_gestionar on public.local_personal
  for all using (
    public.is_admin()
    or exists (select 1 from public.venues v where v.id = venue_id and coalesce(v.owner_id, v.user_id) = auth.uid())
  ) with check (
    public.is_admin()
    or exists (select 1 from public.venues v where v.id = venue_id and coalesce(v.owner_id, v.user_id) = auth.uid())
  );

create table if not exists public.recarga_qr (
  nonce      text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  venue_id   uuid not null references public.venues(id) on delete cascade,
  expira_at  timestamptz not null,
  usado_at   timestamptz,
  usado_por  uuid references auth.users(id) on delete set null,
  creado_at  timestamptz not null default now()
);
create index if not exists recarga_qr_user_idx on public.recarga_qr (user_id, creado_at desc);
alter table public.recarga_qr enable row level security;
create policy recarga_qr_leer on public.recarga_qr
  for select using (user_id = auth.uid() or public.is_admin());

create table if not exists public.vales_local (
  id          uuid primary key default gen_random_uuid(),
  venue_id    uuid not null references public.venues(id) on delete cascade,
  hash_codigo text not null unique,   -- SHA-256 del codigo. El codigo NUNCA se guarda.
  puntos      integer not null check (puntos > 0),
  lote        text,
  expira_at   timestamptz not null,
  usado_at    timestamptz,
  usado_por   uuid references auth.users(id) on delete set null,
  creado_at   timestamptz not null default now()
);
create index if not exists vales_local_venue_idx on public.vales_local (venue_id, creado_at desc);
alter table public.vales_local enable row level security;
create policy vales_leer on public.vales_local
  for select using (
    public.is_admin()
    or exists (select 1 from public.venues v where v.id = venue_id and coalesce(v.owner_id, v.user_id) = auth.uid())
  );

create table if not exists public.match_eventos (
  id          uuid primary key default gen_random_uuid(),
  venue_id    uuid not null references public.venues(id) on delete cascade,
  user_a      uuid not null references auth.users(id) on delete cascade,
  user_b      uuid not null references auth.users(id) on delete cascade,
  consiente_a boolean not null default false,
  consiente_b boolean not null default false,
  retirado    boolean not null default false,
  creado_at   timestamptz not null default now(),
  expira_at   timestamptz not null default now() + interval '60 seconds',
  constraint match_eventos_orden check (user_a < user_b),
  unique (venue_id, user_a, user_b, creado_at)
);
create index if not exists match_eventos_venue_idx on public.match_eventos (venue_id, creado_at desc);
alter table public.match_eventos enable row level security;
-- La pantalla va por matches_para_pantalla(), que decide que se puede ensenar.
create policy match_eventos_mio on public.match_eventos
  for select using (user_a = auth.uid() or user_b = auth.uid() or public.is_admin());

create table if not exists public.puntos_packs (
  pack_id     text primary key,
  nombre      text not null,
  precio      numeric(10,2) not null check (precio > 0),
  currency    text not null default 'EUR',
  puntos      integer not null check (puntos > 0),
  bonus_texto text,
  activo      boolean not null default true,
  orden       integer not null default 0
);
alter table public.puntos_packs enable row level security;
create policy packs_leer  on public.puntos_packs for select using (activo or public.is_admin());
create policy packs_admin on public.puntos_packs for all
  using (public.is_admin()) with check (public.is_admin());

insert into public.puntos_packs (pack_id, nombre, precio, puntos, bonus_texto, orden) values
  ('puntos_10', '100 puntos', 10.00, 100, null,    1),
  ('puntos_20', '220 puntos', 20.00, 220, '+10 %', 2),
  ('puntos_50', '600 puntos', 50.00, 600, '+20 %', 3)
on conflict (pack_id) do nothing;


-- ─────────────────────────── FUNCIONES ───────────────────────────
-- Todas security definer: comprueban por dentro, no en el cliente.

create or replace function public.tarifa(p_accion text)
returns integer language sql stable security definer set search_path to 'public' as $$
  select coalesce((select puntos from public.tarifa_puntos where accion = p_accion and activo), 0);
$$;

create or replace function public.presencia_simple(p_user uuid, p_venue uuid)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1
      from public.venue_checkins c
      join public.profiles p on p.id = c.user_id
     where c.user_id = p_user
       and c.venue_id = p_venue
       and c.expires_at > now()
       and coalesce(p.status,'') <> 'suspended'
       and p.deleted_at is null
  );
$$;

create or replace function public.mis_puntos()
returns table (saldo integer, de_regalo integer, comprados integer, regalo_expira timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
declare r record;
begin
  select * into r from public.match_puntos where user_id = auth.uid();
  if r is null then
    return query select 0,0,0,null::timestamptz; return;
  end if;
  -- El regalo caducado no se ensena aunque la limpieza aun no haya pasado.
  if r.regalo_expira is not null and r.regalo_expira <= now() then
    return query select r.saldo_comprado, 0, r.saldo_comprado, r.regalo_expira;
  else
    return query select r.saldo_regalo + r.saldo_comprado, r.saldo_regalo, r.saldo_comprado, r.regalo_expira;
  end if;
end $$;

-- Asiento interno. No la llama nadie de fuera.
create or replace function public.asentar_puntos(
  p_user uuid, p_delta integer, p_motivo text, p_origen text,
  p_venue uuid default null, p_ref text default null, p_comprados boolean default false
) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare v_fila public.match_puntos; v_gasto integer; v_de_regalo integer; v_de_comprado integer;
begin
  insert into public.match_puntos (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into v_fila from public.match_puntos where user_id = p_user for update;

  if v_fila.regalo_expira is not null and v_fila.regalo_expira <= now() and v_fila.saldo_regalo > 0 then
    insert into public.match_puntos_mov (user_id, delta, motivo, origen)
    values (p_user, -v_fila.saldo_regalo, 'Puntos de consumicion caducados al cerrar la noche', 'caducidad');
    update public.match_puntos set saldo_regalo = 0, regalo_expira = null where user_id = p_user;
    v_fila.saldo_regalo := 0;
  end if;

  if p_delta >= 0 then
    if p_comprados then
      update public.match_puntos set saldo_comprado = saldo_comprado + p_delta, actualizado_at = now()
      where user_id = p_user;
    else
      -- Los puntos de consumicion caducan al cerrar la noche (06:00 del dia siguiente).
      update public.match_puntos
      set saldo_regalo = saldo_regalo + p_delta,
          regalo_expira = greatest(coalesce(regalo_expira, now()), date_trunc('day', now()) + interval '30 hours'),
          actualizado_at = now()
      where user_id = p_user;
    end if;
  else
    v_gasto := -p_delta;
    if v_fila.saldo_regalo + v_fila.saldo_comprado < v_gasto then
      raise exception 'Te faltan puntos' using errcode = '53400';
    end if;
    -- Se gasta primero el regalo, que caduca antes. Lo comprado se respeta.
    v_de_regalo   := least(v_fila.saldo_regalo, v_gasto);
    v_de_comprado := v_gasto - v_de_regalo;
    update public.match_puntos
    set saldo_regalo   = saldo_regalo - v_de_regalo,
        saldo_comprado = saldo_comprado - v_de_comprado,
        actualizado_at = now()
    where user_id = p_user;
  end if;

  insert into public.match_puntos_mov (user_id, delta, motivo, origen, venue_id, referencia)
  values (p_user, p_delta, p_motivo, p_origen, p_venue, p_ref);

  select saldo_regalo + saldo_comprado into v_gasto from public.match_puntos where user_id = p_user;
  return v_gasto;
end $$;
revoke execute on function public.asentar_puntos(uuid,integer,text,text,uuid,text,boolean) from anon, authenticated;

-- Precio del like por CONDUCTA, sin mirar el genero de nadie.
create or replace function public.coste_like(p_destino uuid)
returns integer language plpgsql stable security definer set search_path to 'public' as $$
declare v_yo uuid := auth.uid(); v_sueltos integer;
begin
  if v_yo is null then return null; end if;

  -- Si la otra persona ya me dio like, cerrar el match es gratis siempre.
  if exists (select 1 from public.partner_likes where from_user = p_destino and to_user = v_yo) then
    return public.tarifa('like_cierra_match');
  end if;

  -- Likes sueltos (sin correspondencia) de esta noche. La ventana empieza a
  -- las 18:00 del dia anterior para que una noche que cruza la medianoche
  -- cuente como una sola.
  select count(*) into v_sueltos
  from public.partner_likes pl
  where pl.from_user = v_yo
    and pl.created_at > date_trunc('day', now()) - interval '6 hours'
    and not exists (select 1 from public.partner_likes b where b.from_user = pl.to_user and b.to_user = v_yo);

  if v_sueltos < 1 then return public.tarifa('like_1');
  elsif v_sueltos < 5 then return public.tarifa('like_2_5');
  else return public.tarifa('like_6_mas');
  end if;
end $$;

-- Dar like dentro del local: repite TODAS las comprobaciones del modulo
-- social, cobra lo que toque y crea el aviso de la pantalla.
create or replace function public.dar_like_local(p_destino uuid, p_venue uuid)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  v_yo uuid := auth.uid();
  v_coste integer; v_match boolean := false; v_evento uuid; v_a uuid; v_b uuid;
begin
  if v_yo is null then raise exception 'Debes iniciar sesion' using errcode='28000'; end if;
  if p_destino = v_yo then raise exception 'No puedes darte like a ti mismo' using errcode='22023'; end if;
  if public.esta_suspendido(v_yo) then raise exception 'Cuenta suspendida' using errcode='42501'; end if;
  if public.hay_bloqueo(v_yo, p_destino) then raise exception 'No disponible' using errcode='42501'; end if;

  -- Reciprocidad: los dos tienen que haber estado en ESE local y seguir vigentes.
  if not public.presencia_valida(v_yo, p_venue) then
    raise exception 'Tienes que estar en el local para dar like aqui' using errcode='42501';
  end if;
  if not public.presencia_valida(p_destino, p_venue) then
    raise exception 'Esa persona ya no esta en el local' using errcode='42501';
  end if;

  if exists (select 1 from public.partner_likes where from_user = v_yo and to_user = p_destino) then
    return json_build_object('ya_dado', true, 'coste', 0, 'match', public.hay_match(v_yo, p_destino));
  end if;

  v_coste := public.coste_like(p_destino);
  if v_coste > 0 then
    perform public.asentar_puntos(v_yo, -v_coste, 'Like en el local', 'gasto', p_venue);
  end if;

  insert into public.partner_likes (from_user, to_user) values (v_yo, p_destino) on conflict do nothing;
  v_match := public.hay_match(v_yo, p_destino);

  if v_match then
    v_a := least(v_yo, p_destino);
    v_b := greatest(v_yo, p_destino);
    insert into public.match_eventos (venue_id, user_a, user_b)
    values (p_venue, v_a, v_b) returning id into v_evento;
  end if;

  return json_build_object('ya_dado', false, 'coste', v_coste, 'match', v_match, 'evento', v_evento);
end $$;

create or replace function public.consentir_pantalla(p_evento uuid, p_si boolean default true)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_yo uuid := auth.uid(); v_e public.match_eventos;
begin
  if v_yo is null then raise exception 'Debes iniciar sesion' using errcode='28000'; end if;
  select * into v_e from public.match_eventos where id = p_evento;
  if v_e is null then return false; end if;
  if v_yo not in (v_e.user_a, v_e.user_b) then
    raise exception 'Ese match no es tuyo' using errcode='42501';
  end if;

  if v_yo = v_e.user_a then
    update public.match_eventos set consiente_a = p_si, retirado = retirado or not p_si where id = p_evento;
  else
    update public.match_eventos set consiente_b = p_si, retirado = retirado or not p_si where id = p_evento;
  end if;
  return true;
end $$;

-- Boton de panico: cualquiera de los dos lo quita de la pantalla al instante.
create or replace function public.retirar_de_pantalla(p_evento uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_yo uuid := auth.uid();
begin
  update public.match_eventos set retirado = true
  where id = p_evento and (user_a = v_yo or user_b = v_yo);
  return found;
end $$;

-- Nunca devuelve identidad sin los dos consentimientos, y nada pasados 30 s.
create or replace function public.matches_para_pantalla(p_venue uuid)
returns table (id uuid, anonimo boolean, nombre_a text, nombre_b text, creado_at timestamptz)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not (public.is_admin()
          or exists (select 1 from public.venues v
                     where v.id = p_venue and coalesce(v.owner_id, v.user_id) = auth.uid())
          or exists (select 1 from public.local_personal lp
                     where lp.venue_id = p_venue and lp.user_id = auth.uid() and lp.activo)) then
    raise exception 'Solo el local puede ver su pantalla' using errcode='42501';
  end if;

  return query
  select e.id,
         not (e.consiente_a and e.consiente_b) as anonimo,
         case when e.consiente_a and e.consiente_b then split_part(coalesce(pa.full_name,''), ' ', 1) end,
         case when e.consiente_a and e.consiente_b then split_part(coalesce(pb.full_name,''), ' ', 1) end,
         e.creado_at
  from public.match_eventos e
  left join public.profiles pa on pa.id = e.user_a
  left join public.profiles pb on pb.id = e.user_b
  where e.venue_id = p_venue
    and not e.retirado
    and e.creado_at > now() - interval '30 seconds'
  order by e.creado_at desc
  limit 5;
end $$;

-- QR rotatorio del cliente. Caduca en 30 s: una captura de pantalla no sirve.
create or replace function public.abrir_qr_recarga(p_venue uuid)
returns table (qr_nonce text, qr_expira timestamptz)
language plpgsql security definer set search_path to 'public' as $$
declare v_yo uuid := auth.uid(); v_nonce text; v_exp timestamptz;
begin
  if v_yo is null then raise exception 'Debes iniciar sesion' using errcode='28000'; end if;
  if public.esta_suspendido(v_yo) then raise exception 'Cuenta suspendida' using errcode='42501'; end if;
  if not public.presencia_simple(v_yo, p_venue) then
    raise exception 'Tienes que estar en el local para recargar en barra' using errcode='42501';
  end if;

  -- Abrir un QR nuevo mata el anterior: solo hay uno vivo por persona.
  update public.recarga_qr r set expira_at = now()
  where r.user_id = v_yo and r.usado_at is null and r.expira_at > now();

  v_nonce := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
  v_exp := now() + interval '30 seconds';
  insert into public.recarga_qr (nonce, user_id, venue_id, expira_at)
  values (v_nonce, v_yo, p_venue, v_exp);
  return query select v_nonce, v_exp;
end $$;

-- Lo llama el personal del local tras escanear. Cuenta nominal y tope de turno.
create or replace function public.canjear_qr_recarga(p_nonce text, p_importe_cents integer)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  v_yo uuid := auth.uid(); v_qr public.recarga_qr; v_lp public.local_personal;
  v_puntos integer; v_ya_hoy integer; v_saldo integer;
begin
  if v_yo is null then raise exception 'Debes iniciar sesion' using errcode='28000'; end if;
  if p_importe_cents is null or p_importe_cents <= 0 or p_importe_cents > 100000 then
    raise exception 'Importe no valido' using errcode='22023';
  end if;

  -- Un solo UPDATE decide: si afecta 0 filas, el QR ya estaba usado o caducado.
  update public.recarga_qr
  set usado_at = now(), usado_por = v_yo
  where nonce = p_nonce and usado_at is null and expira_at > now()
  returning * into v_qr;

  if v_qr is null then
    raise exception 'Ese codigo ya no vale. Pide al cliente que lo refresque.' using errcode='22023';
  end if;

  select * into v_lp from public.local_personal
  where venue_id = v_qr.venue_id and user_id = v_yo and activo;
  if v_lp is null then raise exception 'No trabajas en ese local' using errcode='42501'; end if;
  if v_qr.user_id = v_yo then raise exception 'No puedes recargarte a ti mismo' using errcode='42501'; end if;

  v_puntos := (p_importe_cents * public.tarifa('puntos_por_euro_barra')) / 100;
  if v_puntos <= 0 then raise exception 'El importe no llega a un punto' using errcode='22023'; end if;

  select coalesce(sum(m.delta),0) into v_ya_hoy
  from public.match_puntos_mov m
  where m.origen = 'consumicion'
    and m.venue_id = v_qr.venue_id
    and m.referencia = 'camarero:'||v_yo::text
    and m.creado_at > now() - interval '12 hours';

  if v_ya_hoy + v_puntos > v_lp.tope_puntos_turno then
    raise exception 'Has llegado al tope de puntos de tu turno' using errcode='53400';
  end if;

  v_saldo := public.asentar_puntos(
    v_qr.user_id, v_puntos,
    'Consumicion en el local ('||to_char(p_importe_cents/100.0,'FM999990.00')||' EUR)',
    'consumicion', v_qr.venue_id, 'camarero:'||v_yo::text, false);

  return json_build_object('puntos', v_puntos, 'saldo', v_saldo, 'usuario', v_qr.user_id);
end $$;

-- Vales de papel. Se guarda el HASH: si alguien se lleva la tabla, no se lleva
-- los vales.
create or replace function public.emitir_vales(p_venue uuid, p_cantidad integer, p_puntos integer, p_horas integer default 3)
returns table (codigo text)
language plpgsql security definer set search_path to 'public' as $$
declare v_lote text; i integer; v_cod text;
begin
  if not (public.is_admin() or exists (
      select 1 from public.venues v where v.id = p_venue and coalesce(v.owner_id, v.user_id) = auth.uid())) then
    raise exception 'Solo el local puede emitir sus vales' using errcode='42501';
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 500 then
    raise exception 'Cantidad entre 1 y 500' using errcode='22023';
  end if;
  if p_puntos is null or p_puntos < 1 or p_puntos > 500 then
    raise exception 'Puntos entre 1 y 500' using errcode='22023';
  end if;

  v_lote := to_char(now(),'YYYYMMDDHH24MI');
  for i in 1..p_cantidad loop
    v_cod := upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 12));
    insert into public.vales_local (venue_id, hash_codigo, puntos, lote, expira_at)
    values (p_venue, encode(sha256(convert_to(v_cod,'UTF8')),'hex'), p_puntos, v_lote,
            now() + make_interval(hours => greatest(1, least(p_horas, 12))));
    codigo := v_cod;
    return next;
  end loop;
end $$;

create or replace function public.canjear_vale(p_codigo text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_yo uuid := auth.uid(); v_vale public.vales_local; v_saldo integer;
begin
  if v_yo is null then raise exception 'Debes iniciar sesion' using errcode='28000'; end if;
  if public.esta_suspendido(v_yo) then raise exception 'Cuenta suspendida' using errcode='42501'; end if;
  if p_codigo is null or length(p_codigo) < 6 then
    raise exception 'Codigo no valido' using errcode='22023';
  end if;

  update public.vales_local
  set usado_at = now(), usado_por = v_yo
  where hash_codigo = encode(sha256(convert_to(upper(trim(p_codigo)),'UTF8')),'hex')
    and usado_at is null and expira_at > now()
  returning * into v_vale;

  if v_vale is null then
    raise exception 'Ese vale ya se ha usado o ha caducado' using errcode='22023';
  end if;

  -- El papel robado de la mesa solo lo usa quien ya esta dentro del local.
  if not public.presencia_simple(v_yo, v_vale.venue_id) then
    raise exception 'Ese vale solo vale estando en el local' using errcode='42501';
  end if;

  if (select count(*) from public.match_puntos_mov m
      where m.user_id = v_yo and m.origen = 'consumicion'
        and m.referencia like 'vale:%' and m.creado_at > now() - interval '12 hours') >= 10 then
    raise exception 'Has llegado al limite de vales por noche' using errcode='53400';
  end if;

  v_saldo := public.asentar_puntos(v_yo, v_vale.puntos, 'Vale del local', 'consumicion',
                                   v_vale.venue_id, 'vale:'||v_vale.id::text, false);
  return json_build_object('puntos', v_vale.puntos, 'saldo', v_saldo);
end $$;

-- Acredita una recarga pagada. Solo la clave de servicio (el webhook de
-- Stripe tras confirmar el cobro). Idempotente: un webhook repetido no
-- acredita dos veces.
create or replace function public.acreditar_recarga_puntos(p_user uuid, p_pack text, p_referencia text)
returns json language plpgsql security definer set search_path to 'public' as $$
declare v_pack public.puntos_packs; v_saldo integer;
begin
  if p_referencia is null or length(p_referencia) < 6 then
    raise exception 'Referencia de pago no valida' using errcode='22023';
  end if;
  if exists (select 1 from public.match_puntos_mov
             where referencia = 'pago:'||p_referencia and origen = 'recarga') then
    return json_build_object('repetida', true);
  end if;

  select * into v_pack from public.puntos_packs where pack_id = p_pack and activo;
  if v_pack is null then raise exception 'Pack desconocido' using errcode='22023'; end if;

  -- true = comprados: duran 12 meses y son reembolsables sin usar.
  v_saldo := public.asentar_puntos(p_user, v_pack.puntos, 'Recarga '||v_pack.nombre,
                                   'recarga', null, 'pago:'||p_referencia, true);
  return json_build_object('repetida', false, 'puntos', v_pack.puntos, 'saldo', v_saldo);
end $$;
revoke execute on function public.acreditar_recarga_puntos(uuid,text,text) from anon, authenticated;


-- ─────────────────────────── PENDIENTE ───────────────────────────
-- * Edge Function `create-points-checkout` para la recarga con tarjeta: tiene
--   que leer el precio de puntos_packs con la clave de servicio (el precio
--   NUNCA viaja del cliente) y el webhook de Stripe llamar despues a
--   acreditar_recarga_puntos(). Hasta entonces solo se recarga en barra o con
--   vale, y el panel lo dice.
-- * Limpieza periodica (pg_cron) de recarga_qr y match_eventos caducados, y
--   caducidad nocturna de saldo_regalo sin esperar al siguiente movimiento.
-- * Coste de los mensajes a partir del 30 (`mensajes_extra` ya esta en la
--   tarifa pero todavia no lo cobra nadie).

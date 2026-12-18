-- BailaNow TV · REPARTO POR MINUTOS VISTOS (modelo Spotify/YouTube Premium)
-- Ejecutar UNA vez. 100% idempotente.
--
-- POR QUÉ ESTO EXISTE
-- `tv_progress` NO sirve para repartir dinero: guarda una sola fila por
-- (usuario, clase) con la ÚLTIMA posición, y se sobreescribe. Si alguien ve 40
-- minutos y vuelve atrás, la fila dice 5. Si ve la clase tres veces, sigue
-- diciendo una. Es un marcapáginas para "continuar viendo", no un contador.
-- Repartir ingresos exige un registro que SUME y que nadie pueda reescribir.
--
-- MODELO
--   Suscripciones -> bolsa mensual -> se reparte a prorrata por MINUTOS VISTOS.
--   Anuncios      -> bolsa mensual -> se reparte a prorrata por IMPRESIONES.
-- Solo entran creadores APROBADOS en `creator_monetization`. El % que se queda
-- la plataforma sale de `tv_revenue_config` (40/60 por defecto).
--
-- Cerrar un mes CONGELA sus cifras en `tv_payouts`. A partir de ahí no cambian
-- aunque lleguen datos tardíos: un pago que se recalcula solo no es un pago.

-- ── 0) Arreglo: tv_monetization_report() leía profiles.name, que no existe ──
-- La columna es `full_name`. Tal cual estaba, la función reventaba al llamarla.
create or replace function public.tv_monetization_report()
returns json language plpgsql security definer set search_path = public as $$
declare result json;
begin
  if not public.is_admin() then return null; end if;
  select json_build_object(
    'platform_percent', (select platform_percent from public.tv_revenue_config where id = 1),
    'creator_percent',  (select creator_percent  from public.tv_revenue_config where id = 1),
    'total_impressions', coalesce((
       select count(*) from public.tv_ad_impressions i
       join public.creator_monetization m on m.user_id = i.creator_id and m.status = 'approved'), 0),
    'creators', coalesce((
       select json_agg(row_to_json(x)) from (
         select i.creator_id,
                coalesce(p.full_name, left(i.creator_id::text, 8)) as name,
                count(*) as impressions
         from public.tv_ad_impressions i
         join public.creator_monetization m on m.user_id = i.creator_id and m.status = 'approved'
         left join public.profiles p on p.id = i.creator_id
         group by i.creator_id, p.full_name
         order by count(*) desc
       ) x), '[]'::json)
  ) into result;
  return result;
end $$;

-- ── 1) El contador: un registro que suma y que el cliente no puede escribir ──
create table if not exists public.tv_watch_events (
  id bigserial primary key,
  user_id uuid not null,
  lesson_id uuid not null,
  title_id uuid,
  creator_id uuid,
  seconds integer not null check (seconds > 0 and seconds <= 60),
  es_suscriptor boolean not null default false,
  dia date not null default (now() at time zone 'utc')::date,
  created_at timestamptz not null default now()
);
create index if not exists tv_watch_creator_idx on public.tv_watch_events (creator_id, created_at);
create index if not exists tv_watch_tope_idx    on public.tv_watch_events (user_id, lesson_id, dia);
create index if not exists tv_watch_dia_idx     on public.tv_watch_events (dia);
create index if not exists tv_watch_title_idx   on public.tv_watch_events (title_id, created_at);

alter table public.tv_watch_events enable row level security;
-- Nadie escribe directo: solo la función de abajo (security definer).
-- Cada cual ve lo suyo; el creador, lo de sus vídeos; el admin, todo.
drop policy if exists twe_read on public.tv_watch_events;
create policy twe_read on public.tv_watch_events for select
  using (auth.uid() = user_id or auth.uid() = creator_id or public.is_admin());

-- Tope diario por persona en TODA la TV. Sin esto, un bot con 50 clases
-- abiertas en pestañas genera 50 veces el tope de una sola.
insert into public.site_config (key, value)
  values ('tv_tope_diario_segundos', '21600')
  on conflict (key) do nothing;

-- ── 2) El latido. El reproductor llama cada 30 s. El servidor decide
--        cuántos segundos valen de verdad; el cliente no manda. ───────────
create or replace function public.registrar_minutos_tv(p_lesson_id uuid, p_seconds integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_uid     uuid := auth.uid();
  v_title   uuid;
  v_creator uuid;
  v_dur     integer;
  v_cuenta  integer;
  v_ya      integer;
  v_hoy     integer;
  v_tope_dia integer;
  v_sub     boolean;
begin
  if v_uid is null or p_seconds is null or p_seconds <= 0 then return 0; end if;

  -- Un latido jamás vale más de 60 s, diga lo que diga el navegador.
  v_cuenta := least(p_seconds, 60);

  select l.title_id, t.creator_id, coalesce(nullif(l.duration_seconds, 0), 3600)
    into v_title, v_creator, v_dur
  from public.tv_lessons l
  join public.tv_titles  t on t.id = l.title_id
  where l.id = p_lesson_id;
  if v_title is null then return 0; end if;

  -- Tope por clase y día: ver la misma clase en bucle no multiplica el pago.
  select coalesce(sum(seconds), 0) into v_ya
  from public.tv_watch_events
  where user_id = v_uid and lesson_id = p_lesson_id
    and dia = (now() at time zone 'utc')::date;
  if v_ya >= v_dur then return 0; end if;
  v_cuenta := least(v_cuenta, v_dur - v_ya);

  -- Tope diario global de la persona.
  v_tope_dia := public.config_num('tv_tope_diario_segundos', 21600)::integer;
  select coalesce(sum(seconds), 0) into v_hoy
  from public.tv_watch_events
  where user_id = v_uid and dia = (now() at time zone 'utc')::date;
  if v_hoy >= v_tope_dia then return 0; end if;
  v_cuenta := least(v_cuenta, v_tope_dia - v_hoy);

  if v_cuenta <= 0 then return 0; end if;

  -- Se guarda si quien mira paga o no: la bolsa de suscripciones solo se
  -- reparte entre los minutos de quienes la pagan.
  select public.has_membership_access(v_uid) into v_sub;

  insert into public.tv_watch_events (user_id, lesson_id, title_id, creator_id, seconds, es_suscriptor)
  values (v_uid, p_lesson_id, v_title, v_creator, v_cuenta, coalesce(v_sub, false));

  return v_cuenta;
end $$;
revoke all on function public.registrar_minutos_tv(uuid, integer) from public;
grant execute on function public.registrar_minutos_tv(uuid, integer) to authenticated;

-- ── 3) El libro de pagos. Cerrar un mes congela sus cifras. ──────────────
create table if not exists public.tv_payout_periods (
  periodo date primary key,                       -- primer día del mes
  pool_suscripciones numeric(12,2) not null default 0,
  pool_anuncios      numeric(12,2) not null default 0,
  creator_percent    numeric(5,2)  not null,
  total_segundos     bigint not null default 0,
  total_impresiones  bigint not null default 0,
  cerrado_at timestamptz not null default now(),
  cerrado_por uuid
);
alter table public.tv_payout_periods enable row level security;
drop policy if exists tpp_read on public.tv_payout_periods;
create policy tpp_read on public.tv_payout_periods for select using (true);
drop policy if exists tpp_admin on public.tv_payout_periods;
create policy tpp_admin on public.tv_payout_periods for all
  using (public.is_admin()) with check (public.is_admin());

create table if not exists public.tv_payouts (
  id uuid primary key default gen_random_uuid(),
  periodo date not null references public.tv_payout_periods(periodo) on delete cascade,
  creator_id uuid not null,
  segundos bigint not null default 0,
  impresiones bigint not null default 0,
  importe_suscripciones numeric(12,2) not null default 0,
  importe_anuncios      numeric(12,2) not null default 0,
  importe_total         numeric(12,2) not null default 0,
  estado text not null default 'pendiente',       -- pendiente | pagado
  pagado_at timestamptz,
  referencia_pago text,
  unique (periodo, creator_id)
);
create index if not exists tv_payouts_creator_idx on public.tv_payouts (creator_id, periodo desc);

alter table public.tv_payouts enable row level security;
drop policy if exists tpay_read on public.tv_payouts;
create policy tpay_read on public.tv_payouts for select
  using (auth.uid() = creator_id or public.is_admin());
drop policy if exists tpay_admin on public.tv_payouts;
create policy tpay_admin on public.tv_payouts for all
  using (public.is_admin()) with check (public.is_admin());

-- ── 4) Cálculo del reparto de un mes. Solo lee: sirve de previsualización
--        antes de cerrar, y lo reutiliza el cierre. ──────────────────────
create or replace function public.calcular_reparto_tv(
  p_periodo date,
  p_pool_suscripciones numeric default 0,
  p_pool_anuncios numeric default 0
) returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_ini date := date_trunc('month', p_periodo)::date;
  v_fin date := (date_trunc('month', p_periodo) + interval '1 month')::date;
  v_pct numeric;
  v_bolsa_subs numeric;
  v_bolsa_ads  numeric;
  v_tot_seg   bigint;
  v_tot_imp   bigint;
  v_filas json;
begin
  if not public.is_admin() then return null; end if;

  select creator_percent into v_pct from public.tv_revenue_config where id = 1;
  v_pct := coalesce(v_pct, 60);
  v_bolsa_subs := round(coalesce(p_pool_suscripciones, 0) * v_pct / 100.0, 2);
  v_bolsa_ads  := round(coalesce(p_pool_anuncios, 0)      * v_pct / 100.0, 2);

  -- Solo cuentan los minutos de quien paga, y solo de creadores aprobados.
  select coalesce(sum(w.seconds), 0) into v_tot_seg
  from public.tv_watch_events w
  join public.creator_monetization m on m.user_id = w.creator_id and m.status = 'approved'
  where w.created_at >= v_ini and w.created_at < v_fin and w.es_suscriptor;

  select coalesce(count(*), 0) into v_tot_imp
  from public.tv_ad_impressions i
  join public.creator_monetization m on m.user_id = i.creator_id and m.status = 'approved'
  where i.created_at >= v_ini and i.created_at < v_fin;

  select coalesce(json_agg(row_to_json(x) order by x.importe_total desc), '[]'::json) into v_filas
  from (
    select
      c.creator_id,
      coalesce(p.full_name, left(c.creator_id::text, 8)) as nombre,
      c.segundos,
      round(c.segundos / 60.0, 1) as minutos,
      c.impresiones,
      case when v_tot_seg > 0 then round(v_bolsa_subs * c.segundos    / v_tot_seg, 2) else 0 end as importe_suscripciones,
      case when v_tot_imp > 0 then round(v_bolsa_ads  * c.impresiones / v_tot_imp, 2) else 0 end as importe_anuncios,
      (case when v_tot_seg > 0 then round(v_bolsa_subs * c.segundos    / v_tot_seg, 2) else 0 end)
      + (case when v_tot_imp > 0 then round(v_bolsa_ads * c.impresiones / v_tot_imp, 2) else 0 end) as importe_total
    from (
      select m.user_id as creator_id,
             coalesce((select sum(w.seconds) from public.tv_watch_events w
                        where w.creator_id = m.user_id and w.es_suscriptor
                          and w.created_at >= v_ini and w.created_at < v_fin), 0) as segundos,
             coalesce((select count(*) from public.tv_ad_impressions i
                        where i.creator_id = m.user_id
                          and i.created_at >= v_ini and i.created_at < v_fin), 0) as impresiones
      from public.creator_monetization m
      where m.status = 'approved'
    ) c
    left join public.profiles p on p.id = c.creator_id
    where c.segundos > 0 or c.impresiones > 0
  ) x;

  return json_build_object(
    'periodo', v_ini,
    'creator_percent', v_pct,
    'pool_suscripciones', coalesce(p_pool_suscripciones, 0),
    'pool_anuncios', coalesce(p_pool_anuncios, 0),
    'bolsa_creadores_suscripciones', v_bolsa_subs,
    'bolsa_creadores_anuncios', v_bolsa_ads,
    'total_segundos', v_tot_seg,
    'total_minutos', round(v_tot_seg / 60.0, 1),
    'total_impresiones', v_tot_imp,
    'cerrado', exists (select 1 from public.tv_payout_periods where periodo = v_ini),
    'creadores', v_filas
  );
end $$;
grant execute on function public.calcular_reparto_tv(date, numeric, numeric) to authenticated;

-- ── 5) Cierre del mes: congela las cifras en tv_payouts. ─────────────────
-- El redondeo a céntimos puede dejar una diferencia de unos céntimos frente a
-- la bolsa; se asigna al creador con más importe para no pagar de más ni de menos.
create or replace function public.cerrar_periodo_tv(
  p_periodo date,
  p_pool_suscripciones numeric default 0,
  p_pool_anuncios numeric default 0
) returns json language plpgsql security definer set search_path = public as $$
declare
  v_ini date := date_trunc('month', p_periodo)::date;
  v_rep json;
  v_pct numeric;
  v_bolsa numeric;
  v_sum numeric;
  v_dif numeric;
  v_top uuid;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cerrar un periodo';
  end if;
  if v_ini >= date_trunc('month', now())::date then
    raise exception 'No se puede cerrar un mes que aun no ha terminado';
  end if;
  if exists (select 1 from public.tv_payout_periods where periodo = v_ini) then
    raise exception 'El periodo % ya esta cerrado', v_ini;
  end if;

  v_rep := public.calcular_reparto_tv(v_ini, p_pool_suscripciones, p_pool_anuncios);
  select creator_percent into v_pct from public.tv_revenue_config where id = 1;

  insert into public.tv_payout_periods
    (periodo, pool_suscripciones, pool_anuncios, creator_percent,
     total_segundos, total_impresiones, cerrado_por)
  values
    (v_ini, coalesce(p_pool_suscripciones, 0), coalesce(p_pool_anuncios, 0), coalesce(v_pct, 60),
     (v_rep->>'total_segundos')::bigint, (v_rep->>'total_impresiones')::bigint, auth.uid());

  insert into public.tv_payouts
    (periodo, creator_id, segundos, impresiones,
     importe_suscripciones, importe_anuncios, importe_total)
  select v_ini,
         (e->>'creator_id')::uuid,
         (e->>'segundos')::bigint,
         (e->>'impresiones')::bigint,
         (e->>'importe_suscripciones')::numeric,
         (e->>'importe_anuncios')::numeric,
         (e->>'importe_total')::numeric
  from json_array_elements(v_rep->'creadores') e;

  -- Cuadrar los céntimos del redondeo contra la bolsa real.
  v_bolsa := (v_rep->>'bolsa_creadores_suscripciones')::numeric
           + (v_rep->>'bolsa_creadores_anuncios')::numeric;
  select coalesce(sum(importe_total), 0) into v_sum from public.tv_payouts where periodo = v_ini;
  v_dif := v_bolsa - v_sum;
  if v_dif <> 0 then
    select creator_id into v_top from public.tv_payouts
      where periodo = v_ini order by importe_total desc limit 1;
    if v_top is not null then
      update public.tv_payouts
        set importe_total = importe_total + v_dif,
            importe_suscripciones = importe_suscripciones + v_dif
        where periodo = v_ini and creator_id = v_top;
    end if;
  end if;

  return public.reparto_cerrado_tv(v_ini);
end $$;
grant execute on function public.cerrar_periodo_tv(date, numeric, numeric) to authenticated;

-- ── 6) Consultar un mes ya cerrado ───────────────────────────────────────
create or replace function public.reparto_cerrado_tv(p_periodo date)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_ini date := date_trunc('month', p_periodo)::date;
begin
  if not public.is_admin() then return null; end if;
  return (
    select json_build_object(
      'periodo', v_ini,
      'cerrado', pp.periodo is not null,
      'pool_suscripciones', pp.pool_suscripciones,
      'pool_anuncios', pp.pool_anuncios,
      'creator_percent', pp.creator_percent,
      'total_minutos', round(pp.total_segundos / 60.0, 1),
      'total_impresiones', pp.total_impresiones,
      'cerrado_at', pp.cerrado_at,
      'creadores', coalesce((
        select json_agg(row_to_json(y) order by y.importe_total desc) from (
          select t.creator_id,
                 coalesce(p.full_name, left(t.creator_id::text, 8)) as nombre,
                 round(t.segundos / 60.0, 1) as minutos,
                 t.impresiones, t.importe_suscripciones, t.importe_anuncios,
                 t.importe_total, t.estado, t.pagado_at
          from public.tv_payouts t
          left join public.profiles p on p.id = t.creator_id
          where t.periodo = v_ini
        ) y), '[]'::json)
    )
    from public.tv_payout_periods pp where pp.periodo = v_ini
  );
end $$;
grant execute on function public.reparto_cerrado_tv(date) to authenticated;

-- ── 7) Marcar un pago como hecho ─────────────────────────────────────────
create or replace function public.marcar_pago_tv(p_payout_id uuid, p_referencia text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then return false; end if;
  update public.tv_payouts
    set estado = 'pagado', pagado_at = now(), referencia_pago = p_referencia
    where id = p_payout_id;
  return found;
end $$;
grant execute on function public.marcar_pago_tv(uuid, text) to authenticated;

-- ── 8) Lo que ve el creador: cuánto genera CADA vídeo suyo ───────────────
-- Mes en curso: minutos reales, sin importe (todavía no hay bolsa cerrada).
-- Decir un euro estimado antes de cerrar el mes es prometer algo que cambiará.
create or replace function public.mis_ingresos_tv()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ini date := date_trunc('month', now())::date;
begin
  if v_uid is null then return null; end if;
  return json_build_object(
    'monetizacion', coalesce((select status from public.creator_monetization where user_id = v_uid), 'sin_solicitar'),
    'mes_en_curso', json_build_object(
      'desde', v_ini,
      'minutos', coalesce((select round(sum(w.seconds) / 60.0, 1) from public.tv_watch_events w
                            where w.creator_id = v_uid and w.es_suscriptor and w.created_at >= v_ini), 0),
      'impresiones', coalesce((select count(*) from public.tv_ad_impressions i
                                where i.creator_id = v_uid and i.created_at >= v_ini), 0),
      'por_video', coalesce((
        select json_agg(row_to_json(v) order by v.minutos desc) from (
          select t.id, t.title,
                 round(coalesce(sum(w.seconds), 0) / 60.0, 1) as minutos,
                 count(distinct w.user_id) as espectadores
          from public.tv_titles t
          left join public.tv_watch_events w
            on w.title_id = t.id and w.es_suscriptor and w.created_at >= v_ini
          where t.creator_id = v_uid
          group by t.id, t.title
        ) v), '[]'::json)
    ),
    'historico', coalesce((
      select json_agg(row_to_json(h) order by h.periodo desc) from (
        select periodo, round(segundos / 60.0, 1) as minutos, impresiones,
               importe_suscripciones, importe_anuncios, importe_total, estado, pagado_at
        from public.tv_payouts where creator_id = v_uid
      ) h), '[]'::json),
    'total_cobrado', coalesce((select sum(importe_total) from public.tv_payouts
                                where creator_id = v_uid and estado = 'pagado'), 0),
    'total_pendiente', coalesce((select sum(importe_total) from public.tv_payouts
                                  where creator_id = v_uid and estado = 'pendiente'), 0)
  );
end $$;
grant execute on function public.mis_ingresos_tv() to authenticated;

-- ── 9) Lo que ve el admin: ranking de vídeos por minutos vistos ──────────
create or replace function public.tv_video_stats(p_dias integer default 30)
returns json language plpgsql stable security definer set search_path = public as $$
declare v_desde timestamptz := now() - (greatest(coalesce(p_dias, 30), 1) || ' days')::interval;
begin
  if not public.is_admin() then return null; end if;
  return coalesce((
    select json_agg(row_to_json(x) order by x.minutos desc) from (
      select t.id, t.title,
             coalesce(p.full_name, 'Sin creador') as creador,
             t.creator_id,
             round(coalesce(sum(w.seconds), 0) / 60.0, 1) as minutos,
             round(coalesce(sum(w.seconds) filter (where w.es_suscriptor), 0) / 60.0, 1) as minutos_de_pago,
             count(distinct w.user_id) as espectadores
      from public.tv_titles t
      left join public.tv_watch_events w on w.title_id = t.id and w.created_at >= v_desde
      left join public.profiles p on p.id = t.creator_id
      group by t.id, t.title, p.full_name, t.creator_id
    ) x), '[]'::json);
end $$;
grant execute on function public.tv_video_stats(integer) to authenticated;

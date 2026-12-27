-- ============================================================================
-- Los anuncios los SIRVE el servidor: el navegador ya no elige cual se ve
-- ============================================================================
-- 27/12/2026
--
-- El 26/12 se cerro la fabricacion masiva de impresiones: la impresion dejo de
-- declararse y paso a canjearse con un vale de un solo uso. Lo que quedaba
-- abierto era la OTRA mitad del problema, y por ella entraba casi todo:
--
--   1. ELEGIA EL CLIENTE.  `tv_ad_nonce(titulo, anuncio)` aceptaba el id de
--      anuncio que le pasaran. Un cliente hostil pedia vales solo para SU
--      anunciante (o para el titulo de SU creador) e ignoraba los pesos. El
--      vale impedia inventar impresiones de la nada, pero no impedia dirigir
--      todas las que se emitian a un unico destinatario, que es justo lo que
--      falsea una factura y un reparto.
--
--   2. LA TABLA DE CAMPANAS ERA PUBLICA.  La politica `va_read` era
--      `using (active or is_admin())` sobre TODAS las columnas, y el
--      navegador hacia `select('*')`. Eso publicaba `weight`, `starts`/`ends`
--      (el ritmo de cada campana), los contadores `impressions/completions/
--      clicks/skips` y el `vast_tag_url` de cada anuncio. Las dos primeras
--      cosas son informacion comercial de un anunciante; la tercera suele
--      llevar dentro el identificador de cuenta de la red publicitaria.
--
--   3. LOS CONTADORES NO TENIAN TOPE.  `track_video_ad(id, evento)` sumaba uno
--      a `video_ads` sin mas requisito que el id del anuncio, que era publico.
--      Esos cuatro contadores son los numeros que se le facturan a un
--      anunciante y se podian subir en bucle. CLAUDE.md ya lo daba por
--      inflable, pero sin mas tope que la red.
--
--   4. "SIN ANUNCIOS" NO LO CUMPLIA NADIE.  Ver mas abajo; es un hallazgo
--      aparte y no es un problema de seguridad sino de promesa incumplida.
--
-- A partir de aqui el navegador no consulta `video_ads` para reproducir: pide
-- UN anuncio y el servidor decide cual, lo apunta y devuelve solo lo necesario
-- para pintarlo.
--
-- POR QUE UNA FUNCION SQL Y NO UNA EDGE FUNCTION
-- Una Edge Function tendria que leer el JWT a mano, llevar la clave de
-- servicio y anadir un salto de red; y el proyecto ya arrastra la leccion de
-- `smart-worker`: una funcion desplegada que nadie mira acaba siendo el
-- agujero. Con `security definer` se tiene `auth.uid()` nativo, la eleccion y
-- la emision del vale ocurren en la MISMA transaccion (no hay ventana entre
-- elegir y apuntar) y no hay ningun secreto que guardar.
--
-- LO QUE ESTO NO ARREGLA, Y CONVIENE TENERLO ESCRITO
-- Un visitante SIN SESION no presenta nada con lo que distinguir una persona
-- de mil peticiones. Se puede seguir pidiendo vales y canjearlos en bucle; lo
-- unico que lo acota son los topes de abajo. Lo que si desaparece es poder
-- ELEGIR a quien se le atribuye, y que los contadores pasen del numero de
-- anuncios que el servidor ha servido de verdad. Contar de verdad exige que la
-- impresion solo cuente con sesion iniciada, y eso es una decision de producto
-- (los anunciantes dejarian de cobrar las vistas anonimas), no de codigo.
--
-- Momento elegido a proposito: `video_ads` tiene 1 fila y 0 activas,
-- `tv_ad_impressions` 0, `tv_ad_nonces` 0 y `creator_monetization` 0. No hay
-- ni una cifra facturada ni un reparto cerrado que este cambio pueda mover.
-- ============================================================================


-- ─────────────────────────────────────────────────────────────────────────────
-- 1. El vale pasa a cubrir tambien los contadores, y la superficie web
-- ─────────────────────────────────────────────────────────────────────────────
-- `title_id` deja de ser obligatorio: los anuncios de la web (StreamingAds) no
-- cuelgan de ningun video de un creador. `superficie` distingue los dos casos,
-- porque solo los de TV entran en el reparto.
alter table public.tv_ad_nonces alter column title_id drop not null;

alter table public.tv_ad_nonces
  add column if not exists superficie text not null default 'tv',
  -- Un evento solo se apunta una vez por vale. Con esto, cada uno de los
  -- cuatro contadores de `video_ads` no puede pasar del numero de anuncios que
  -- el servidor ha servido, que es la propiedad que antes no existia.
  add column if not exists eventos text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tv_ad_nonces_superficie_chk') then
    alter table public.tv_ad_nonces
      add constraint tv_ad_nonces_superficie_chk check (superficie in ('tv', 'web'));
  end if;
end $$;

-- Un vale de TV tiene que llevar titulo; uno de web, no. Sin esto, un fallo
-- futuro podria colar un vale de TV sin titulo y dejarlo fuera del reparto sin
-- que nadie se entere.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tv_ad_nonces_titulo_chk') then
    alter table public.tv_ad_nonces
      add constraint tv_ad_nonces_titulo_chk
      check ((superficie = 'tv' and title_id is not null)
          or (superficie = 'web' and title_id is null));
  end if;
end $$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. El servidor de anuncios
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.tv_servir_anuncio(
  p_superficie text,
  p_title_id   uuid default null,
  p_categoria  text default null
) returns json
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid     uuid := auth.uid();
  v_target  text;
  v_creador uuid;
  v_ad_id   uuid;
  v_vale    uuid;
  v_recientes integer;
  v_anuncio json;
begin
  if p_superficie is null or p_superficie not in ('tv', 'web') then
    return json_build_object('anuncio', null, 'motivo', 'superficie_invalida');
  end if;

  -- ── "Sin anuncios" deja de ser una comprobacion del navegador ─────────────
  -- Los tres planes prometen "Sin anuncios" y hasta hoy lo decidia el cliente
  -- mirando `user.isPremium`, que sale de `profiles.is_premium`: una columna
  -- QUE NO EXISTE. Es decir, el campo era siempre false y la promesa no la
  -- cumplia ningun camino del codigo. No habia danado a nadie solo porque
  -- `subscriptions` esta a 0 filas, pero el primero que pagara habria seguido
  -- viendo anuncios. Aqui se lee donde vive la verdad: la fila que escribe el
  -- webhook de Stripe.
  if v_uid is not null then
    if public.is_admin()
       or exists (select 1 from public.profiles where id = v_uid and role = 'partner')
       or exists (select 1 from public.subscriptions
                   where user_id = v_uid
                     and status = 'active'
                     and (current_period_end is null or current_period_end > now()))
    then
      return json_build_object('anuncio', null, 'motivo', 'sin_anuncios');
    end if;
  end if;

  if p_superficie = 'tv' then
    if p_title_id is null then
      return json_build_object('anuncio', null, 'motivo', 'falta_titulo');
    end if;
    -- El titulo tiene que existir: de el sale a quien se le atribuye el dinero.
    select creator_id into v_creador from public.tv_titles where id = p_title_id;
    if not found then
      return json_build_object('anuncio', null, 'motivo', 'titulo_desconocido');
    end if;
    v_target := 'tv';
  else
    if p_title_id is not null then
      return json_build_object('anuncio', null, 'motivo', 'titulo_sobra');
    end if;
    -- En la web el "target" es la categoria de la ruta y la manda el cliente.
    -- Eso NO decide a quien se le paga (los anuncios de web no entran en el
    -- reparto), solo que anuncios encajan: como mucho se veria un anuncio de
    -- otra seccion, que es una mala segmentacion y no un fraude. Se acota a
    -- una palabra para que no sirva de via a nada mas.
    v_target := nullif(lower(regexp_replace(coalesce(p_categoria, ''), '[^a-z]', '', 'g')), '');
    if v_target is null then
      return json_build_object('anuncio', null, 'motivo', 'falta_categoria');
    end if;
  end if;

  -- ── Topes de emision ──────────────────────────────────────────────────────
  -- Con sesion se cuenta por persona. Sin ella no hay nada que contar salvo el
  -- propio titulo (en TV) o el total (en web): es un tope burdo que acota el
  -- dano global, no al atacante concreto. Pasarse NO da error: devuelve null y
  -- el reproductor sigue su camino sin anuncio. Contar de menos es preferible
  -- a contar de mas cuando de esto sale un pago.
  if v_uid is not null then
    select count(*) into v_recientes from public.tv_ad_nonces
     where viewer_id = v_uid and created_at > now() - interval '1 hour';
    if v_recientes >= 40 then
      return json_build_object('anuncio', null, 'motivo', 'tope');
    end if;
  elsif p_superficie = 'tv' then
    select count(*) into v_recientes from public.tv_ad_nonces
     where viewer_id is null and title_id = p_title_id
       and created_at > now() - interval '1 minute';
    if v_recientes >= 60 then
      return json_build_object('anuncio', null, 'motivo', 'tope');
    end if;
  else
    select count(*) into v_recientes from public.tv_ad_nonces
     where viewer_id is null and superficie = 'web'
       and created_at > now() - interval '1 minute';
    if v_recientes >= 120 then
      return json_build_object('anuncio', null, 'motivo', 'tope');
    end if;
  end if;

  -- ── El sorteo ponderado, aqui y no en el navegador ────────────────────────
  -- Antes lo hacia el cliente con Math.random() sobre la lista completa, asi
  -- que respetar los pesos era voluntario.
  with elegibles as (
    select id, greatest(1, coalesce(weight, 1))::numeric as w
      from public.video_ads
     where coalesce(active, false)
       and (  (provider = 'vast'              and nullif(vast_tag_url, '') is not null)
           or (coalesce(provider, '') <> 'vast' and nullif(video_url, '')    is not null))
       and (starts is null or starts <= current_date)
       and (ends   is null or ends   >= current_date)
       and (targets @> array['all']::text[] or targets @> array[v_target]::text[])
  ),
  acumulado as (select id, sum(w) over (order by id) as acum from elegibles),
  sorteo as (select random() * (select sum(w) from elegibles) as r)
  select a.id into v_ad_id
    from acumulado a, sorteo s
   where a.acum > s.r
   order by a.acum
   limit 1;

  if v_ad_id is null then
    return json_build_object('anuncio', null, 'motivo', 'sin_inventario');
  end if;

  insert into public.tv_ad_nonces (title_id, ad_id, creator_id, viewer_id, superficie)
  values (p_title_id, v_ad_id, v_creador, v_uid, p_superficie)
  returning id into v_vale;

  -- Solo lo necesario para pintarlo. Fuera quedan `weight`, `starts`, `ends` y
  -- los cuatro contadores, que son del anunciante y no del visitante.
  -- `vast_tag_url` SI sale, porque el SDK de Google lo tiene que pedir desde el
  -- navegador; la diferencia es que ahora solo se expone el del anuncio
  -- sorteado, no el de la campana entera.
  select json_build_object(
           'id', id, 'title', title, 'advertiser', advertiser,
           'provider', provider, 'video_url', video_url, 'poster_url', poster_url,
           'vast_tag_url', vast_tag_url, 'click_url', click_url,
           'skip_after', coalesce(skip_after, 0))
    into v_anuncio
    from public.video_ads where id = v_ad_id;

  return json_build_object('anuncio', v_anuncio, 'vale', v_vale);
end $$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Los contadores exigen el vale
-- ─────────────────────────────────────────────────────────────────────────────
-- Hay que tirar la version vieja en vez de reemplazarla: tiene la misma firma
-- (uuid, text) y Postgres no deja renombrar un parametro con CREATE OR REPLACE.
-- El navegador llama por nombre, asi que durante el minuto o dos que tarda el
-- despliegue de la web los clientes viejos pediran `p_id` y recibiran un
-- PGRST202. No rompe nada: el `.then(()=>{},()=>{})` de los reproductores se lo
-- traga y lo que se pierde es algun contador, no un pago.
drop function if exists public.track_video_ad(uuid, text);

create or replace function public.track_video_ad(p_vale uuid, p_event text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_ad_id uuid;
  v_filas integer;
begin
  if p_vale is null or p_event is null
     or p_event not in ('impression', 'complete', 'click', 'skip') then
    return;
  end if;

  -- Un evento se apunta UNA vez por vale, y se decide con un solo UPDATE
  -- condicionado: leer y luego escribir se gana por carrera con dos pestanas a
  -- la vez. Es el mismo patron que `recarga_qr` y `vales_local`.
  --
  -- La ventana de 30 minutos es la vida de una reproduccion, no la del vale
  -- para el reparto (que es de 10 min): un anuncio VAST puede tardar, y el
  -- evento `click` llega cuando al usuario le da la gana.
  update public.tv_ad_nonces
     set eventos = eventos || p_event
   where id = p_vale
     and not (p_event = any (eventos))
     and created_at > now() - interval '30 minutes'
  returning ad_id into v_ad_id;

  get diagnostics v_filas = row_count;
  if v_filas = 0 then
    return;
  end if;

  update public.video_ads set
    impressions = impressions + (case when p_event = 'impression' then 1 else 0 end),
    completions = completions + (case when p_event = 'complete'   then 1 else 0 end),
    clicks      = clicks      + (case when p_event = 'click'      then 1 else 0 end),
    skips       = skips       + (case when p_event = 'skip'       then 1 else 0 end)
  where id = v_ad_id
    -- Un anuncio pausado no sigue acumulando porque a alguien le quedase la
    -- pestana abierta.
    and coalesce(active, true);
end $$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 4. El canje de la impresion, ahora consciente de la superficie
-- ─────────────────────────────────────────────────────────────────────────────
-- Un anuncio de la web NO entra en `tv_ad_impressions`. Esa tabla alimenta
-- `calcular_reparto_tv`, que reparte la bolsa de publicidad a prorrata entre
-- creadores: meter ahi una impresion sin creador diluiria a todos los demas.
create or replace function public.record_tv_ad_impression(p_nonce uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_vale record;
  v_filas integer;
begin
  if p_nonce is null then return false; end if;

  update public.tv_ad_nonces
     set used_at = now()
   where id = p_nonce
     and used_at is null
     -- Ventana baja: mata el bucle que pide y canjea en la misma peticion.
     and created_at < now() - interval '1 second'
     -- Ventana alta: los vales no se pueden acumular para gastarlos a la vez.
     and created_at > now() - interval '10 minutes'
  returning title_id, ad_id, creator_id, viewer_id, superficie into v_vale;

  get diagnostics v_filas = row_count;
  if v_filas = 0 then return false; end if;

  -- El reparto solo existe en TV, y solo si el titulo tiene creador.
  if v_vale.superficie = 'tv' and v_vale.title_id is not null then
    insert into public.tv_ad_impressions (creator_id, title_id, ad_id, viewer_id, hora)
    values (v_vale.creator_id, v_vale.title_id, v_vale.ad_id, v_vale.viewer_id,
            date_trunc('hour', now()))
    on conflict do nothing;
  end if;

  return true;
end $$;


-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Se retira la version que dejaba elegir al cliente
-- ─────────────────────────────────────────────────────────────────────────────
drop function if exists public.tv_ad_nonce(uuid, uuid);


-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Permisos
-- ─────────────────────────────────────────────────────────────────────────────
-- `from public, anon, authenticated`, nunca solo `from anon, authenticated`:
-- CREATE FUNCTION concede EXECUTE a PUBLIC y `anon` lo hereda por ser miembro.
-- Es la trampa que mas caro salio en la auditoria de noviembre.
revoke all on function public.tv_servir_anuncio(text, uuid, text) from public, anon, authenticated;
revoke all on function public.track_video_ad(uuid, text)         from public, anon, authenticated;
revoke all on function public.record_tv_ad_impression(uuid)      from public, anon, authenticated;

-- Las tres tienen que ser alcanzables sin sesion: los anuncios se sirven
-- tambien a visitantes. Lo que las defiende es su contenido, no el permiso.
grant execute on function public.tv_servir_anuncio(text, uuid, text) to anon, authenticated;
grant execute on function public.track_video_ad(uuid, text)      to anon, authenticated;
grant execute on function public.record_tv_ad_impression(uuid)   to anon, authenticated;

-- ── La tabla de campanas deja de ser legible desde el navegador ────────────
-- Se sustituye `va_read` (active or is_admin()) por solo admin. El publico ya
-- no necesita leerla: recibe su anuncio por `tv_servir_anuncio`.
drop policy if exists va_read on public.video_ads;

-- Y se quitan los GRANT que el RLS solo estaba tapando. La leccion de
-- `venues_backup_20261208`: el GRANT es la bomba, el RLS solo la tapa; el dia
-- que alguien desactive el RLS migrando o depurando, queda abierta.
revoke all on table public.video_ads         from anon;
revoke all on table public.tv_ad_impressions from anon;
-- `authenticated` conserva lo justo: los administradores entran por ese rol y
-- la politica `va_admin` ya filtra quien es quien.
revoke insert, update, delete, truncate, references, trigger
  on table public.tv_ad_impressions from authenticated;


-- ============================================================================
-- PRUEBAS  (ejecutadas el 27/12/2026 en un bloque que termina en excepcion,
--           asi que no dejaron ni una fila)
-- ============================================================================
-- Con `set local role anon`, salvo la ultima:
--
--   anon lee video_ads directamente .............. PERMISO DENEGADO  (antes: 1 fila)
--   columnas sensibles en la respuesta ........... ninguna
--     (se comprobaron weight, starts, ends, impressions, completions,
--      clicks y skips: no sale ninguna)
--   bucle de 10 track_video_ad con UN vale ....... impressions = 1   (antes: 10)
--   track_video_ad con un vale inventado ......... clicks = 0
--   canje legitimo ............................... true
--   mismo vale canjeado otra vez ................. false
--   impresion de superficie 'web' ................ no suma en tv_ad_impressions
--                                                   (sigue en 1, la de TV)
--   anuncio pausado .............................. sin_inventario
--   suscriptor activo (rol authenticated) ........ sin_anuncios
--
-- El primer resultado llego como un error 42501 en vez de "0 filas": `anon` ya
-- no tiene el GRANT, asi que ni siquiera llega al RLS. Es mas fuerte que lo que
-- se buscaba.
-- ============================================================================

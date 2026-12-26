-- impresiones-de-anuncios-con-vale.sql — 26/12/2026
--
-- Las impresiones de anuncios de TV eran FABRICABLES, y de ellas sale dinero.
--
-- `record_tv_ad_impression(title, ad)` insertaba en `tv_ad_impressions` sin
-- comprobar nada y estaba concedida a `anon`. Probado con `set local role anon`:
-- un visitante SIN SESION metio 10 filas en un bucle, sin un solo error.
-- `calcular_reparto_tv` reparte la bolsa de publicidad a prorrata por el NUMERO
-- DE FILAS de esa tabla, asi que cualquiera podia inflar lo que cobra un
-- creador — un creador el suyo propio incluido, diluyendo a los demas.
--
-- `repaso-funciones-abiertas-a-anon.sql` afirmaba que esta funcion "SI comprueba
-- al llamante". No lo hacia. Un comentario no es un guardia, y ese comentario
-- sostenia la conclusion de que el reparto estaba a salvo.
--
-- Arreglo: la impresion ya no se declara, se CANJEA. El servidor emite un vale
-- de un solo uso al elegir el anuncio y el reproductor lo devuelve cuando el
-- anuncio ha EMPEZADO A VERSE. Sin vale no hay fila.
--
-- Lo que esto NO arregla: contar impresiones desde el cliente sigue siendo
-- aproximado por diseño. Lo que se elimina es la fabricacion masiva desde
-- fuera. La solucion de verdad es servir los anuncios desde el servidor y
-- contar ahi; hay que decidirlo ANTES de vender la primera campaña.

create table if not exists public.tv_ad_nonces (
  id          uuid primary key default gen_random_uuid(),
  title_id    uuid not null,
  ad_id       uuid,
  creator_id  uuid,
  viewer_id   uuid,
  created_at  timestamptz not null default now(),
  used_at     timestamptz
);
alter table public.tv_ad_nonces enable row level security;
revoke all on table public.tv_ad_nonces from public, anon, authenticated;
create index if not exists tv_ad_nonces_limpieza_idx on public.tv_ad_nonces (created_at);

comment on table public.tv_ad_nonces is
  'Vales de un solo uso para impresiones de anuncios. Los emite el servidor y los canjea el reproductor cuando el anuncio ya se esta viendo. Sin RLS ni GRANT: solo se tocan desde las dos funciones security definer.';

-- Hora de la impresion, para deduplicar por tramos. Columna propia y no
-- date_trunc(created_at): date_trunc sobre timestamptz es STABLE, no IMMUTABLE,
-- asi que no vale ni en columna generada ni en indice unico.
alter table public.tv_ad_impressions add column if not exists hora timestamptz;

-- Una persona identificada no ve el mismo anuncio en el mismo titulo dos veces
-- en la misma hora. Los anonimos no entran: sin identidad no hay nada que
-- deduplicar, y a esos los frena el vale.
create unique index if not exists tv_ad_impressions_una_por_hora_idx
  on public.tv_ad_impressions (viewer_id, title_id, ad_id, hora)
  where viewer_id is not null;


-- ── Emitir el vale ──────────────────────────────────────────────────────────
create or replace function public.tv_ad_nonce(p_title_id uuid, p_ad_id uuid)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_creador uuid;
  v_vale    uuid;
  v_recientes int;
begin
  if p_title_id is null or p_ad_id is null then return null; end if;

  -- El titulo tiene que existir: de el sale a quien se le atribuye el dinero.
  select creator_id into v_creador from public.tv_titles where id = p_title_id;
  if not found then return null; end if;

  -- Y el anuncio tiene que estar vivo. Uno pausado no sigue generando reparto
  -- porque a alguien le quedase la pestaña abierta.
  if not exists (select 1 from public.video_ads
                  where id = p_ad_id and coalesce(active, true)) then
    return null;
  end if;

  -- Tope de emision. Con sesion se cuenta por persona; sin ella, por titulo,
  -- que es lo unico que se puede contar sin identidad. Pasarse no da error:
  -- devuelve null y el reproductor sigue mostrando el anuncio igual. Contar de
  -- menos es preferible a contar de mas cuando de esto sale un pago.
  if auth.uid() is not null then
    select count(*) into v_recientes from public.tv_ad_nonces
     where viewer_id = auth.uid() and created_at > now() - interval '1 hour';
    if v_recientes >= 40 then return null; end if;
  else
    select count(*) into v_recientes from public.tv_ad_nonces
     where viewer_id is null and title_id = p_title_id
       and created_at > now() - interval '1 minute';
    if v_recientes >= 60 then return null; end if;
  end if;

  insert into public.tv_ad_nonces (title_id, ad_id, creator_id, viewer_id)
  values (p_title_id, p_ad_id, v_creador, auth.uid())
  returning id into v_vale;

  return v_vale;
end $$;


-- ── Canjear el vale ─────────────────────────────────────────────────────────
create or replace function public.record_tv_ad_impression(p_nonce uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare r record;
begin
  if p_nonce is null then return false; end if;

  -- UN SOLO update decide el canje, como en `recarga_qr` y `vales_local`: leer
  -- y luego escribir se pierde por carrera con dos peticiones a la vez. Lo que
  -- manda es cuantas filas afecta el update con la condicion de estado.
  --
  -- La ventana baja (1 s) mata el bucle que pide y canjea en la misma
  -- peticion; la alta (10 min) impide guardarse vales para gastarlos luego.
  update public.tv_ad_nonces
     set used_at = now()
   where id = p_nonce
     and used_at is null
     and created_at <  now() - interval '1 second'
     and created_at >  now() - interval '10 minutes'
  returning title_id, ad_id, creator_id, viewer_id into r;

  if not found then return false; end if;

  insert into public.tv_ad_impressions (creator_id, title_id, ad_id, viewer_id, hora)
  values (r.creator_id, r.title_id, r.ad_id, r.viewer_id, date_trunc('hour', now()))
  on conflict do nothing;   -- repetida en la misma hora: el vale se gasta igual

  return true;
end $$;


-- La version vieja, la que cualquiera podia llamar en bucle.
drop function if exists public.record_tv_ad_impression(uuid, uuid);

revoke all on function public.tv_ad_nonce(uuid, uuid)          from public;
revoke all on function public.record_tv_ad_impression(uuid)    from public;
grant execute on function public.tv_ad_nonce(uuid, uuid)       to anon, authenticated;
grant execute on function public.record_tv_ad_impression(uuid) to anon, authenticated;


-- ── Limpieza de vales: A MANO, por decision del propietario ─────────────────
-- NO hay tarea programada, y es deliberado: el propietario prefiere ejecutarla
-- a mano cuando la tabla crezca. Mientras tanto `tv_ad_nonces` acumula una fila
-- por anuncio mostrado. Un vale vive 10 minutos como mucho, asi que pasado un
-- dia no sirve ni para auditar: borrarlos no pierde nada.
--
-- El 26/12/2026, recien creada: 0 filas, 40 kB.
--
-- Mirar cuanto hay:
--   select count(*) as total,
--          count(*) filter (where created_at < now() - interval '1 day') as borrables,
--          pg_size_pretty(pg_total_relation_size('public.tv_ad_nonces')) as tamano
--     from public.tv_ad_nonces;
--
-- Vaciar lo viejo:
--   delete from public.tv_ad_nonces where created_at < now() - interval '1 day';
--
-- Es seguro en cualquier momento y no hace falta parar nada: un vale de mas de
-- un dia ya no se puede canjear, porque el canje exige menos de 10 minutos.


-- ── Prueba (no deja datos: la excepcion final deshace el bloque) ────────────
-- Resultado obtenido el 26/12/2026:
--   bucle sin vale: 0 · vale inventado: 0 · canje inmediato: 0 ·
--   flujo legitimo: 1 · vale reusado: 1 (no suma una segunda)
--
-- Antes del arreglo, "bucle sin vale" daba 10.

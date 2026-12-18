-- BailaNow TV · ALGORITMO DE POSICIONAMIENTO Y BÚSQUEDA (estilo YouTube)
-- Ejecutar UNA vez. Idempotente. Requiere tv-reparto-por-minutos.sql aplicado.
--
-- LA DECISIÓN DE FONDO: se ordena por MINUTOS VISTOS, no por reproducciones.
-- Contar reproducciones premia el clickbait: una portada llamativa con un vídeo
-- malo sube igual que una clase buena. YouTube dejó de hacerlo en 2012 por eso
-- mismo. Aquí la señal principal es el tiempo que la gente aguanta mirando.
--
-- El score se GUARDA en la fila y lo recalcula pg_cron cada hora. Calcularlo al
-- vuelo obligaría a recorrer todo el historial de visionados en cada carga del
-- catálogo.
--
-- Ventana móvil de 30 días: así "lo más visto" significa lo que se ve AHORA.
-- Sin ventana, el primer vídeo que funcione se queda arriba para siempre y
-- ningún vídeo nuevo puede alcanzarlo nunca.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- unaccent() depende del search_path, así que Postgres no la considera
-- inmutable y no se puede usar en una columna generada. La forma de dos
-- argumentos fija el diccionario y sí lo es.
create or replace function public.f_unaccent(text)
returns text language sql immutable strict parallel safe as $$
  select extensions.unaccent('extensions.unaccent', $1)
$$;

-- ── 1) Columnas de ranking ───────────────────────────────────────────────
alter table public.tv_titles add column if not exists score numeric(12,4) not null default 0;
alter table public.tv_titles add column if not exists score_updated_at timestamptz;
alter table public.tv_titles add column if not exists published_at timestamptz;

-- Para los títulos que ya existen, la fecha de alta hace de fecha de publicación.
update public.tv_titles
   set published_at = created_at
 where published_at is null;

-- A partir de ahora, se marca al pasar a publicado. La antigüedad del ranking
-- cuenta desde que el vídeo es visible, no desde que se creó el borrador.
create or replace function public.tv_marcar_publicacion()
returns trigger language plpgsql as $$
begin
  if new.status = 'published' and (old.status is distinct from 'published') and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
drop trigger if exists tv_marcar_publicacion_trg on public.tv_titles;
create trigger tv_marcar_publicacion_trg before update on public.tv_titles
  for each row execute function public.tv_marcar_publicacion();

-- ── 2) Búsqueda: índice de texto en español, sin tildes ──────────────────
alter table public.tv_titles add column if not exists search_doc tsvector
  generated always as (
    to_tsvector('spanish',
      public.f_unaccent(
        coalesce(title, '') || ' ' || coalesce(description, '') || ' ' ||
        coalesce(style, '') || ' ' || coalesce(level, '') || ' ' || coalesce(type, '')
      )
    )
  ) stored;
create index if not exists tv_titles_search_idx on public.tv_titles using gin (search_doc);
-- Trigrama para erratas y búsquedas parciales ("bachta", "regueton").
create index if not exists tv_titles_trgm_idx on public.tv_titles
  using gin (public.f_unaccent(title) extensions.gin_trgm_ops);
create index if not exists tv_titles_score_idx on public.tv_titles (score desc);
create index if not exists tv_titles_nicho_idx on public.tv_titles (style, level, score desc);

-- ── 3) El algoritmo ──────────────────────────────────────────────────────
-- Los logaritmos comprimen: un vídeo con 100.000 minutos no aplasta para
-- siempre a uno con 10.000. Sin eso el catálogo se congela en el primer éxito.
--
-- El "empujón de salida" resuelve el pez que se muerde la cola: un vídeo nuevo
-- tiene 0 minutos, así que no aparece; si no aparece, nadie lo ve, y nunca
-- consigue minutos. Se le dan 15 puntos que se van a cero en 15 días.
create or replace function public.recalcular_scores_tv()
returns integer language plpgsql security definer set search_path = public as $$
declare v_filas integer;
begin
  with datos as (
    select
      t.id,
      coalesce(sum(w.seconds) filter (where w.created_at >= now() - interval '30 days'), 0) as seg_30d,
      count(distinct w.user_id) filter (where w.created_at >= now() - interval '30 days') as espectadores_30d,
      coalesce((select sum(l.duration_seconds) from public.tv_lessons l where l.title_id = t.id), 0) as dur_total,
      coalesce((select count(*) from public.tv_favorites f where f.title_id = t.id), 0) as favoritos,
      coalesce(t.rating, 0) as rating,
      greatest(0, extract(epoch from (now() - coalesce(t.published_at, t.created_at))) / 86400.0) as dias
    from public.tv_titles t
    left join public.tv_watch_events w on w.title_id = t.id
    group by t.id, t.rating, t.published_at, t.created_at
  ), calculo as (
    select
      d.id,
      round((
          ln(1 + d.seg_30d / 60.0) * 10                                  -- minutos vistos (señal principal)
        + ln(1 + d.espectadores_30d) * 5                                 -- alcance: personas distintas
        + least(
            case when d.espectadores_30d > 0 and d.dur_total > 0
                 then d.seg_30d::numeric / (d.espectadores_30d * d.dur_total)
                 else 0 end, 1.0) * 20                                   -- retención: ¿lo terminan?
        + ln(1 + d.favoritos) * 3                                        -- guardados
        + d.rating * 2                                                   -- valoración
        + greatest(0, 15 - d.dias)                                       -- empujón de salida
      )::numeric, 4) as score
    from datos d
  )
  update public.tv_titles t
     set score = c.score, score_updated_at = now()
    from calculo c
   where c.id = t.id and (t.score is distinct from c.score);
  get diagnostics v_filas = row_count;
  return v_filas;
end $$;
revoke all on function public.recalcular_scores_tv() from public;

-- Cada hora. Con catálogo pequeño sobra, y aguanta de largo el crecimiento.
select cron.unschedule('bailanow-tv-scores')
  where exists (select 1 from cron.job where jobname = 'bailanow-tv-scores');
select cron.schedule('bailanow-tv-scores', '7 * * * *', $$select public.recalcular_scores_tv();$$);

-- Primer cálculo, para no esperar a la hora en punto.
select public.recalcular_scores_tv();

-- ── 4) Catálogo ordenado por algoritmo, filtrable por nicho ─────────────
create or replace function public.tv_ranking(
  p_style  text default null,
  p_level  text default null,
  p_type   text default null,
  p_access text default null,
  p_limit  integer default 24,
  p_offset integer default 0
) returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(row_to_json(x) order by x.score desc, x.published_at desc), '[]'::json)
  from (
    select t.id, t.title, t.slug, t.description, t.type, t.style, t.level,
           t.cover_url, t.access, t.featured, t.rating, t.views,
           t.score, t.published_at,
           coalesce(p.full_name, '') as creador
    from public.tv_titles t
    left join public.profiles p on p.id = t.creator_id
    where t.status = 'published'
      and (p_style  is null or t.style  = p_style)
      and (p_level  is null or t.level  = p_level)
      and (p_type   is null or t.type   = p_type)
      and (p_access is null or t.access = p_access)
    order by t.score desc, t.published_at desc
    limit  greatest(least(coalesce(p_limit, 24), 100), 1)
    offset greatest(coalesce(p_offset, 0), 0)
  ) x;
$$;
grant execute on function public.tv_ranking(text, text, text, text, integer, integer) to anon, authenticated;

-- ── 5) Búsqueda: relevancia del texto combinada con el algoritmo ─────────
-- Solo por relevancia, una clase mala con el título exacto gana a la buena.
-- Solo por score, buscar "bachata" devuelve lo más visto aunque sea salsa.
-- Las dos cosas a la vez es lo que hace que una búsqueda sea útil.
create or replace function public.buscar_tv(
  p_q text,
  p_limit integer default 24,
  p_offset integer default 0
) returns json language sql stable security definer
  set search_path = public, extensions
as $$
  with q as (
    select public.f_unaccent(trim(coalesce(p_q, ''))) as texto,
           websearch_to_tsquery('spanish', public.f_unaccent(trim(coalesce(p_q, '')))) as tsq
  )
  select coalesce(json_agg(row_to_json(x) order by x.relevancia desc, x.score desc), '[]'::json)
  from (
    select t.id, t.title, t.slug, t.description, t.type, t.style, t.level,
           t.cover_url, t.access, t.rating, t.views, t.score,
           coalesce(pr.full_name, '') as creador,
           round((
               coalesce(ts_rank(t.search_doc, q.tsq), 0) * 100            -- coincidencia de palabras
             + extensions.word_similarity(q.texto, public.f_unaccent(t.title)) * 40  -- tolerancia a erratas
             + ln(1 + greatest(t.score, 0)) * 2                          -- desempate por lo más visto
           )::numeric, 4) as relevancia
    from public.tv_titles t
    cross join q
    left join public.profiles pr on pr.id = t.creator_id
    where t.status = 'published'
      and q.texto <> ''
      and (
        (q.tsq is not null and t.search_doc @@ q.tsq)
        -- Comparación por PALABRA, no por cadena entera: "regueton" contra
        -- "Reggaeton perreo intenso" da 0,21 como cadena y 0,46 por palabra.
        -- El umbral por defecto (0,6) deja fuera erratas normales y no se
        -- puede ajustar el GUC desde aquí, así que va explícito a 0,4.
        or extensions.word_similarity(q.texto, public.f_unaccent(t.title)) > 0.4
        or public.f_unaccent(t.title) ilike '%' || q.texto || '%'
      )
    limit  greatest(least(coalesce(p_limit, 24), 100), 1)
    offset greatest(coalesce(p_offset, 0), 0)
  ) x;
$$;
grant execute on function public.buscar_tv(text, integer, integer) to anon, authenticated;

-- ── 6) Nichos con su recuento, para pintar las categorías ───────────────
create or replace function public.tv_nichos()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(row_to_json(x) order by x.titulos desc), '[]'::json)
  from (
    select t.style, count(*) as titulos, round(max(t.score), 2) as score_top
    from public.tv_titles t
    where t.status = 'published' and t.style is not null
    group by t.style
  ) x;
$$;
grant execute on function public.tv_nichos() to anon, authenticated;

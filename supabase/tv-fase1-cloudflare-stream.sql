-- ════════════════════════════════════════════════════════════════
-- BailaNow TV · Fase 1 — vídeo real con Cloudflare Stream
--
-- Aplicar en el SQL Editor:
-- https://supabase.com/dashboard/project/lpwwdjujxwxdvyoznehp/sql/new
--
-- Idempotente. No borra nada: `video_url` se conserva para los vídeos externos
-- que ya hubiera (YouTube, mp4 sueltos). Los nuevos van por `video_uid`.
-- ════════════════════════════════════════════════════════════════

-- UID del vídeo en Cloudflare Stream. Es solo un identificador: sin la firma
-- que emite la función tv-playback no sirve para reproducir nada.
alter table public.tv_lessons add column if not exists video_uid text;

-- Cloudflare tarda en transcodificar. Hasta que termina, la lección existe
-- pero no se puede ver. tv-playback lo consulta y lo corrige solo.
alter table public.tv_lessons add column if not exists video_ready boolean not null default false;

create index if not exists tv_lessons_video_uid_idx on public.tv_lessons (video_uid)
  where video_uid is not null;

-- Las lecciones que ya tuvieran un vídeo externo se dan por listas: no pasan
-- por Cloudflare y no hay nada que esperar.
update public.tv_lessons set video_ready = true
 where video_ready = false and video_url is not null and video_url <> '';


-- ────────────────────────────────────────────────────────────────
-- El UID no debe llegar al navegador.
--
-- Da igual que sin firma no se pueda reproducir: cuanto menos se publique del
-- almacenamiento, menos superficie hay. El catálogo lee las lecciones por una
-- vista que lo omite, y la tabla deja de ser legible en abierto.
-- ────────────────────────────────────────────────────────────────
-- `video_url` SÍ se expone: son URLs externas que ya son públicas de por sí
-- (mp4 sueltos que había antes). Lo que se oculta es `video_uid`, el
-- identificador en Cloudflare.
drop view if exists public.tv_lessons_publicas;
create view public.tv_lessons_publicas as
  select l.id, l.title_id, l.position, l.name, l.duration_seconds, l.access,
         l.video_url,
         ((l.video_uid is not null and l.video_ready) or
          (l.video_url is not null and l.video_url <> '')) as tiene_video,
         l.created_at
    from public.tv_lessons l
    join public.tv_titles  t on t.id = l.title_id
   where t.status = 'published';

grant select on public.tv_lessons_publicas to anon, authenticated;

-- security_invoker = FALSE a propósito. Con `true` la vista aplicaría el RLS
-- de `tv_lessons`, que abajo se restringe al creador y a los administradores:
-- la vista "pública" no devolvería ni una fila al público y el catálogo
-- aparecería sin clases. Este salto del RLS es justo lo que se busca, y es
-- seguro porque la vista no expone `video_uid` y filtra los títulos sin
-- publicar. Es el patrón de "vista segura": la tabla queda cerrada y la vista
-- publica solo las columnas y filas que deben verse.
alter view public.tv_lessons_publicas set (security_invoker = false);

alter table public.tv_lessons enable row level security;

-- Lectura directa de la tabla: solo el creador del título y los administradores.
-- El público usa la vista.
drop policy if exists tv_lessons_read on public.tv_lessons;
create policy tv_lessons_read on public.tv_lessons
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.tv_titles t
       where t.id = tv_lessons.title_id and t.creator_id = auth.uid()
    )
  );

-- Escritura: el creador sobre lo suyo, y los administradores sobre todo.
-- Las subidas van por la función tv-upload, que usa service_role y salta esto.
drop policy if exists tv_lessons_write on public.tv_lessons;
create policy tv_lessons_write on public.tv_lessons
  for all using (
    public.is_admin()
    or exists (
      select 1 from public.tv_titles t
       where t.id = tv_lessons.title_id and t.creator_id = auth.uid()
    )
  ) with check (
    public.is_admin()
    or exists (
      select 1 from public.tv_titles t
       where t.id = tv_lessons.title_id and t.creator_id = auth.uid()
    )
  );

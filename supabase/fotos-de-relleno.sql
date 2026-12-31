-- Fotos de relleno: fuera las ALEATORIAS, se quedan las elegidas
-- Aplicado el 31/12/2026 en dos migraciones.
--
-- EL PROBLEMA
-- 163 imagenes del catalogo salian de picsum.photos. `/seed/NNN` solo hace la
-- foto ESTABLE, no la elige: es una imagen cualquiera de su catalogo
-- presentada como si fuera el local, el artista o el evento.
--
-- Y no se queda en la tarjeta: `scripts/gen-prerender.mjs` escribe esa URL en
-- `og:image`, asi que es lo que ve quien recibe el enlace por WhatsApp. Sin
-- foto, el prerenderizado deja `og-default.png`, que es la imagen de marca.
-- O sea que quitarla MEJORA lo que se ve al compartir, no solo la ficha.
--
-- LO QUE NO SE TOCA
-- Las 89 de Unsplash. Son fotos elegidas a proposito (baile, conciertos), su
-- licencia permite uso comercial y como marcador de posicion son correctas.
-- La diferencia con picsum es que aquellas son aleatorias. Quitarlas para
-- dejar un hueco no seria una mejora.
--
-- EL ORDEN IMPORTA
-- Primero el renderizado, luego el dato. `/venues` y `EventsPage` pintaban
-- `<img>` PELADOS, asi que quitar la foto antes de arreglarlos habria dejado
-- la imagen rota en las dos paginas principales del catalogo. Por eso los
-- locales fueron en una migracion y artistas/eventos en otra, cada una
-- despues de su arreglo de codigo.
--
-- `fila_id` ES TEXT, NO UUID
-- Nacio uuid y la segunda migracion fallo: los ids de ARTISTA no son uuids
-- (son `ga1`, `d5`...). Estaba avisado en CLAUDE.md y aun asi se cometio.
--
-- NO SE BORRAN A CIEGAS
-- Las 163 URLs quedan guardadas aqui, igual que `notas_inventadas_20261226`.
-- RLS activo y SIN GRANT para nadie: la leccion de `venues_backup_20261208`,
-- donde el GRANT era la bomba y el RLS solo la tapa.

create table if not exists public.fotos_relleno_20261231 (
  tabla       text not null,
  fila_id     text not null,
  columna     text not null,
  valor       text not null,
  guardado_en timestamptz not null default now(),
  primary key (tabla, fila_id, columna)
);

alter table public.fotos_relleno_20261231 enable row level security;
revoke all on public.fotos_relleno_20261231 from public, anon, authenticated;

insert into public.fotos_relleno_20261231 (tabla, fila_id, columna, valor)
select 'venues',  id::text, 'cover',  cover  from venues  where cover  ilike '%picsum%'
union all
select 'venues',  id::text, 'avatar', avatar from venues  where avatar ilike '%picsum%'
union all
select 'artists', id::text, 'cover',  cover  from artists where cover  ilike '%picsum%'
union all
select 'artists', id::text, 'avatar', avatar from artists where avatar ilike '%picsum%'
union all
select 'events',  id::text, 'cover',  cover  from events  where cover  ilike '%picsum%'
on conflict (tabla, fila_id, columna) do nothing;

update venues  set cover  = null where cover  ilike '%picsum%';
update venues  set avatar = null where avatar ilike '%picsum%';
update artists set cover  = null where cover  ilike '%picsum%';
update artists set avatar = null where avatar ilike '%picsum%';
update events  set cover  = null where cover  ilike '%picsum%';

-- COMPROBACION
-- Debe dar 163 guardadas y 0 restantes.
--
--   select
--    (select count(*) from fotos_relleno_20261231) guardadas,
--    (select count(*) from venues  where cover ilike '%picsum%' or avatar ilike '%picsum%')
--   +(select count(*) from artists where cover ilike '%picsum%' or avatar ilike '%picsum%')
--   +(select count(*) from events  where cover ilike '%picsum%') quedan,
--    (select has_table_privilege('anon','fotos_relleno_20261231','select')) anon_lee;
--
-- DESHACER una fila concreta:
--
--   update venues v set cover = f.valor
--   from fotos_relleno_20261231 f
--   where f.tabla='venues' and f.columna='cover' and v.id::text = f.fila_id
--     and v.id = '<id>';

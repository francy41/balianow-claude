-- FASE 1 de la auditoría del 27/12/2026: integridad referencial.
-- Aplicado como migración `integridad_referencial_fase_1`.
--
-- PUNTO DE PARTIDA: 59 de 134 tablas no tenían NI UNA clave foránea, y 81
-- columnas de clave foránea de todo el proyecto estaban SIN INDEXAR.
-- RESULTADO: 119 -> 161 claves foráneas · 81 -> 0 columnas sin índice ·
--            59 -> 31 tablas sin clave foránea.
--
-- Las 31 que quedan son correctas: catálogos (cities, dance_styles,
-- plan_prices, puntos_packs, tarifa_puntos, module_catalog, radio_stations…),
-- configuración (site_config, app_config, home_modules, tv_revenue_config),
-- respaldos y tablas de infraestructura. Solo UNA de las 31 tiene columnas
-- `*_id` uuid, `venues_backup_20261208`, y está excluida a propósito: es un
-- respaldo, no un modelo de datos.
--
-- ── COMPROBADO ANTES DE APLICAR (bloque que se deshace) ───────────────────
--  * CERO huérfanos en las 41 relaciones. 34 son sobre tabla vacía; las 8 con
--    datos (page_views con 4002 filas incluida) estaban limpias. Si hubiera
--    habido uno solo, la clave no se habría podido crear.
--  * `partners` NO tiene columna `id`: su clave primaria es `user_id`. Las
--    siete tablas con `partner_id` apuntan ahí, no a `auth.users`. Apuntar a
--    `partners` además obliga a que sea un partner de verdad. La primera
--    versión de este SQL asumía `partners(id)` y falló al ejecutarse.
--  * `rate_events.actor` se rellena con `auth.uid()` dentro de
--    `limitar_ritmo`, nunca con un id sintético para visitantes anónimos. Si
--    hubiera sido sintético, esta clave habría TUMBADO EL LIMITADOR en
--    caliente. Es la comprobación que más merecía la pena hacer.
--
-- ── CRITERIO DE `on delete`, que es lo que cambia el comportamiento ───────
--  * CASCADE  -> la fila hija no significa nada sin el padre (pertenencia,
--                acceso, actividad). Es la convención mayoritaria del
--                proyecto: `user_id -> auth.users on delete cascade` ya
--                aparecía 18 veces.
--  * SET NULL -> la fila es un REGISTRO que debe sobrevivir al borrado del
--                padre: contabilidad, facturación al anunciante y analítica.
--                Una impresión facturada ocurrió de verdad aunque luego se
--                borre al espectador.
--
-- Antes de esto un borrado SIEMPRE "funcionaba", dejando basura apuntando a
-- nada. Ahora limpia o conserva, según el caso, pero nunca deja una
-- referencia rota.
--
-- NO se tocan: `venues_backup_20261208` (respaldo) ni `partner_tasks.related_id`
-- (es polimórfica: apunta a tablas distintas según el tipo de tarea, así que
-- NO admite clave foránea).
--
-- ── PRUEBA DE QUE LA CLAVE HACE SU TRABAJO (bloque que se deshace) ────────
--   insert into tv_titles (id, creator_id, title)
--     values (gen_random_uuid(), gen_random_uuid(), 'x');
--   -> foreign_key_violation. Antes se insertaba sin protestar.
--
-- ── REVERSIBLE ───────────────────────────────────────────────────────────
-- Cada restricción se puede quitar una a una con
--   alter table public.<tabla> drop constraint <nombre>;
-- y los índices con `drop index public.idx_<tabla>_<columna>;`.

-- El SQL íntegro está en la migración `integridad_referencial_fase_1`.
-- Para verlo:  select * from supabase_migrations.schema_migrations
--              where version like '%integridad_referencial%';

-- Índices de las columnas de clave foránea (Postgres NO los crea solo, y sin
-- ellos cada borrado del padre recorre entera cada tabla hija).
-- Idempotente: se puede volver a ejecutar cuando se añadan más claves.
do $$
declare s text; n int := 0;
begin
  for s in
    select format('create index if not exists %I on public.%I (%I)',
             left('idx_' || c.relname || '_' || a.attname, 63), c.relname, a.attname)
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid
    join pg_attribute a on a.attrelid = c.oid and a.attnum = k.conkey[1]
    where k.contype='f' and c.relnamespace='public'::regnamespace and array_length(k.conkey,1)=1
      and not exists (select 1 from pg_index i where i.indrelid=c.oid and i.indkey[0]=a.attnum)
  loop
    execute s; n := n + 1;
  end loop;
  raise notice 'indices creados: %', n;
end $$;

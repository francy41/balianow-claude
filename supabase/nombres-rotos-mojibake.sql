-- Nombres rotos por doble codificación (mojibake) — 29/12/2026
--
-- «Daniel y DesirÃ©e» es UTF-8 leído como Latin-1. Salió de rebote al revisar
-- los locales de Sevilla: la consulta devolvió 6 filas donde había 4, y uno de
-- los duplicados ocultos tenía el nombre corrupto. Tirando del hilo apareció lo
-- que de verdad importa: 3 artistas y 5 eventos VISIBLES.
--
-- NO es cosmético. Esos nombres van al <title>, al JSON-LD, al prerenderizado y
-- al sitemap: es lo que ve Google y lo que se enseña al compartir el enlace.
--
-- DOS DETALLES QUE DECIDEN SI ESTO FUNCIONA:
--
-- 1. La conversión es WIN1252, NO LATIN1. El guion largo roto (â€”) lleva el
--    byte 0x80, que en CP1252 es el euro y en Latin-1 NO EXISTE. Con LATIN1 la
--    conversión lanza excepción y justo esas filas se quedan sin arreglar.
--
-- 2. No se actualiza a ciegas. Primero el SELECT de comprobación (abajo), se
--    miran los 8 antes/después, y solo entonces el UPDATE. La guarda `mejora()`
--    exige tres cosas: que la conversión no falle, que cambie algo, y que el
--    resultado YA NO tenga marcas de mojibake — así una cadena doblemente
--    codificada no se queda a medias sin que nadie se entere.

create or replace function pg_temp.arreglar(t text) returns text language plpgsql as $$
begin
  return convert_from(convert_to(t, 'WIN1252'), 'UTF8');
exception when others then
  return null;  -- no convertible: se deja como está y se mira a mano
end; $$;

create or replace function pg_temp.mejora(t text) returns boolean language sql as $$
  select pg_temp.arreglar(t) is not null
     and pg_temp.arreglar(t) <> t
     and pg_temp.arreglar(t) !~ '(Ã|Â|â€)';
$$;

-- ── 1. COMPROBAR ANTES DE ESCRIBIR ────────────────────────────────────────
select 'artists' as tabla, name as antes, pg_temp.arreglar(name) as despues
  from artists where name ~ '(Ã|Â|â€)' and deleted_at is null
union all
select 'events', title, pg_temp.arreglar(title) from events where title ~ '(Ã|Â|â€)';

-- ── 2. APLICAR ────────────────────────────────────────────────────────────
update artists set name = pg_temp.arreglar(name) where pg_temp.mejora(name);
update events  set title = pg_temp.arreglar(title) where pg_temp.mejora(title);

update artists set bio  = pg_temp.arreglar(bio)  where bio  is not null and pg_temp.mejora(bio);
update artists set city = pg_temp.arreglar(city) where city is not null and pg_temp.mejora(city);
update events set description = pg_temp.arreglar(description) where description is not null and pg_temp.mejora(description);
update events set city        = pg_temp.arreglar(city)        where city        is not null and pg_temp.mejora(city);
update events set location    = pg_temp.arreglar(location)    where location    is not null and pg_temp.mejora(location);

-- ── 3. VERIFICAR ──────────────────────────────────────────────────────────
select 'artists' as tabla, name as queda from artists where deleted_at is null and name ~ '(Ã|Â|â€)'
union all select 'events', title from events where title ~ '(Ã|Â|â€)';
-- Resultado el 29/12/2026: 0 filas.

-- ── LO QUE NO SE TOCÓ ─────────────────────────────────────────────────────
-- Quedan 17 en `venues`, TODAS ya ocultas con deleted_at, así que no las ve
-- nadie. No se arreglan porque arreglar una ficha oculta no cambia nada y
-- tocar filas que el propietario retiró no es decisión de Claude. Si alguna se
-- reactiva (poniendo deleted_at a null), pasarle antes la misma conversión:
--
--   update venues set name = pg_temp.arreglar(name) where id = '<id>' and pg_temp.mejora(name);

-- ── CÓMO ENCONTRAR MÁS ────────────────────────────────────────────────────
-- El patrón busca las secuencias típicas. Ampliarlo a otras tablas o columnas
-- de texto es cambiar la lista del union:
--
--   where <columna> ~ '(Ã|Â|â€)'
--
-- Ojo: 'Â' casa también con usos legítimos (Â° por ejemplo), por eso la guarda
-- `mejora()` comprueba el resultado y no solo la entrada.

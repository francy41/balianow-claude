-- cerrar-bucket-choreo-moves.sql — 26/12/2026
--
-- `choreo-moves` guarda los clips que graba MoveRecorder: la cara, la casa y
-- la VOZ de quien los graba (getUserMedia con audio: true). Estaba abierto:
--
--   choreo moves public read   -> SELECT para cualquiera, anon incluido. Y en
--     este proyecto "bucket publico" significa listable: comprobado con
--     `set local role anon` sobre `media`, un visitante sin sesion enumera sus
--     15 objetos. No era un enlace secreto que hubiera que adivinar, era un
--     directorio abierto.
--   choreo moves auth delete / auth update -> cualquier usuario con sesion
--     podia BORRAR o SOBRESCRIBIR los ficheros de otro. Ese agujero no
--     dependia de que el bucket fuese publico, y era el peor de los dos.
--
-- Se cierra ahora porque el bucket tiene 0 objetos y `dance_productions` 0
-- filas: no hay ni una URL publicada que romper. El dia que alguien grabe,
-- cerrarlo invalidaria enlaces ya repartidos.

update storage.buckets set public = false where id = 'choreo-moves';

drop policy if exists "choreo moves public read"  on storage.objects;
drop policy if exists "choreo moves auth write"   on storage.objects;
drop policy if exists "choreo moves auth update"  on storage.objects;
drop policy if exists "choreo moves auth delete"  on storage.objects;

-- Cada cual, y solo cada cual, dentro de su carpeta. El cliente escribe en
-- `<uid>/<fichero>`, asi que el primer tramo de la ruta es el dueno.
create policy "choreo_moves_leer_lo_propio" on storage.objects
  for select to authenticated
  using (bucket_id = 'choreo-moves' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "choreo_moves_subir_lo_propio" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'choreo-moves' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "choreo_moves_actualizar_lo_propio" on storage.objects
  for update to authenticated
  using (bucket_id = 'choreo-moves' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'choreo-moves' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "choreo_moves_borrar_lo_propio" on storage.objects
  for delete to authenticated
  using (bucket_id = 'choreo-moves' and (storage.foldername(name))[1] = auth.uid()::text);


-- ── Prueba (no deja datos: la excepcion final deshace el bloque) ────────────
-- Con el bucket vacio un `select` devuelve 0 filas diga lo que diga la
-- politica, asi que la prueba INSERTA dos clips, uno de cada persona.
--
-- Resultado obtenido el 26/12/2026:
--   anon ve 0 · A ve lo suyo: 1 · A ve lo de B: 0 · A borrando a B: denegado
--
-- do $$
-- declare
--   a uuid; b uuid; v_anon int; v_otro int; v_propio int; v_robo text;
-- begin
--   select id into a from auth.users
--     where coalesce(raw_user_meta_data->>'role','') not in ('admin','superadmin')
--     order by created_at desc limit 1;
--   select id into b from auth.users where id <> a order by created_at desc limit 1;
--
--   insert into storage.objects (bucket_id, name, owner) values
--     ('choreo-moves', a::text || '/mv_de_A.webm', a),
--     ('choreo-moves', b::text || '/mv_de_B.webm', b);
--
--   set local role anon;
--   select count(*) into v_anon from storage.objects where bucket_id = 'choreo-moves';
--   reset role;
--
--   set local role authenticated;
--   perform set_config('request.jwt.claims',
--     json_build_object('sub', a, 'role','authenticated')::text, true);
--   select count(*) into v_propio from storage.objects
--     where bucket_id='choreo-moves' and name like a::text || '/%';
--   select count(*) into v_otro from storage.objects
--     where bucket_id='choreo-moves' and name like b::text || '/%';
--   begin
--     delete from storage.objects where bucket_id='choreo-moves' and name like b::text || '/%';
--     v_robo := case when found then 'SI BORRO' else 'no borro nada' end;
--   exception when others then v_robo := 'denegado'; end;
--   reset role;
--
--   raise exception 'RESULTADO >>> anon ve % · A ve lo suyo: % · A ve lo de B: % · A borrando a B: %',
--     v_anon, v_propio, v_otro, v_robo;
-- end $$;

-- Cuenta de demostración para el revisor de Google Play.
--
-- POR QUE HACE FALTA: 16 rutas de la app van detrás de ProtectedRoute, así que
-- un revisor sin sesión no puede ver casi nada y la revisión se rechaza por
-- "no se puede evaluar la app". Play pide credenciales en Política de la app →
-- Acceso a la aplicación.
--
-- QUE RESUELVE ESTE GUION, y no es cosmético: el chat de BailaNow exige MATCH
-- MUTUO (política RLS de `messages`). Una cuenta demo recién creada abre el
-- chat y ve una pantalla VACIA, y el revisor concluye que la función no
-- funciona. Aquí se le prepara un match con conversación y una publicación en
-- el muro, que hoy está a 0 filas.
--
-- COMO SE USA
--   1. Francy crea la cuenta normalmente en https://www.bailanow.com/auth
--      con un correo y una contraseña que elija ella. La contraseña NO entra
--      aquí ni en ningún chat: este guion no la necesita para nada.
--   2. Se cambia la línea CORREO_DEMO de abajo por ese correo.
--   3. Se ejecuta entero.
--
-- La contraseña solo se escribe en un sitio: el formulario de Play Console.
--
-- PROBADO el 30/12/2026 ejecutándolo entero en un bloque que se deshace solo
-- (`raise exception` al final), no leyéndolo:
--   likes=2 · mensajes=3 · publicaciones=1 · presencias=2
--   hay_match(demo, pareja) = TRUE   <- lo que decide que el chat no salga vacío
--   local elegido = HOMERUN GALLERY DISCO (el único con dueño real)
-- Comprobado después que no quedó ni una fila.

do $$
declare
  -- >>> UNICA LINEA QUE HAY QUE CAMBIAR <<<
  CORREO_DEMO constant text := 'demo.play@bailanow.com';

  v_demo    uuid;
  v_pareja  uuid;
  v_local   uuid;
  v_noche   date := current_date;
begin
  -- 1. La cuenta demo tiene que existir ya: la crea una persona desde la web,
  --    para que la contraseña la elija ella y no pase por aquí.
  select id into v_demo from auth.users where lower(email) = lower(CORREO_DEMO);
  if v_demo is null then
    raise exception 'No existe ninguna cuenta con el correo %. Creala primero en /auth.', CORREO_DEMO;
  end if;

  -- 2. La pareja del match. Se crea aquí porque NADIE inicia sesión con ella:
  --    solo existe para que el match sea mutuo y el chat tenga contenido. La
  --    contraseña es aleatoria y no se guarda en ningún sitio ni se imprime,
  --    así que la cuenta no es accesible ni siquiera para nosotros.
  select id into v_pareja from auth.users where email = 'demo.pareja@bailanow.com';
  if v_pareja is null then
    v_pareja := gen_random_uuid();
    insert into auth.users (
      id, instance_id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous
    ) values (
      v_pareja, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'demo.pareja@bailanow.com', crypt(encode(gen_random_bytes(32), 'hex'), gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Lucía (demo)"}'::jsonb, false, false
    );
  end if;

  -- 3. Los dos perfiles. El nombre lleva "(demo)" A PROPOSITO: estas dos fichas
  --    se ven en el directorio público como cualquier otra, y una persona real
  --    que se las encuentre tiene que poder entender qué son. Inventar dos
  --    bailarines creíbles sería sembrar datos falsos en un catálogo real.
  insert into profiles (id, full_name, email, city, country, gender, styles, bio, solo_verificados)
  values (v_demo, 'Revisor Play (demo)', CORREO_DEMO, 'Madrid', 'ES', 'mujer',
          array['Bachata','Salsa'],
          'Cuenta de demostración para la revisión de Google Play.', false)
  on conflict (id) do update set
    city = 'Madrid', country = 'ES', gender = 'mujer',
    styles = array['Bachata','Salsa'],
    bio = 'Cuenta de demostración para la revisión de Google Play.',
    -- solo_verificados viene activado por defecto y dejaría la lista del local
    -- vacía para el revisor, que es justo lo que se intenta evitar.
    solo_verificados = false;

  insert into profiles (id, full_name, email, city, country, gender, styles, bio, solo_verificados)
  values (v_pareja, 'Lucía (demo)', 'demo.pareja@bailanow.com', 'Madrid', 'ES', 'mujer',
          array['Bachata'], 'Perfil de demostración para la revisión de Google Play.', false)
  on conflict (id) do update set solo_verificados = false;

  -- 4. Match mutuo. Sin las DOS filas, la política de `messages` rechaza el
  --    insert y el chat sigue vacío.
  insert into partner_likes (from_user, to_user) values (v_demo, v_pareja)
    on conflict do nothing;
  insert into partner_likes (from_user, to_user) values (v_pareja, v_demo)
    on conflict do nothing;

  -- 5. Conversación. Se insertan con la clave de servicio, que salta el RLS;
  --    el cobro de mensajes extra no se dispara porque son 2, muy por debajo
  --    de los 30 gratis de site_config.
  if not exists (select 1 from messages
                 where (sender_id = v_demo and receiver_id = v_pareja)
                    or (sender_id = v_pareja and receiver_id = v_demo)) then
    insert into messages (sender_id, receiver_id, content, is_read, created_at) values
      (v_pareja, v_demo, '¡Hola! Te vi bailando bachata el sábado 😊', true, now() - interval '2 hours'),
      (v_demo, v_pareja, '¡Hola! Sí, estuve allí. ¿Vas el próximo finde?', true, now() - interval '1 hour'),
      (v_pareja, v_demo, 'Seguro. Nos vemos en la pista 💃', false, now() - interval '20 minutes');
  end if;

  -- 6. Presencia en un local real y verificado, para que la pestaña social del
  --    local no salga vacía. Se elige uno verificado de verdad, no el primero
  --    que salga.
  select id into v_local from venues
   where verificado is true and deleted_at is null and city = 'Madrid'
   order by reclamado desc, created_at limit 1;

  if v_local is not null then
    -- DOS valores que no son los que parecen, los dos cazados ejecutando esto,
    -- no leyéndolo, y los dos habrían dado un 23514 igual que el origen
    -- 'mensajes' del cobro de mensajes extra:
    --   visibility  -> solo ('todos','privado').  NO existe 'publico'.
    --   verified_via-> solo ('qr','local').       NO existe 'manual'.
    -- 'local' es justamente "lo confirmó el local desde su panel", que es el
    -- caso que se está simulando.
    insert into venue_checkins (user_id, venue_id, visibility, noche, expires_at, verified, verified_via)
    select v, v_local, 'todos', v_noche, now() + interval '12 hours', true, 'local'
      from unnest(array[v_demo, v_pareja]) as v
     where not exists (
       select 1 from venue_checkins c
        where c.user_id = v and c.venue_id = v_local and c.noche = v_noche);
  end if;

  -- 7. Una publicación en el muro, que hoy está a 0 filas. Sin esto el revisor
  --    abre /muro y ve un feed vacío.
  if not exists (select 1 from posts where user_id = v_pareja and deleted_at is null) then
    -- Mismas columnas que escribe `publicar()` en src/lib/feed.ts y ni una más.
    -- En concreto NO se toca `admin_status`: el muro no lo escribe y su feed
    -- tampoco filtra por él (solo por deleted_at), así que ponerlo a mano sería
    -- inventar un valor que la app nunca pone.
    insert into posts (user_id, venue_id, media, media_url, content, city, type, created_at)
    values (v_pareja, v_local, '[]'::jsonb, null,
            'Primera noche de bachata del año. La pista estaba llena 🔥',
            'Madrid', 'text', now() - interval '3 hours');
  end if;

  raise notice 'Cuenta demo lista. demo=% pareja=% local=%', v_demo, v_pareja, coalesce(v_local::text,'(ninguno)');
end $$;


-- ---------------------------------------------------------------------------
-- COMPROBACION (ejecutar después; debe dar 2 likes, 3 mensajes, 1 publicación)
-- ---------------------------------------------------------------------------
-- select
--   (select count(*) from partner_likes l
--      join auth.users a on a.id = l.from_user
--      join auth.users b on b.id = l.to_user
--     where a.email in ('demo.play@bailanow.com','demo.pareja@bailanow.com')
--       and b.email in ('demo.play@bailanow.com','demo.pareja@bailanow.com')) as likes,
--   (select count(*) from messages m
--      join auth.users a on a.id = m.sender_id
--     where a.email like 'demo.%@bailanow.com') as mensajes,
--   (select count(*) from posts p
--      join auth.users a on a.id = p.user_id
--     where a.email like 'demo.%@bailanow.com' and p.deleted_at is null) as publicaciones;


-- ---------------------------------------------------------------------------
-- DESHACER (cuando la app esté publicada y la demo ya no haga falta)
--
-- Se OCULTAN, no se borran: es el mecanismo que usa todo el proyecto y lo
-- respetan listas, sitemap y seo-data. Borrar la cuenta de la pareja en
-- auth.users arrastraría en cascada su perfil, sus mensajes y su publicación,
-- y eso ya sería borrar datos, que no es decisión del código.
-- ---------------------------------------------------------------------------
-- update profiles set deleted_at = now()
--  where email in ('demo.play@bailanow.com','demo.pareja@bailanow.com');
-- update posts set deleted_at = now()
--  where user_id in (select id from auth.users where email = 'demo.pareja@bailanow.com');

-- Eliminación de cuenta iniciada por la propia persona, DENTRO de la app.
--
-- POR QUE EXISTE: Google Play lo exige a toda app que permita crear una cuenta.
-- No basta la pagina web (/legal/eliminar-cuenta): hacen falta LAS DOS, y la
-- parte de dentro de la app no existia.
--
-- ───────────────────────────────────────────────────────────────────────────
-- POR QUE NO VALE `auth.admin.deleteUser()` A SECAS
-- ───────────────────────────────────────────────────────────────────────────
-- Es lo primero que uno escribe y falla de dos maneras distintas, las dos
-- comprobadas leyendo las claves foraneas reales del proyecto, no suponiendo:
--
-- 1. FALLARIA EN SECO para casi cualquier persona real. Hay 18 columnas con
--    `on delete no action` apuntando a `profiles` o a `auth.users`. En cuanto
--    alguien tenga un local, un evento, un servicio o una resena, el borrado
--    revienta con un foreign_key_violation. Un boton que funciona solo con
--    cuentas vacias es peor que no tenerlo: falla el dia que se usa de verdad.
--
-- 2. DESTRUIRIA LA CONTABILIDAD. `transactions.user_id` va en CASCADE hacia
--    `profiles`, asi que borrar la cuenta se llevaria por delante los apuntes
--    de cobro. La pagina legal promete conservarlos 6 anos (art. 30 del Codigo
--    de Comercio) y la ley obliga a ello. Lo mismo con `withdrawals` y
--    `subscriptions`.
--
-- Las tres son nulables, asi que el rastro contable se DESATA de la persona en
-- vez de borrarse: la fila sobrevive sin apuntar a nadie.
--
-- ───────────────────────────────────────────────────────────────────────────
-- POR QUE UNA FUNCION SQL Y NO UNA EDGE FUNCTION
-- ───────────────────────────────────────────────────────────────────────────
-- - `auth.uid()` nativo: la persona solo puede borrarse a si misma, sin que
--   haya que pasar ningun identificador desde el navegador.
-- - No hace falta clave de servicio en ningun sitio.
-- - Todo ocurre en UNA transaccion: o se hace entero o no se hace nada. Con una
--   Edge Function habria un punto intermedio en el que la cuenta esta medio
--   borrada.
-- - Las sesiones abiertas mueren solas: `auth.sessions` va en CASCADE desde
--   `auth.users`, comprobado. No hay que cerrarlas a mano.
--
-- ───────────────────────────────────────────────────────────────────────────
-- QUE SE HACE CON CADA COSA, Y POR QUE
-- ───────────────────────────────────────────────────────────────────────────
-- BORRAR  lo que es contenido personal: publicaciones, comentarios, mensajes,
--         likes, presencias, resenas escritas, videos del estudio, y los
--         anuncios que publico (servicios, cursos, bolos, ofertas). Casi todo
--         va solo por CASCADE desde `auth.users`; los anuncios hay que
--         borrarlos a mano porque su clave es `no action` y no tienen borrado
--         suave.
-- DESATAR lo que es catalogo publico: `venues.owner_id` y `events.owner_id` a
--         NULL. Una discoteca no desaparece porque su duena se vaya; la ficha
--         se queda sin reclamar, que es justo lo que significa la columna
--         generada `venues.reclamado`.
-- DESATAR lo que es registro que debe sobrevivir: contabilidad, disputas,
--         escrows, moderacion y verificaciones. La fila se queda, el actor
--         pasa a NULL.
--
-- NO se anonimiza `profiles`: se borra entera por CASCADE, que es mas limpio
-- que dejar una fila fantasma con los campos en blanco.

create or replace function public.eliminar_mi_cuenta(p_confirmacion text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_rol   text;
  v_mail  text;
  v_borrado jsonb;
begin
  if v_uid is null then
    raise exception 'Hay que haber iniciado sesion para eliminar la cuenta.'
      using errcode = '28000';
  end if;

  -- Defensa en profundidad. La pantalla ya pide confirmar, pero una llamada
  -- directa a /rest/v1/rpc/ se salta la pantalla, no la funcion.
  if p_confirmacion is distinct from 'ELIMINAR' then
    raise exception 'Confirmacion incorrecta.' using errcode = '22023';
  end if;

  select p.role, p.email into v_rol, v_mail
    from public.profiles p where p.id = v_uid;

  -- Una cuenta de administracion NO se borra desde aqui, y no es paternalismo:
  -- se lleva por delante invitaciones, acciones de moderacion y el rastro de
  -- quien aprobo que. Ademas, si alguien roba una sesion de superadmin, esto
  -- le quita la forma mas rapida de hacer dano irreversible.
  if v_rol in ('admin', 'superadmin') then
    raise exception 'Una cuenta de administracion no se elimina desde la app. Escribe a hola@bailanow.com.'
      using errcode = '42501';
  end if;

  -- ── 1. Desatar lo que debe SOBREVIVIR ────────────────────────────────────
  -- Contabilidad. `transactions` es el caso critico: su clave va en CASCADE,
  -- asi que sin esta linea el borrado se llevaria los apuntes de cobro.
  update public.transactions  set user_id      = null where user_id      = v_uid;
  update public.withdrawals   set performer_id = null where performer_id = v_uid;
  update public.subscriptions set user_id      = null where user_id      = v_uid;
  update public.purchases     set user_id      = null where user_id      = v_uid;
  update public.tickets       set user_id      = null where user_id      = v_uid;

  -- Catalogo publico: la ficha se queda, sin dueno.
  update public.venues set owner_id = null where owner_id = v_uid;
  update public.events set owner_id = null where owner_id = v_uid;

  -- Registros de operaciones y de moderacion.
  update public.contracts          set artist_id    = null where artist_id    = v_uid;
  update public.contracts          set client_id    = null where client_id    = v_uid;
  update public.disputes           set requester_id = null where requester_id = v_uid;
  update public.disputes           set winner_id    = null where winner_id    = v_uid;
  update public.escrows            set payee_id     = null where payee_id     = v_uid;
  update public.escrows            set payer_id     = null where payer_id     = v_uid;
  update public.moderation_actions set admin_id     = null where admin_id     = v_uid;
  update public.moderation_actions set target_id    = null where target_id    = v_uid;
  update public.profile_claims     set reviewed_by  = null where reviewed_by  = v_uid;
  update public.venue_checkins     set verified_by  = null where verified_by  = v_uid;
  update public.withdrawals        set reviewed_by  = null where reviewed_by  = v_uid;

  -- ── 2. Borrar los anuncios que publico ───────────────────────────────────
  -- Van a mano porque su clave es `no action` y estas tablas no tienen
  -- `deleted_at`: dejar un servicio sin dueno que alguien pueda intentar
  -- contratar es peor que quitarlo.
  update public.contracts set job_id = null
   where job_id in (select s.id from public.services s where s.owner_id = v_uid);
  delete from public.services where owner_id = v_uid;
  delete from public.courses  where owner_id = v_uid;
  delete from public.gigs     where user_id  = v_uid;
  delete from public.jobs     where user_id  = v_uid;
  delete from public.reviews  where author_id = v_uid;

  -- ── 3. Los ficheros subidos NO se borran aqui ────────────────────────────
  -- La primera version de esta funcion llevaba
  --     delete from storage.objects where owner = v_uid;
  -- y la prueba la tumbo con un 42501:
  --     "Direct deletion from storage tables is not allowed. Use the Storage
  --      API instead."  (trigger storage.protect_delete)
  --
  -- O sea que Supabase lo prohibe a proposito, porque borrar la fila dejaria
  -- el fichero huerfano en el almacen. Los ficheros los quita el CLIENTE con
  -- la API de Storage ANTES de llamar aqui (src/lib/eliminarCuenta.ts), que
  -- ademas puede hacerlo con la sesion de la propia persona: las politicas de
  -- `choreo-moves` ya acotan cada cual a su primer tramo de ruta `<uid>/`.
  --
  -- Esto solo se supo EJECUTANDOLO. Leyendo el codigo, el `delete` parecia
  -- correcto.

  v_borrado := jsonb_build_object(
    'eliminado', true,
    'cuenta',    v_mail,
    'cuando',    now()
  );

  -- ── 4. La cuenta ─────────────────────────────────────────────────────────
  -- Arrastra en cascada `profiles` y todo el contenido personal, y cierra las
  -- sesiones abiertas via `auth.sessions`.
  delete from auth.users where id = v_uid;

  return v_borrado;
end $$;

-- `CREATE FUNCTION` concede EXECUTE a PUBLIC, y `anon` lo hereda por ser
-- miembro de PUBLIC. Revocar solo de `anon, authenticated` NO basta: hay que
-- nombrar a `public`. Es la trampa que ya salio cara en este proyecto con
-- `asentar_puntos`, donde cualquiera podia acreditarse puntos sin pagar.
revoke all on function public.eliminar_mi_cuenta(text) from public, anon, authenticated;
grant execute on function public.eliminar_mi_cuenta(text) to authenticated;

comment on function public.eliminar_mi_cuenta(text) is
  'Elimina la cuenta de quien llama (auth.uid()). Conserva contabilidad y registros desatandolos. Exige p_confirmacion = ELIMINAR. Rechaza cuentas de administracion.';


-- ───────────────────────────────────────────────────────────────────────────
-- EL REGISTRO DE AUDITORIA BLOQUEABA SU PROPIA CLAVE FORANEA
-- ───────────────────────────────────────────────────────────────────────────
-- Segundo fallo que solo salio EJECUTANDO la funcion. `audit_logs.actor_id`
-- apunta a `auth.users` con `on delete set null`, pero el guardia de
-- inmutabilidad `audit_logs_solo_añadir()` rechazaba TODO update, el de la
-- propia clave foranea incluido. Resultado: borrar una cuenta fallaba con
--     42501 El registro de auditoria no se puede modificar (fila ...)
-- lanzado por el guardia, no por un permiso.
--
-- Es un choque entre dos disenos correctos: un registro que no se puede tocar y
-- una cuenta que se tiene que poder borrar. Se abre una rendija del tamano
-- exacto del problema: se admite el UPDATE solo si lo UNICO que cambia es
-- `actor_id`, y solo de un valor a NULL.
--
-- Por que esto NO vacia el registro: la fila conserva `actor_email` y
-- `actor_role`, que es quien hizo la accion. Lo que se suelta es el puntero a
-- una cuenta que ya no existe, no la autoria. Y el cliente no puede abusar de
-- la rendija: `authenticated` solo tiene SELECT sobre la tabla.

create or replace function public."audit_logs_solo_añadir"()
returns trigger
language plpgsql
set search_path to ''
as $function$
declare
  v_igualada public.audit_logs;
begin
  if tg_op = 'UPDATE' then
    -- Copia de NEW con el actor_id de OLD: si asi resulta identica a OLD,
    -- entonces actor_id era el unico campo que cambiaba.
    v_igualada := new;
    v_igualada.actor_id := old.actor_id;

    if new.actor_id is null
       and old.actor_id is not null
       and v_igualada is not distinct from old then
      return new;
    end if;

    raise exception 'El registro de auditoria no se puede modificar (fila %)', old.id
      using errcode = '42501';
  end if;

  if old.created_at > now() - interval '365 days' then
    raise exception 'No se puede borrar un apunte de auditoria de menos de 365 dias (fila %)', old.id
      using errcode = '42501';
  end if;
  return old;
end $function$;


-- ───────────────────────────────────────────────────────────────────────────
-- PROBADO EJECUTANDOLO (30/12/2026), no leyendolo
-- ───────────────────────────────────────────────────────────────────────────
-- Bloque que se deshace solo: se crea una persona sintetica con un local, un
-- servicio, un curso, una publicacion, un cobro y un apunte de auditoria; se
-- borra A SI MISMA con `set local role authenticated` y sus claims (con el rol
-- de la consola el RLS no se aplica y la prueba sale falsamente en verde); y se
-- cuenta lo que queda.
--
--   BORRADO (0):     usuario · perfil · publicacion · servicio · curso
--   CONSERVADO (1):  cobro, y con user_id a NULL
--                    local, y con owner_id a NULL (ficha sin reclamar)
--                    apunte de auditoria, conservando actor_email
--
-- Los dos fallos de arriba (storage y auditoria) los encontro esta prueba. Si
-- se toca la funcion, se vuelve a ejecutar: leerla no basta, ya se vio.


-- ───────────────────────────────────────────────────────────────────────────
-- COMPROBACION DE PERMISOS (debe dar anon=false, authenticated=true)
-- ───────────────────────────────────────────────────────────────────────────
-- select has_function_privilege('anon',          'public.eliminar_mi_cuenta(text)', 'execute') as anon,
--        has_function_privilege('authenticated', 'public.eliminar_mi_cuenta(text)', 'execute') as authenticated;
--
-- Mirar que `anon` no salga en el ACL NO vale: la entrada `=X/postgres`, con
-- destinatario vacio, ES public, y anon lo hereda.

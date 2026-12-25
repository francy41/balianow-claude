-- BailaNow · Revocar de PUBLIC (no solo de anon) y cerrar los avisos del linter
-- Aplicado el 25/12/2026. Idempotente.
--
-- ═════════════════════════════════════════════════════════════════════════════
-- 1. EL AGUJERO GORDO: UNA REVOCACIÓN MÍA INCOMPLETA
-- ═════════════════════════════════════════════════════════════════════════════
-- En diciembre se "revocaron" las funciones internas de puntos con
--
--     revoke all on function ... from anon, authenticated;
--
-- y eso NO BASTA. En Postgres, `CREATE FUNCTION` concede EXECUTE a **PUBLIC** por
-- defecto. Quitar `anon` y `authenticated` deja intacta esa concesión a PUBLIC, y
-- `anon` la sigue heredando por ser miembro de PUBLIC. Se ve en el ACL: la
-- entrada **`=X/postgres`**, con el destinatario vacío a la izquierda del `=`,
-- ES PUBLIC.
--
--   asentar_puntos          {=X/postgres, postgres=X/postgres, service_role=X/postgres}  ← anon SÍ podía
--   add_to_wallet           {postgres=X/postgres, service_role=X/postgres}               ← anon NO podía
--
-- La diferencia entre las dos es exactamente esa entrada. `add_to_wallet` se
-- había hecho bien; las de puntos, no.
--
-- EXPLOTABLE, comprobado antes del arreglo con `set local role anon`:
--
--     select acreditar_recarga_puntos(<cualquier usuario>, 'puntos_50', '<texto libre>');
--     -> {"repetida": false, "puntos": 600, "saldo": 600}
--
-- Es decir: cualquiera en internet podía acreditarse el pack de 50 € sin pagar,
-- llamando a /rest/v1/rpc/acreditar_recarga_puntos con la clave anon, que va
-- dentro del paquete del navegador. `asentar_puntos` solo la frenaba un CHECK
-- sobre `origen`, que no es una autorización: con un valor válido habría pasado.
--
-- Ninguna de las dos comprueba admin ni auth.uid() A PROPÓSITO: las llama el
-- webhook de Stripe con la clave de servicio, que salta todos los permisos. Lo
-- que tenían que ser es inalcanzables desde fuera.
--
-- La forma correcta lleva `public` en la lista.

revoke all on function public.asentar_puntos(uuid, integer, text, text, uuid, text, boolean)
  from public, anon, authenticated;
revoke all on function public.acreditar_recarga_puntos(uuid, text, text)
  from public, anon, authenticated;

-- Mismo descuido, menos grave pero igual de innecesario de exponer:
--   · recalcular_scores_tv: la llama pg_cron y no comprueba nada dentro; abierta,
--     permite forzar un recálculo del catálogo entero a voluntad.
--   · limitar_ritmo: es el propio limitador. Quien lo llama a mano se gasta su
--     cuota y escribe en rate_events.
--   · auto_create_payouts: es función de TRIGGER (returns trigger), así que por
--     RPC no se puede usar de forma útil, pero no pinta nada concedida.
revoke all on function public.recalcular_scores_tv()                  from public, anon, authenticated;
revoke all on function public.limitar_ritmo(text, integer, interval)  from public, anon, authenticated;
revoke all on function public.auto_create_payouts()                   from public, anon, authenticated;

-- NO se tocan, y conviene dejar dicho por qué:
--   · suspender_usuario, cerrar_periodo_tv y approve_creator_application llevan
--     `if not public.is_admin() then raise exception` DENTRO. El permiso sobra,
--     pero la puerta está cerrada por dentro.
--   · registrar_minutos_tv y dance_add_points las llama el navegador: tienen que
--     seguir siendo ejecutables, y ambas se defienden con auth.uid() dentro.
--
-- REGLA PARA LA PRÓXIMA VEZ: al revocar EXECUTE, `from public, anon,
-- authenticated`. Y comprobarlo con `has_function_privilege('anon', ..., 'execute')`,
-- que es lo único que dice la verdad — mirar que no aparezca `anon` en el ACL
-- NO basta.

-- ═════════════════════════════════════════════════════════════════════════════
-- 2. search_path FIJO EN LAS DOS FUNCIONES QUE LO TENÍAN MUTABLE
-- ═════════════════════════════════════════════════════════════════════════════
-- Una función sin `search_path` fijo resuelve los nombres sin cualificar con el
-- search_path de QUIEN LA LLAMA. En una SECURITY DEFINER eso es grave; en una
-- IMMUTABLE que sostiene un índice es peor de otra forma: si cambia lo que
-- devuelve, el índice pasa a mentir y las búsquedas dejan de encontrar filas que
-- SÍ están.
--
-- `f_unaccent` es justo ese caso: IMMUTABLE y detrás de `tv_titles_trgm_idx ON
-- tv_titles`. Lo que la salva es que su cuerpo ya está COMPLETAMENTE CUALIFICADO
-- —`extensions.unaccent('extensions.unaccent', $1)`— así que fijarlo no cambia ni
-- un resultado y el índice sigue válido. Se fija para que siga siendo verdad si
-- mañana alguien edita el cuerpo y se deja un nombre sin cualificar.
--
-- Comprobado después: f_unaccent('Canción…ñandú') -> 'Cancion…nandu', índice
-- `indisvalid = true`, y buscar_tv('bachata'), ('bachta') y ('cancion') siguen
-- devolviendo resultados — la tolerancia a erratas incluida.
alter function public.f_unaccent(text)          set search_path = '';
alter function public.tv_marcar_publicacion()   set search_path = '';

-- ═════════════════════════════════════════════════════════════════════════════
-- 3. pg_net FUERA DE `public`
-- ═════════════════════════════════════════════════════════════════════════════
-- No admite `ALTER EXTENSION ... SET SCHEMA` ("does not support SET SCHEMA",
-- SQLSTATE 0A000: no es reubicable), así que la única vía es tirarla y recrearla.
--
-- Comprobado antes de tocarla que no había nada en vuelo ni nada que dependiera:
--   · net.http_request_queue: 0 pendientes
--   · net._http_response: 0 respuestas guardadas
--   · ningún webhook de BD usa http_request
--   · ninguna función de la aplicación llama a net.http_post/get/delete (la única
--     referencia es extensions.grant_pg_net_access, de Supabase, sin dependencia
--     de catálogo sobre la extensión)
--
-- ALCANCE REAL, para no venderlo como lo que no es: sus FUNCIONES ya vivían en el
-- esquema `net`, no en `public`. El aviso del linter es por el esquema donde está
-- REGISTRADA la extensión, no por dónde están sus objetos. El riesgo que persigue
-- ese aviso —que una extensión deje funciones en `public` para que alguien las
-- sombree— aquí no existía. Se hace porque el inventario queda limpio, no porque
-- cerrara un agujero.
--
-- Va en UNA transacción: si el create fallara, el drop se deshace y el proyecto
-- no se queda sin pg_net.
do $$
begin
  if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
             where e.extname = 'pg_net' and n.nspname = 'public') then
    execute 'drop extension pg_net';
    execute 'create extension pg_net with schema extensions';
  end if;
end $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- 4. LO QUE NO SE PUEDE HACER DESDE SQL
-- ═════════════════════════════════════════════════════════════════════════════
-- `auth_leaked_password_protection` (contrastar contraseñas contra
-- HaveIBeenPwned) es configuración de Auth, no base de datos. No hay forma de
-- activarla por SQL ni con las herramientas de este entorno: se activa en el
-- panel de Supabase → Authentication → Sign In / Providers → Password →
-- "Leaked password protection", o con un token del Management API
-- (PATCH /v1/projects/{ref}/config/auth, password_hibp_enabled = true).

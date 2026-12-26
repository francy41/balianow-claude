-- resumen-diario-de-reportes.sql — 26/12/2026
--
-- Sustituye el correo POR CADA reporte por un resumen diario.
--
-- Lo que habia: cuatro sitios del navegador (`PostCard`, `DanceReviews`,
-- `DirectThread`, `VenueCheckIn`) llamaban a `send-email` con `admin_reporte`
-- justo despues de insertar el reporte. Un correo por cada uno. No habia
-- ningun trigger en `user_reports`: el aviso salia del cliente.
--
-- Lo que hay ahora:
--   · Un reporte suelto NO manda correo: se queda para el resumen.
--   · A partir de 3 reportes sobre la misma persona SI se avisa al momento.
--     Tres es "hay un patron"; uno es "alguien se ha quejado".
--   · Una vez al dia sale el resumen, y solo si hay algo que contar.
--
-- El umbral 3 vive en `REPORTES_URGENTE`, dentro de `send-email`, y es el mismo
-- que ya usaba la plantilla para pintar el aviso en rojo.

-- Datos del resumen. Se calculan AQUI y no en el navegador porque
-- `user_reports` solo deja a cada usuario ver los suyos: desde el cliente no se
-- puede saber si alguien acumula un patron. Es la misma razon por la que
-- `contarReportes` vive en la Edge Function con la clave de servicio.
create or replace function public.resumen_reportes()
returns json
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_pendientes int;
  v_nuevos     int;
  v_reincidentes json;
  v_motivos      json;
begin
  select count(*) into v_pendientes
    from public.user_reports where status = 'pendiente';

  select count(*) into v_nuevos
    from public.user_reports where created_at > now() - interval '24 hours';

  -- Quien acumula tres o mas reportes sin resolver. Es el dato que de verdad
  -- hace falta mirar: un reporte suelto puede ser un roce, tres es un patron.
  select coalesce(json_agg(x order by x.veces desc), '[]'::json) into v_reincidentes
  from (
    select coalesce(p.full_name, 'Usuario ' || left(r.reported_id::text, 8)) as nombre,
           count(*) as veces
      from public.user_reports r
      left join public.profiles p on p.id = r.reported_id
     where r.status = 'pendiente'
     group by r.reported_id, p.full_name
    having count(*) >= 3
     limit 10
  ) x;

  -- Los motivos mas repetidos del dia, para ver de un vistazo de que va.
  select coalesce(json_agg(y order by y.veces desc), '[]'::json) into v_motivos
  from (
    select coalesce(nullif(trim(reason), ''), 'sin especificar') as motivo,
           count(*) as veces
      from public.user_reports
     where created_at > now() - interval '24 hours'
     group by 1
     limit 8
  ) y;

  return json_build_object(
    'pendientes',   v_pendientes,
    'nuevos',       v_nuevos,
    'reincidentes', v_reincidentes,
    'motivos',      v_motivos
  );
end $$;

-- Solo la clave de servicio: la llama `send-email` para componer el resumen.
-- Abierta a `anon` seria una lista de quien esta reportado y por que.
revoke all on function public.resumen_reportes() from public, anon, authenticated;


-- La tarea diaria. 09:10 UTC (10:10 en Espana en invierno): a primera hora
-- util, no de madrugada, para que se lea el dia que llega. Minuto 10 y no en
-- punto, porque las tareas a y en punto compiten entre ellas.
--
-- NO hace falta ninguna clave en la llamada: los tipos `admin_*` resuelven sus
-- destinatarios en el servidor, y `admin_resumen` ademas calcula sus propios
-- numeros. Si no hay nada que contar no manda nada, asi que esto no genera un
-- correo diario vacio — que es lo que ensena a ignorar un aviso.
select cron.schedule(
  'bailanow-resumen-reportes',
  '10 9 * * *',
  $$select net.http_post(
      url := 'https://lpwwdjujxwxdvyoznehp.supabase.co/functions/v1/send-email',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := '{"type":"admin_resumen"}'::jsonb)$$
);


-- ── Pruebas, hechas el 26/12/2026 ──────────────────────────────────────────
-- Con 0 reportes:
--   resumen vacio ................................ {"sent":false,"motivo":"nada que resumir"}
--   resumen con cifras INVENTADAS en el cuerpo ... {"sent":false,"motivo":"nada que resumir"}
--   un reporte suelto ............................ {"sent":false,"motivo":"va al resumen diario"}
--
-- Con 3 reportes de prueba sobre la misma persona (insertados y luego borrados):
--   resumen ...................................... {"sent":true,"destinatarios":2}
--   y el calculo: pendientes 3, nuevos 3, 1 reincidente con 3, 2 motivos.
--
-- La segunda prueba es la que importa de seguridad: `admin_*` no exige
-- credenciales (lo llaman usuarios normales al reportar), asi que una llamada
-- falsa podria inventarse una crisis de moderacion. No puede: los numeros los
-- pide la funcion a la base de datos y lo que venga en `data` se descarta.
--
-- Para dispararlo a mano:
--   select net.http_post(
--     url := 'https://lpwwdjujxwxdvyoznehp.supabase.co/functions/v1/send-email',
--     headers := '{"Content-Type":"application/json"}'::jsonb,
--     body := '{"type":"admin_resumen"}'::jsonb);
--
-- Para quitarlo:  select cron.unschedule('bailanow-resumen-reportes');

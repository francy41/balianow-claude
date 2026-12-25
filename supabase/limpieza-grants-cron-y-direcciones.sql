-- BailaNow · Lo que quedaba suelto: GRANTs que solo salvaba el RLS, los dos cron
-- que faltaban, y una direccion postal publicada.
-- Aplicado el 25/12/2026. Idempotente.

-- ═════════════════════════════════════════════════════════════════════════════
-- 1. GRANTS QUE SOLO SALVABA EL RLS
-- ═════════════════════════════════════════════════════════════════════════════
-- Siete tablas salen en el linter con RLS activo y CERO politicas. Eso YA es
-- "denegar todo", asi que hoy estan cerradas y el aviso es informativo.
--
-- Pero cuatro de ellas ademas CONCEDEN privilegios de tabla a anon/authenticated.
-- Mientras el RLS siga puesto no se lee nada; el dia que alguien lo desactive —en
-- una migracion, depurando, restaurando un respaldo— quedan abiertas de par en
-- par. El GRANT es la bomba; el RLS solo la tapa. Y una de las cuatro lleva PII
-- de verdad.
--
-- Comprobado antes de tocar: ninguna de las cuatro la usa `src/`. `translations`
-- solo la toca la Edge Function `translate` con la clave de servicio, que no pasa
-- por estos permisos.

-- Copia de seguridad de `venues` del 08/12/2026, con whatsapp, email, owner_id y
-- address dentro. Lo mas grave de las cuatro.
-- NO se borra la tabla: es un respaldo, y borrar datos no me toca decidirlo.
revoke all on table public.venues_backup_20261208 from anon, authenticated;

-- Codigos de verificacion. Si el RLS se cayera, cualquiera leeria los codigos sin
-- usar de cualquier cuenta: eso es tomar cuentas ajenas, no una fuga menor.
revoke all on table public.verification_codes from anon, authenticated;

-- Cache de traducciones: la escribe y lee `translate` con clave de servicio.
revoke all on table public.translations from anon, authenticated;

-- Registro interno de migraciones. Dice que hay dentro del sistema.
revoke all on table public._migrations from anon, authenticated;

-- Las otras tres (idempotency_keys, paypal_order_breakdown, rate_events) ya
-- estaban sin GRANT: su "RLS sin politicas" es deliberado y correcto.

-- ═════════════════════════════════════════════════════════════════════════════
-- 2. LOS DOS CRON QUE FALTABAN
-- ═════════════════════════════════════════════════════════════════════════════
-- Estaban anotados como pendientes en `match-puntos-y-pantalla.sql`.
--
-- Para no vender humo: el GASTO de puntos caducados YA estaba cerrado.
-- `asentar_puntos` caduca el regalo vencido al principio de cada operacion (y deja
-- su apunte con origen 'caducidad'), y `mis_puntos` no lo ensena aunque la
-- limpieza no haya pasado. Nadie podia gastar puntos caducados.
--
-- Lo que faltaba es el usuario QUE NO VUELVE: su fila se queda con saldo_regalo
-- > 0 para siempre y el libro mayor nunca registra la caducidad. `mis_puntos` lo
-- oculta, pero la contabilidad no cuadra con la tabla. Mismo motivo y mismo
-- origen que usa asentar_puntos, para que el libro quede homogeneo.
create or replace function public.caducar_puntos_regalo()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_filas integer;
begin
  with vencidos as (
    select user_id, saldo_regalo
      from public.match_puntos
     where saldo_regalo > 0
       and regalo_expira is not null
       and regalo_expira <= now()
       for update
  ), apuntes as (
    insert into public.match_puntos_mov (user_id, delta, motivo, origen)
    select user_id, -saldo_regalo,
           'Puntos de consumicion caducados al cerrar la noche', 'caducidad'
      from vencidos
    returning user_id
  )
  update public.match_puntos m
     set saldo_regalo = 0, regalo_expira = null, actualizado_at = now()
    from apuntes a
   where m.user_id = a.user_id;
  get diagnostics v_filas = row_count;
  return v_filas;
end $$;

-- Borrar un `recarga_qr` caducado NO abre la puerta a reusarlo: el canje se
-- decide con un UPDATE condicionado, y si la fila no existe el UPDATE afecta a 0
-- filas y se rechaza igual. Se deja una semana de margen por si hay disputa.
--
-- `vales_local` NO se toca: son vales en papel con caducidad larga y tocan
-- dinero; borrarlos es decision del negocio, no limpieza rutinaria.
create or replace function public.limpiar_match()
returns text
language plpgsql
security definer
set search_path to 'public'
as $$
declare v_qr integer; v_ev integer;
begin
  delete from public.recarga_qr where creado_at < now() - interval '7 days';
  get diagnostics v_qr = row_count;
  delete from public.match_eventos where expira_at < now() - interval '7 days';
  get diagnostics v_ev = row_count;
  return format('recarga_qr: %s borrados · match_eventos: %s borrados', v_qr, v_ev);
end $$;

-- La leccion de esta sesion: `from public, anon, authenticated`. Solo las llama
-- pg_cron, que corre como superusuario.
revoke all on function public.caducar_puntos_regalo() from public, anon, authenticated;
revoke all on function public.limpiar_match()        from public, anon, authenticated;

-- A las 06:20: el regalo caduca a las 06:00 (date_trunc('day') + 30h), asi que
-- antes no habria nada que caducar. No choca con bailanow-limpiar-checkins (05:23).
select cron.unschedule('bailanow-caducar-puntos')
 where exists (select 1 from cron.job where jobname = 'bailanow-caducar-puntos');
select cron.schedule('bailanow-caducar-puntos', '20 6 * * *',
                     'select public.caducar_puntos_regalo()');

select cron.unschedule('bailanow-limpiar-match')
 where exists (select 1 from cron.job where jobname = 'bailanow-limpiar-match');
select cron.schedule('bailanow-limpiar-match', '40 6 * * *',
                     'select public.limpiar_match()');

-- ═════════════════════════════════════════════════════════════════════════════
-- 3. UNA DIRECCION POSTAL PUBLICADA
-- ═════════════════════════════════════════════════════════════════════════════
-- Un perfil tenia su direccion completa (via, numero, barrio y codigo postal) en
-- `city` y en `location`, y esos dos campos se conceden a `anon`: estaba
-- publicada para cualquiera sin sesion. El valor no se escribe aqui a proposito
-- — este repositorio es PUBLICO.
--
-- No se borra el dato, se NORMALIZA a la ciudad: es lo que el campo pide, lo que
-- usan filtros y mapas, y asi el perfil sigue funcionando igual.
update public.profiles
   set city = 'Madrid', location = 'Madrid'
 where id = '0dcccd7a-4836-4bc7-9dd4-c74e26a8dcfe'
   and (city ~* 'dolorosa' or location ~* 'dolorosa');

-- Y que no vuelva a entrar. Un portal en un campo publico es el dato mas sensible
-- que puede guardar este sistema y hasta ahora nada lo impedia.
--
-- AVISO PARA QUIEN EDITE ESTO: la primera version de este patron usaba
-- cuantificadores perezosos (`[^,]{2,}?`) y NO CASABA NADA, ni siquiera la
-- direccion que lo motivo — el trigger estaba puesto y era decorativo. En las
-- expresiones regulares de Postgres (ARE) la preferencia de longitud de TODA la
-- expresion la fija el primer cuantificador, asi que mezclar `\s+` goloso con uno
-- perezoso no se comporta como en PCRE. Lo detecto una prueba, no leerlo.
-- Si se toca este patron, se vuelve a probar con casos.
--
-- Son dos condiciones simples e independientes:
--   a) nombra un tipo de via Y contiene algun digito -> es un portal
--   b) lleva un numero de 5 cifras aislado           -> es un codigo postal
-- Asi "Plaza Mayor" y "Paseo Maritimo" pasan (via sin numero: nombres de sitio) y
-- "Madrid 28041" se bloquea aunque no nombre via.
create or replace function public.profiles_sin_direccion_postal()
returns trigger
language plpgsql
set search_path to 'public'
as $$
declare
  v_via text := '(^|[^[:alpha:]])(calle|c/|avda|avenida|paseo|carrer|rua|plaza|plz|travesia|travesía|camino|ctra|carretera)([^[:alpha:]]|$)';
  v_cp  text := '\m[0-9]{5}\M';
begin
  if new.city is not null
     and ((new.city ~* v_via and new.city ~ '[0-9]') or new.city ~ v_cp) then
    raise exception 'En "ciudad" va solo la ciudad, no la direccion. Quita la calle, el numero y el codigo postal.'
      using errcode = 'check_violation';
  end if;
  if new.location is not null
     and ((new.location ~* v_via and new.location ~ '[0-9]') or new.location ~ v_cp) then
    raise exception 'En "ubicacion" va solo la ciudad, no la direccion. Quita la calle, el numero y el codigo postal.'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop trigger if exists trg_profiles_sin_direccion on public.profiles;
create trigger trg_profiles_sin_direccion
  before insert or update of city, location on public.profiles
  for each row execute function public.profiles_sin_direccion_postal();

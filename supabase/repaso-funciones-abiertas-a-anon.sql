-- BailaNow · Repaso de las funciones SECURITY DEFINER ejecutables por `anon`
-- Aplicado el 25/12/2026. Idempotente.
--
-- El linter avisa de 83 funciones `security definer` que `anon` puede ejecutar.
-- El numero asusta pero por si solo no dice nada: la mayoria DEBE ser ejecutable
-- (las llama el navegador) y muchas se defienden por dentro. Lo que importa es el
-- cruce: ESCRIBE **y** NO COMPRUEBA QUIEN LLAMA. Clasificadas asi salen:
--
--   escribe sin guardia ....... 11   <- las unicas que hay que mirar
--   escribe, con guardia ...... 24
--   solo lee, con guardia ..... 27
--   solo lee, sin guardia ..... 21
--
-- Y de las 11, OCHO son funciones de TRIGGER (devuelven `trigger`), que PostgREST
-- no deja llamar por /rest/v1/rpc/, asi que no son alcanzables:
--   handle_new_user, limpiar_al_bloquear, limpiar_seguimientos_al_bloquear,
--   recontar_comentarios, recontar_likes, sync_primary_role,
--   sync_primary_role_to_user_roles y verificar_por_entrada
-- — esta ultima era la que mas asustaba (verifica la presencia por el QR de
-- entrada, que es lo que da acceso al modulo social), y resulta ser un trigger.
--
-- Quedan tres alcanzables de verdad.

-- ═════════════════════════════════════════════════════════════════════════════
-- 1 y 2. MANTENIMIENTO: cerradas
-- ═════════════════════════════════════════════════════════════════════════════
-- Las llama pg_cron. Nadie las llama desde `src/` ni desde las Edge Functions.
--
-- Sobre el alcance, sin inflarlo: `cleanup_rate_events` solo borra eventos de MAS
-- DE 7 DIAS y el limitador mira ventanas mucho mas cortas, asi que tenerla
-- abierta NO desarmaba el limitador, que es lo primero que uno teme al verla.
-- `limpiar_checkins` solo borra presencias ya caducadas. Ninguna de las dos era
-- un agujero: se cierran porque no tienen por que estar abiertas, no porque
-- hubiera un daño que reparar.
revoke all on function public.cleanup_rate_events() from public, anon, authenticated;
revoke all on function public.limpiar_checkins()    from public, anon, authenticated;

-- ═════════════════════════════════════════════════════════════════════════════
-- 3. track_video_ad: SE QUEDA ABIERTA A PROPOSITO, pero acotada
-- ═════════════════════════════════════════════════════════════════════════════
-- La llama el navegador (src/components/VastAdPlayer.tsx y VideoAdOverlay.tsx) y
-- los anuncios se sirven tambien a visitantes SIN SESION, asi que cerrarla
-- romperia el conteo entero.
--
-- Lo que hacia era un `update video_ads set impressions = impressions + 1` a
-- pelo: sin validar el evento y sin mirar si el anuncio existe o esta activo.
--
-- ALCANCE REAL, y conviene no exagerarlo porque yo mismo lo sospeche peor: el
-- REPARTO A CREADORES NO SALE DE AQUI. Lo calcula `calcular_reparto_tv` desde
-- `tv_ad_impressions`, que alimenta `record_tv_ad_impression`, y esa SI comprueba
-- al llamante (comprobado: la primera no referencia `video_ads` en absoluto). Lo
-- que se puede inflar son los contadores de `video_ads`, es decir LAS CIFRAS QUE
-- VERIA O SE LE FACTURARIAN A UN ANUNCIANTE. No es robo de pagos: es un numero en
-- el que no se puede confiar. Hoy sin efecto practico: 1 anuncio, 0 activos,
-- 0 impresiones.
--
-- LO QUE ESTO **NO** ARREGLA, dicho claro: contar impresiones desde el cliente es
-- falsificable POR DISEÑO. Quien tiene la clave anon —que va en el paquete del
-- navegador— puede llamar en bucle. La solucion de verdad (impresiones firmadas
-- por el servidor, o verificacion contra el reproductor) es una decision de
-- producto, y hay que tomarla ANTES de vender la primera campaña, no despues.
create or replace function public.track_video_ad(p_id uuid, p_event text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- Un evento que no es ninguno de los cuatro no suma nada en ningun sitio: antes
  -- se aceptaba cualquier cadena y se gastaba un UPDATE para no hacer nada.
  if p_event is null or p_event not in ('impression', 'complete', 'click', 'skip') then
    return;
  end if;

  update public.video_ads set
    impressions = impressions + (case when p_event = 'impression' then 1 else 0 end),
    completions = completions + (case when p_event = 'complete'   then 1 else 0 end),
    clicks      = clicks      + (case when p_event = 'click'      then 1 else 0 end),
    skips       = skips       + (case when p_event = 'skip'       then 1 else 0 end)
  where id = p_id
    -- Solo anuncios vivos: uno pausado o retirado no deberia seguir acumulando
    -- impresiones porque a alguien le quedase la pestaña abierta.
    and coalesce(active, true);
end $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- REVISADA Y CORRECTA: validate_admin_invitation
-- ═════════════════════════════════════════════════════════════════════════════
-- Sale en el grupo "solo lee, sin guardia" y la combinacion (invitacion de ADMIN
-- + sin guardia + abierta a anon) merecia una mirada. Esta bien:
--   · exige el token, que es un uuid — sin el devuelve 'invalid', y adivinarlo no
--     es viable;
--   · tiene que ser abierta, porque la pagina de invitacion la visita alguien que
--     todavia NO tiene sesion;
--   · quien tiene el token ES el invitado, asi que ensenarle su propio correo y
--     rol no revela nada que no sea suyo.
-- No se toca.

-- ═════════════════════════════════════════════════════════════════════════════
-- COMPROBADO (bloque do $$ con rollback, 7 casos)
-- ═════════════════════════════════════════════════════════════════════════════
--   1 cleanup_rate_events / anon ..... f (cerrada)
--   2 limpiar_checkins / anon ........ f (cerrada)
--   3 track_video_ad / anon .......... t (abierta, la usa el reproductor)
--   4 evento inventado ............... 0 -> 0 (no suma)
--   5 anuncio inactivo ............... 0 -> 0 (no suma)
--   6 activo + impresion valida ...... 0 -> 1 (suma)
--   7 limpiar_checkins desde pg_cron . EJECUTA (no se rompe el cron)

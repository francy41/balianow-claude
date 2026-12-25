-- BailaNow · Cobro de mensajes extra en el chat
-- Aplicado el 25/12/2026. Idempotente.
--
-- `tarifa_puntos` tenia la fila `mensajes_extra` ("Un punto por cada 10 mensajes
-- a partir del 30 en una conversacion") desde que se monto la economia de puntos,
-- y NADA la cobraba. Funcionalidad a medias: la tarifa prometia una cosa y el
-- sistema hacia otra. Esto la conecta.
--
-- ═════════════════════════════════════════════════════════════════════════════
-- DECISIONES QUE NO SE DEDUCEN DEL CODIGO
-- ═════════════════════════════════════════════════════════════════════════════
--
-- · SE CUENTAN LOS MENSAJES PROPIOS, no los de la conversacion entera. Cada cual
--   paga por lo que escribe. Contar los dos lados dejaria que el flujo del otro te
--   vaciase los puntos, y eso se puede USAR COMO ARMA: basta inundar a alguien
--   para que se quede sin poder contestar.
--
-- · NADIE PAGA POR RECIBIR. Se deriva de lo anterior, pero conviene decirlo: el
--   cobro va siempre contra `new.sender_id`.
--
-- · LA CONVERSACION ES EL PAR DE PERSONAS, no `conversation_id`. DirectThread
--   inserta sender_id/receiver_id/content/is_read y NO rellena conversation_id,
--   asi que esa columna viene NULA en todas las filas: agrupar por ella meteria
--   todo el chat del usuario en un mismo saco y cobraria de mas.
--
-- · LOS UMBRALES VAN EN site_config. La tarifa guarda "1 punto" en la tabla, pero
--   el 30 y el 10 vivian solo dentro de un texto de descripcion, donde no los lee
--   nadie. Ahora son `mensajes_gratis` y `mensajes_por_punto`.
--
-- · SE COBRA EN EL PRIMERO DE CADA TRAMO, no en cada mensaje. Con 30 gratis y
--   tramos de 10: cobra en el 31, el 41, el 51. Los nueve siguientes de cada tramo
--   ya estan pagados.
--
-- · `origen` ES 'gasto', NO 'mensajes'. El CHECK de match_puntos_mov.origen admite
--   consumicion | recarga | regalo | gasto | caducidad | reembolso | ajuste, y la
--   primera version uso 'mensajes': el trigger reventaba con un 23514 justo al
--   enviar el mensaje 31. Lo descubrio la PRUEBA, no leerlo — en produccion se lo
--   habria comido el primero en llegar a 31, con un error incomprensible. No se
--   ensancha el CHECK: 'gasto' es la categoria generica de consumo y el campo
--   `motivo` ya dice de que fue. Una categoria nueva por cada cosa que se cobre
--   acaba con un enum que no agrupa nada.
--
-- · SI NO HAY PUNTOS, EL MENSAJE NO SALE. `asentar_puntos` lanza 'Te faltan
--   puntos' (53400) y eso deshace el insert. Es lo que pedia el negocio ("para
--   seguir la conversacion, que no se la acabe"), pero obliga al front a
--   DISTINGUIR ese error del de la politica de `messages`. Si no, quien se queda
--   sin puntos lee "puede que ya no tengais match" y cree que la otra persona le
--   ha quitado el like. Arreglado en `src/components/DirectThread.tsx`.

insert into public.site_config (key, value)
values ('mensajes_gratis', '30'::jsonb), ('mensajes_por_punto', '10'::jsonb)
on conflict (key) do nothing;

create or replace function public.cobrar_mensajes_extra()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_enviados integer;
  v_gratis   integer := public.config_num('mensajes_gratis', 30)::integer;
  v_cada     integer := greatest(public.config_num('mensajes_por_punto', 10)::integer, 1);
  v_coste    integer;
begin
  -- Mensajes que ESTA persona ya ha mandado a ESTA otra, mas el que entra.
  select count(*) + 1 into v_enviados
    from public.messages
   where sender_id = new.sender_id
     and receiver_id = new.receiver_id;

  if v_enviados <= v_gratis then
    return new;
  end if;

  if (v_enviados - v_gratis - 1) % v_cada <> 0 then
    return new;
  end if;

  select puntos into v_coste from public.tarifa_puntos
   where accion = 'mensajes_extra' and activo;

  if v_coste is null or v_coste <= 0 then
    return new;
  end if;

  -- Si faltan puntos, asentar_puntos lanza 53400 y el mensaje no se inserta.
  perform public.asentar_puntos(
    new.sender_id, -v_coste,
    format('Mensajes %s-%s de la conversacion', v_enviados, v_enviados + v_cada - 1),
    'gasto', null, new.receiver_id::text, false);

  return new;
end $$;

revoke all on function public.cobrar_mensajes_extra() from public, anon, authenticated;

drop trigger if exists trg_cobrar_mensajes_extra on public.messages;
create trigger trg_cobrar_mensajes_extra
  before insert on public.messages
  for each row execute function public.cobrar_mensajes_extra();

-- Para que el chat pueda AVISAR antes de quedarse sin puntos en vez de fallar al
-- enviar. Devuelve cuantos lleva enviados, cuantos van gratis, en que numero cae
-- el proximo cobro y lo que cuesta.
create or replace function public.estado_mensajes(p_otro uuid)
returns table(enviados integer, gratis integer, siguiente_cobro integer, coste integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select c.enviados,
         g.gratis,
         case when c.enviados < g.gratis then g.gratis + 1
              else g.gratis + 1 + (((c.enviados - g.gratis) + t.cada - 1) / t.cada) * t.cada
         end as siguiente_cobro,
         t.coste
    from (select count(*)::integer as enviados from public.messages
           where sender_id = auth.uid() and receiver_id = p_otro) c,
         (select public.config_num('mensajes_gratis', 30)::integer as gratis) g,
         (select greatest(public.config_num('mensajes_por_punto', 10)::integer, 1) as cada,
                 coalesce((select puntos from public.tarifa_puntos
                            where accion = 'mensajes_extra' and activo), 0)::integer as coste) t;
$$;

revoke all on function public.estado_mensajes(uuid) from public, anon;
grant execute on function public.estado_mensajes(uuid) to authenticated;

-- ═════════════════════════════════════════════════════════════════════════════
-- COMPROBADO (bloque do $$ con rollback, 9 casos, todos correctos)
-- ═════════════════════════════════════════════════════════════════════════════
--   1 tras 30 mensajes ............ saldo 500  (los 30 son gratis)
--   2 mensaje 31 .................. saldo 499  (cobra 1)
--   3 mensajes 32 a 40 ............ saldo 499  (tramo ya pagado)
--   4 mensaje 41 .................. saldo 498  (tramo nuevo)
--   5 apuntes en el libro mayor .... 2
--   6 saldo de quien recibe ........ sin cargo
--   7 mensaje 51 sin saldo ......... BLOQUEADO "Te faltan puntos"
--   8 mensajes guardados ........... 50 (el 51 no entro)
--   9 estado_mensajes .............. proximo cobro en el 51

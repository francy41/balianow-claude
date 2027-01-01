-- ════════════════════════════════════════════════════════════════════════
--  AFILIADOS, RRPP / PROMOTORES Y JERARQUIA PAIS -> CIUDAD
--  1/1/2027
-- ════════════════════════════════════════════════════════════════════════
--
-- LA DECISION QUE MANDA: NO TODAS LAS COMISIONES SALEN DEL MISMO BOLSILLO.
-- Son dos economias distintas y mezclarlas hace perder dinero en silencio.
--
--  A) VENTA DE UN SERVICIO (marketplace, entradas, fechas de artista).
--     BailaNow cobra su comision PRIMERO (DEFAULT_COMMISSIONS: 15% general,
--     20% cursos, 10% propinas). Lo que queda es del vendedor. El 30-50% del
--     RRPP o del promotor sale de ESE resto, nunca de la parte de BailaNow.
--     Si saliera de la parte de BailaNow, cada venta con promotor costaria
--     dinero que nadie acordo, y el margen se lo fijaria un tercero.
--
--  B) VENTA DE LA APLICACION (un afiliado engancha un local a un plan de
--     100/200/400 EUR, o a un plan de usuario). Aqui lo que se vende es
--     BailaNow, asi que la comision SI sale de los ingresos de BailaNow.
--
--  C) PARTNER DE CIUDAD y PARTNER DE PAIS. Tambien salen de la parte de
--     BailaNow. El de pais cobra sobre lo que generan SUS ciudades, no sobre
--     la venta suelta: es quien forma y controla a los de ciudad.
--
-- EL PORCENTAJE NUNCA VIAJA DEL CLIENTE, igual que el precio. Vive en estas
-- tablas y lo lee el servidor con la clave de servicio. Un porcentaje que
-- elige el navegador es un porcentaje que elige el atacante.
--
-- EL LIBRO DE COMISIONES SOLO SE AÑADE y es idempotente por
-- (transaction_id, beneficiario, origen): un reenvio del webhook de Stripe
-- choca con un 23505 detectable en vez de pagar dos veces. Es la leccion de
-- `transactions`, donde los insert fallaban y el monedero se acreditaba igual.

begin;

-- ── 1. PARTNER DE PAIS ───────────────────────────────────────────────────
-- Por encima del partner de ciudad. Uno por pais: `country` es unico.
-- El codigo de pais se normaliza con `normalizar_pais()`, que ya existe por
-- la facturacion — `profiles.country` es texto libre y un "España" escrito
-- con letras no casa con 'ES'.
create table if not exists public.partner_paises (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  country            text not null,
  display_name       text not null,
  -- Lo que se queda de lo que generan SUS ciudades, sobre la parte de BailaNow.
  commission_percent numeric(5,2) not null default 10 check (commission_percent >= 0 and commission_percent <= 100),
  status             text not null default 'pendiente' check (status in ('pendiente','activo','suspendido')),
  bio                text,
  phone              text,
  created_at         timestamptz not null default now(),
  constraint partner_paises_country_unico unique (country)
);
comment on table public.partner_paises is
  'Partner principal de un pais. Gestiona a los partners de ciudad de su pais y cobra sobre lo que estos generan.';

-- El partner de ciudad cuelga del de pais. Nulo = todavia sin asignar, que es
-- el estado de los que ya existen.
alter table public.partners
  add column if not exists country_partner_id uuid references public.partner_paises(user_id) on delete set null;

create index if not exists partners_country_partner_idx on public.partners(country_partner_id);

-- ── 2. AFILIADOS DE LA APLICACION ────────────────────────────────────────
-- Cualquier usuario puede serlo. No hace falta ser partner ni artista: es
-- justo el caso de quien quiere vender BailaNow a locales.
create table if not exists public.afiliados (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  -- Lo que va en el enlace: bailanow.com/?ref=<codigo>
  codigo             text not null,
  -- Sale de los ingresos de BailaNow (caso B de arriba).
  commission_percent numeric(5,2) not null default 25 check (commission_percent >= 0 and commission_percent <= 100),
  status             text not null default 'pendiente' check (status in ('pendiente','activo','suspendido')),
  created_at         timestamptz not null default now(),
  -- En minusculas y sin espacios, para que el enlace sea insensible a como se
  -- teclee. El indice unico va sobre la forma normalizada, no sobre el texto.
  constraint afiliados_codigo_forma check (codigo ~ '^[a-z0-9][a-z0-9_-]{2,31}$')
);
create unique index if not exists afiliados_codigo_unico on public.afiliados (lower(codigo));
comment on table public.afiliados is
  'Programa de afiliados: cualquier usuario puede promocionar BailaNow con su codigo y cobrar sobre los ingresos que traiga.';

-- Atribucion. UNA fila por persona referida: el primer afiliado que la trae
-- se la queda. Sin esta regla, el ultimo enlace pisaria al primero y dos
-- afiliados se pelearian por la misma alta.
create table if not exists public.afiliado_referidos (
  referido_user_id  uuid primary key references auth.users(id) on delete cascade,
  afiliado_user_id  uuid not null references public.afiliados(user_id) on delete cascade,
  codigo            text not null,
  created_at        timestamptz not null default now(),
  -- Nadie se refiere a si mismo.
  constraint afiliado_no_es_el_referido check (referido_user_id <> afiliado_user_id)
);
create index if not exists afiliado_referidos_afiliado_idx on public.afiliado_referidos(afiliado_user_id);

-- ── 3. VENDEDORES: RRPP Y PROMOTORES ─────────────────────────────────────
-- El RRPP vende para un local; el promotor, para un artista o bailarin. Es la
-- misma figura con otro nombre segun el titular, asi que es UNA tabla con un
-- `tipo`: dos tablas gemelas se separan en la primera edicion.
--
-- `porcentaje` es lo que se lleva el vendedor DE LA PARTE DEL TITULAR, no del
-- total. Lo acuerdan los dos: el titular propone y el vendedor acepta, o al
-- reves, y hasta que `status` no es 'activo' no se cobra nada.
create table if not exists public.vendedores (
  id                uuid primary key default gen_random_uuid(),
  tipo              text not null check (tipo in ('rrpp','promotor','comercial_ciudad')),
  vendedor_user_id  uuid not null references auth.users(id) on delete cascade,
  titular_tipo      text not null check (titular_tipo in ('venue','artist','partner','partner_pais')),
  titular_id        uuid not null,
  porcentaje        numeric(5,2) not null check (porcentaje > 0 and porcentaje <= 100),
  -- 'propuesto' = falta que la otra parte acepte. Sin aceptacion no hay trato.
  status            text not null default 'propuesto' check (status in ('propuesto','activo','rechazado','terminado')),
  propuesto_por     uuid references auth.users(id) on delete set null,
  aceptado_en       timestamptz,
  created_at        timestamptz not null default now(),
  -- Un vendedor no puede tener dos acuerdos vivos con el mismo titular.
  constraint vendedores_unico unique (vendedor_user_id, titular_tipo, titular_id)
);
create index if not exists vendedores_titular_idx on public.vendedores(titular_tipo, titular_id) where status = 'activo';
create index if not exists vendedores_vendedor_idx on public.vendedores(vendedor_user_id);
comment on table public.vendedores is
  'RRPP (locales) y promotores (artistas): venden por cuenta de un titular y cobran un porcentaje DE LA PARTE DEL TITULAR, acordado entre ambos.';

-- ── 4. EL LIBRO DE COMISIONES ────────────────────────────────────────────
-- Solo se añade. Es la contabilidad de quien cobra que, y es lo que se mira
-- el dia que alguien reclama.
create table if not exists public.comisiones (
  id                   uuid primary key default gen_random_uuid(),
  transaction_id       uuid references public.transactions(id) on delete set null,
  beneficiario_user_id uuid not null references auth.users(id) on delete cascade,
  origen               text not null check (origen in ('afiliado','rrpp','promotor','partner_ciudad','partner_pais')),
  -- Sobre que se calculo, para poder rehacer la cuenta dentro de dos años.
  base_amount          numeric(12,2) not null check (base_amount >= 0),
  percent              numeric(5,2)  not null check (percent >= 0 and percent <= 100),
  amount               numeric(12,2) not null check (amount >= 0),
  currency             text not null default 'eur',
  -- 'pendiente' recien creada; 'disponible' pasado el plazo de reembolso;
  -- 'pagada' ya retirada; 'anulada' si la venta se reembolso o se disputo.
  status               text not null default 'pendiente' check (status in ('pendiente','disponible','pagada','anulada')),
  nota                 text,
  created_at           timestamptz not null default now(),
  -- Un reenvio del webhook choca aqui en vez de pagar dos veces.
  constraint comisiones_no_repite unique (transaction_id, beneficiario_user_id, origen)
);
create index if not exists comisiones_beneficiario_idx on public.comisiones(beneficiario_user_id, status);
create index if not exists comisiones_creada_idx on public.comisiones(created_at desc);
comment on table public.comisiones is
  'Libro de comisiones. Solo se añade; idempotente por (transaccion, beneficiario, origen) para que un reenvio del webhook no pague dos veces.';

-- Inmutable salvo el estado. Una comision no se reescribe: se anula y se crea
-- otra. Trigger y no solo permisos, porque la clave de servicio salta el RLS
-- — es la leccion de `audit_logs` y de `invoices`.
create or replace function public.comisiones_solo_estado()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.transaction_id, new.beneficiario_user_id, new.origen, new.base_amount,
      new.percent, new.amount, new.currency, new.created_at)
     is distinct from
     (old.transaction_id, old.beneficiario_user_id, old.origen, old.base_amount,
      old.percent, old.amount, old.currency, old.created_at) then
    raise exception 'Una comision no se reescribe: solo puede cambiar su estado o su nota.'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_comisiones_solo_estado on public.comisiones;
create trigger trg_comisiones_solo_estado
  before update on public.comisiones
  for each row execute function public.comisiones_solo_estado();

commit;

-- ════════════════════════════════════════════════════════════════════════
--  APLICADO EN PRODUCCION EL 1/1/2027 EN TRES MIGRACIONES:
--    afiliados_jerarquia_partners_tablas
--    afiliados_rls_y_grants
--    afiliados_motor_de_reparto
--  El contenido de las dos ultimas esta abajo. El bloque `begin/commit` de
--  arriba es la primera.
-- ════════════════════════════════════════════════════════════════════════
--
-- RLS Y GRANTS — lo importante es el orden: primero se REVOCA a anon y
-- authenticated y luego se concede lo justo. El GRANT es la bomba y el RLS
-- solo la tapa; es la leccion de `venues_backup_20261208`.
--
--   revoke all on ... from anon, authenticated;
--   partner_paises  : lee el propio, sus ciudades y admin. Alta solo admin.
--   afiliados       : alta libre PERO nace 'pendiente' y al 25% fijo — el
--                     porcentaje no lo elige quien se da de alta.
--   afiliado_referidos: NADIE escribe desde el cliente. La atribucion la hace
--                     el servidor; si no, cualquiera se atribuiria altas ajenas.
--   vendedores      : alta por cualquiera de las dos partes, siempre
--                     'propuesto'. Nadie activa su propio acuerdo.
--   comisiones      : cada cual lee las suyas. Escribir, solo clave de servicio.
--
-- PROBADO con `set local role`, no solo simulando el JWT (con el rol de la
-- consola el RLS no se aplica y la prueba sale falsamente en verde):
--   anon lee comisiones -> DENEGADO (ni llega al RLS)
--   anon lee afiliados  -> DENEGADO
--   otro usuario ve comisiones ajenas -> 0 filas
--   alta de afiliado con 100% -> BLOQUEADA
--   acuerdo creado ya 'activo' -> BLOQUEADO
--   comision escrita a si mismo -> BLOQUEADA
--
-- ── EL MOTOR: repartir_comisiones(transaction_id) ───────────────────────
-- Se llama UNA vez por transaccion confirmada, desde el webhook de Stripe y
-- desde la captura de PayPal. Idempotente: el indice unico de `comisiones`
-- absorbe un reenvio.
--
-- Distingue las dos economias por si `seller_breakdown` TIENE ELEMENTOS, no
-- por si existe: esa columna lleva `DEFAULT '[]'`, asi que un `is not null`
-- daria TODAS las transacciones por marketplace. Es el fallo exacto que dejo
-- la facturacion sin emitir ni una factura.
--
-- Hizo falta ademas `transactions.vendedor_user_id`: en una venta con
-- promotor hay que saber QUIEN la vendio, y eso no se puede deducir despues.
-- Lo rellena el servidor al cobrar.
--
-- PROBADO de extremo a extremo (bloque que se deshace solo):
--   Suscripcion de 100 EUR con afiliado al 25%  -> afiliado 25,00 EUR
--   Reenvio del webhook                          -> 1 comision, no dos
--   Venta de 200 EUR (BailaNow 30, titular 170)
--     con promotor al 40%                        -> promotor 68,00 EUR
--     (40% de los 170 del TITULAR, no de los 30 de BailaNow)
--   has_function_privilege('anon', ..., 'execute') -> false
--
-- ── LO QUE FALTA PARA QUE ESTE VIVO ─────────────────────────────────────
-- 1. Llamar a `repartir_comisiones()` desde `stripe-webhook` y desde
--    `capture-paypal-order`, justo despues de marcar la transaccion como
--    'completed'. Mientras no se llame, las comisiones no se generan solas.
-- 2. Guardar `vendedor_user_id` al crear el checkout de una venta con
--    promotor (metadata -> transaccion).
-- 3. Atribucion del `?ref=`: guardar el codigo al aterrizar y escribir
--    `afiliado_referidos` en el alta, desde el servidor.
-- 4. Pasar las comisiones de 'pendiente' a 'disponible' cuando venza el plazo
--    de reembolso, y anularlas en `charge.refunded`.
-- 5. Los paneles: afiliado, RRPP/promotor, partner de ciudad y de pais.

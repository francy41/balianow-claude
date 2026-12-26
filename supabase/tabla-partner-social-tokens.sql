-- partner_social_tokens — 26/12/2026
--
-- `ghl-send` lee el token de GoHighLevel de cada partner en esta tabla, y la
-- tabla NO EXISTIA. No es un renombrado: `partner_social_connections` guarda
-- qué redes conectó el partner (partner_id, provider, handle, connected) y no
-- tiene ningún token.
--
-- Mismo criterio que con `transactions`: el nombre que usaba la función era el
-- razonable, lo que faltaba era la tabla. Sin ella el `select` fallaba y, como
-- el error no se comprobaba, la función respondía "no hay token configurado
-- para este partner" — un mensaje que parece normal y ocultaba la causa real.
--
-- Guarda CREDENCIALES: nace sin privilegios para nadie. Solo la clave de
-- servicio, que salta el RLS. Un GRANT aquí expondría los tokens de GHL de
-- todos los partners el día que alguien desactive el RLS migrando o depurando
-- — la lección de `venues_backup_20261208`.

create table if not exists public.partner_social_tokens (
  id            uuid primary key default gen_random_uuid(),
  partner_id    uuid not null references auth.users(id) on delete cascade,
  provider      text not null,
  access_token  text not null,
  refresh_token text,
  expires_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (partner_id, provider)
);

alter table public.partner_social_tokens enable row level security;
revoke all on public.partner_social_tokens from public, anon, authenticated;

comment on table public.partner_social_tokens is
  'Tokens de APIs externas por partner (provider=ghl para GoHighLevel). Solo clave de servicio: nunca conceder a anon ni authenticated.';

-- Comprobación (debe dar false, false):
--   select has_table_privilege('anon','partner_social_tokens','select'),
--          has_table_privilege('authenticated','partner_social_tokens','select');

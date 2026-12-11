-- Prevent a valid Telegram initData payload from minting multiple sessions.
-- The Edge Function claims a SHA-256 digest after signature and freshness validation.
create table if not exists public.telegram_auth_replays (
  init_data_hash text primary key
    check (length(init_data_hash) = 64 and init_data_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists telegram_auth_replays_expires_at_idx
  on public.telegram_auth_replays (expires_at);

alter table public.telegram_auth_replays enable row level security;

revoke all on table public.telegram_auth_replays from public, anon, authenticated;
grant select, insert, delete on table public.telegram_auth_replays to service_role;

comment on table public.telegram_auth_replays is
  'Short-lived SHA-256 claims preventing replay of Telegram WebApp initData; service-role Edge Function only.';

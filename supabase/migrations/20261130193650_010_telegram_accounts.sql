create table if not exists public.telegram_accounts (
  telegram_id text primary key check (telegram_id ~ '^[0-9]{1,20}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.telegram_accounts enable row level security;
revoke all on public.telegram_accounts from anon, authenticated;
grant all on public.telegram_accounts to service_role;

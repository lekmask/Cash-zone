-- Link a verified Telegram identity to the existing OWNER auth user.
-- No account, wallet, transaction, or profile rows are merged or moved.
create table if not exists public.owner_telegram_links (
  telegram_id text primary key check (telegram_id ~ '^[0-9]{1,24}$'),
  owner_user_id uuid not null unique references auth.users(id) on delete cascade,
  linked_by uuid not null references auth.users(id),
  linked_at timestamptz not null default now()
);
alter table public.owner_telegram_links enable row level security;
revoke all on table public.owner_telegram_links from anon, authenticated;
grant all on table public.owner_telegram_links to service_role;
comment on table public.owner_telegram_links is
  'Server-only mapping from a Telegram identity to the pre-existing verified CASH ZONE OWNER auth user.';

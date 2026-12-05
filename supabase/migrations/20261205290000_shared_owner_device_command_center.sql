-- Shared OWNER device command center.
-- Additive only: creates a separate command/audit ledger and leaves all existing
-- wallet, profile, task, message and financial rows untouched.
begin;

create table if not exists public.owner_device_commands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  device_id uuid not null,
  device_label text not null check (device_label in ('iPhone SE', 'iPhone 13')),
  request_id uuid not null,
  command_text text not null check (length(btrim(command_text)) between 5 and 5000),
  status text not null default 'RECEIVED'
    check (status in ('RECEIVED','QUEUED','PROCESSING','COMPLETED','FAILED','CANCELLED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  result text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint owner_device_commands_request_unique unique (owner_id, request_id)
);

create index if not exists owner_device_commands_owner_created_idx
  on public.owner_device_commands(owner_id, created_at desc);
create index if not exists owner_device_commands_device_created_idx
  on public.owner_device_commands(owner_id, device_id, created_at desc);
create index if not exists owner_device_commands_status_idx
  on public.owner_device_commands(owner_id, status, created_at asc);

alter table public.owner_device_commands enable row level security;
alter table public.owner_device_commands force row level security;
revoke all on table public.owner_device_commands from public, anon, authenticated;
grant all on table public.owner_device_commands to service_role;

comment on table public.owner_device_commands is
  'Private server-only audit ledger for authenticated OWNER commands from the paired iPhone SE and iPhone 13. Mobile clients must use owner-device-command Edge Function; no direct Data API access.';

commit;

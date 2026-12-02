-- CASH ZONE secure integration administration.
-- Recovered source for the already-recorded remote migration version 20261202073354.
-- Original branch filename used timestamp 20261202060000; this filename matches
-- the version recorded by Supabase. Do not reapply manually.
-- Secret VALUES are never stored in these tables.

create table if not exists public.integration_admin_operations (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null,
  integration text not null,
  secret_name text not null,
  action text not null check (action in ('set', 'delete')),
  environment text not null check (environment in ('production')),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'succeeded', 'failed', 'unknown', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  approved_at timestamptz,
  executed_at timestamptz,
  result_code text,
  constraint integration_admin_operation_expiry check (expires_at > created_at)
);

create index if not exists integration_admin_operations_owner_created_idx
  on public.integration_admin_operations (owner_user_id, created_at desc);
create index if not exists integration_admin_operations_pending_expiry_idx
  on public.integration_admin_operations (expires_at)
  where status = 'pending';

create table if not exists public.integration_admin_audit (
  id bigint generated always as identity primary key,
  operation_id uuid,
  actor_user_id uuid not null,
  event_type text not null check (event_type in (
    'proposed', 'approved', 'succeeded', 'failed', 'unknown', 'expired', 'status_checked'
  )),
  integration text not null,
  secret_name text not null,
  environment text not null,
  outcome_code text,
  occurred_at timestamptz not null default now()
);

create index if not exists integration_admin_audit_occurred_idx
  on public.integration_admin_audit (occurred_at desc);
create index if not exists integration_admin_audit_operation_idx
  on public.integration_admin_audit (operation_id);

alter table public.integration_admin_operations enable row level security;
alter table public.integration_admin_audit enable row level security;

-- No client-side policies. Only the server-side service role may access these records.
revoke all on public.integration_admin_operations from public, anon, authenticated;
revoke all on public.integration_admin_audit from public, anon, authenticated;
grant select, insert, update on public.integration_admin_operations to service_role;
grant select, insert on public.integration_admin_audit to service_role;
grant usage, select on sequence public.integration_admin_audit_id_seq to service_role;

-- Prevent audit history alteration, including by the application service role.
create or replace function public.prevent_integration_admin_audit_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'integration admin audit is append-only';
end;
$$;

revoke all on function public.prevent_integration_admin_audit_mutation() from public, anon, authenticated;
drop trigger if exists integration_admin_audit_no_update_delete on public.integration_admin_audit;

create trigger integration_admin_audit_no_update_delete
before update or delete on public.integration_admin_audit
for each row execute function public.prevent_integration_admin_audit_mutation();

-- Explicit, expiring OWNER consent for consultative scheduled processing.
create table if not exists public.owner_agent_scheduler_mandates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'ACTIVE' check (status in ('ACTIVE','REVOKED','EXPIRED')),
  scopes text[] not null default array['automation.workflow.run']::text[],
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid not null references auth.users(id),
  aal_level text not null check (aal_level = 'aal2'),
  policy_version text not null default 'owner-scheduler-mandate-v1',
  idempotency_key uuid not null,
  constraint owner_scheduler_mandate_expiry check (expires_at > created_at and expires_at <= created_at + interval '30 days'),
  constraint owner_scheduler_mandate_revoke check ((status = 'REVOKED') = (revoked_at is not null)),
  constraint owner_scheduler_mandate_scopes check (scopes <@ array['automation.workflow.run']::text[]),
  unique(owner_id, idempotency_key)
);
create index if not exists owner_scheduler_mandate_active_idx
  on public.owner_agent_scheduler_mandates(owner_id, expires_at desc)
  where status = 'ACTIVE';
alter table public.owner_agent_scheduler_mandates enable row level security;
revoke all on public.owner_agent_scheduler_mandates from anon, authenticated;
grant select, insert, update, delete on public.owner_agent_scheduler_mandates to service_role;
comment on table public.owner_agent_scheduler_mandates is
  'Server-only, expiring explicit OWNER consent for consultative scheduled tasks. HMAC authenticates machine calls but never substitutes for this mandate.';

create table if not exists public.owner_agent_scheduler_mandate_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id),
  mandate_id uuid references public.owner_agent_scheduler_mandates(id) on delete set null,
  event text not null check (event in ('CREATED','REVOKED')),
  aal_level text not null check (aal_level = 'aal2'),
  occurred_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb
);
create index if not exists owner_scheduler_mandate_audit_owner_time_idx
  on public.owner_agent_scheduler_mandate_audit(owner_id, occurred_at desc);
alter table public.owner_agent_scheduler_mandate_audit enable row level security;
revoke all on public.owner_agent_scheduler_mandate_audit from anon, authenticated;
grant select, insert on public.owner_agent_scheduler_mandate_audit to service_role;
comment on table public.owner_agent_scheduler_mandate_audit is
  'Non-secret audit trail for explicit OWNER scheduler mandate creation and revocation.';

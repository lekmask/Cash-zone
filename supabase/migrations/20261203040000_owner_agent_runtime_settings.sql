-- CASH ZONE OWNER AI runtime controls.
-- Additive, OWNER-scoped settings only. No existing task, wallet, balance or transaction rows are changed.

create table if not exists public.owner_agent_runtime_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  max_model_concurrency smallint not null default 3
    check (max_model_concurrency between 1 and 3),
  updated_at timestamptz not null default now()
);

alter table public.owner_agent_runtime_settings enable row level security;

revoke all on table public.owner_agent_runtime_settings from public, anon, authenticated;
grant select, insert, update on table public.owner_agent_runtime_settings to authenticated;

drop policy if exists owner_agent_runtime_settings_owner_read
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_read
  on public.owner_agent_runtime_settings
  for select to authenticated
  using (
    (select auth.uid()) = owner_id
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'OWNER'
    )
  );

drop policy if exists owner_agent_runtime_settings_owner_insert
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_insert
  on public.owner_agent_runtime_settings
  for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'OWNER'
    )
  );

drop policy if exists owner_agent_runtime_settings_owner_update
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_update
  on public.owner_agent_runtime_settings
  for update to authenticated
  using (
    (select auth.uid()) = owner_id
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'OWNER'
    )
  )
  with check (
    (select auth.uid()) = owner_id
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'OWNER'
    )
  );

comment on table public.owner_agent_runtime_settings is
  'OWNER-scoped runtime limits for the read-only AI orchestration service; never contains provider credentials.';

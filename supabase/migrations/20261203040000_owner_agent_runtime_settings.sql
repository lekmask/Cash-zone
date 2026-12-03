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
grant select on table public.owner_agent_runtime_settings to authenticated;

drop policy if exists owner_agent_runtime_settings_owner_read
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_read
  on public.owner_agent_runtime_settings
  for select to authenticated
  using (
    auth.uid() = owner_id
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'OWNER'
    )
  );

create or replace function public.owner_agent_set_model_concurrency(p_max_concurrency integer)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_owner_id uuid := auth.uid();
begin
  if v_owner_id is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_owner_id and p.role = 'OWNER'
  ) then raise exception 'OWNER role required'; end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'AAL2 MFA required';
  end if;
  if p_max_concurrency is null or p_max_concurrency not between 1 and 3 then
    raise exception 'Concurrency must be between 1 and 3';
  end if;

  insert into public.owner_agent_runtime_settings(owner_id, max_model_concurrency, updated_at)
  values (v_owner_id, p_max_concurrency, now())
  on conflict (owner_id) do update
    set max_model_concurrency = excluded.max_model_concurrency,
        updated_at = now();

  return jsonb_build_object(
    'owner_id', v_owner_id,
    'max_model_concurrency', p_max_concurrency,
    'updated_at', now()
  );
end
$function$;

revoke all on function public.owner_agent_set_model_concurrency(integer)
  from public, anon;
grant execute on function public.owner_agent_set_model_concurrency(integer)
  to authenticated;

comment on table public.owner_agent_runtime_settings is
  'OWNER-scoped runtime limits for the read-only AI orchestration service; never contains provider credentials.';
comment on function public.owner_agent_set_model_concurrency(integer) is
  'AAL2 OWNER-only setter. Limits per-request model concurrency to 1..3; server code also enforces a module-scoped Edge instance ceiling.';

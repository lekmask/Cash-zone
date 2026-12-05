-- CASH ZONE: canonical OWNER workspace for one Supabase Auth identity.
-- Telegram and email must resolve to the same Auth user; do not create or promote
-- a second owner identity. Wallets, balances, transactions and profile IDs remain untouched.
-- Every client-facing privileged path requires an AAL2 JWT.

begin;

create table if not exists public.owner_account_members (
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint owner_account_members_owner_member_check check (owner_id <> '00000000-0000-0000-0000-000000000000')
);

alter table public.owner_account_members enable row level security;
revoke all on table public.owner_account_members from public, anon, authenticated;
grant all on table public.owner_account_members to service_role;

-- Seed exactly one self-membership for the existing OWNER profile.
-- Never promote another Auth identity or map a second account into this workspace.
-- A clean disposable Supabase test database has no owner profile and skips the seed.
do $$
declare
  v_owner_id uuid;
  v_owner_count integer;
begin
  select count(*) into v_owner_count
  from public.profiles
  where role = 'OWNER';

  if v_owner_count = 1 then
    select id into v_owner_id
    from public.profiles
    where role = 'OWNER'
    order by id
    limit 1;
  end if;

  if v_owner_count = 1 then
    insert into public.owner_account_members(owner_id, member_user_id)
    values (v_owner_id, v_owner_id)
    on conflict (member_user_id) do nothing;

    if not exists (
      select 1 from public.owner_account_members
      where owner_id = v_owner_id and member_user_id = v_owner_id
    ) then
      raise exception 'Canonical OWNER self-membership could not be established';
    end if;
  elsif v_owner_count = 0 then
    raise notice 'No OWNER profile in this disposable database; skipping identity seed';
  else
    raise exception 'Exactly one OWNER profile is required before seeding the canonical workspace';
  end if;
end
$$;

-- Extend the existing AAL2 guard to the explicit shared-owner membership
-- allowlist. This keeps all sensitive RPCs restricted to the two mapped accounts.
create or replace function public.is_owner_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from public.owner_account_members m
       join public.profiles p on p.id = m.member_user_id
       where m.member_user_id = auth.uid()
         and p.role = 'OWNER'
     );
$function$;

revoke all on function public.is_owner_aal2() from public, anon;
grant execute on function public.is_owner_aal2() to authenticated, service_role;

-- is_owner() now requires a verified AAL2 session. This protects existing
-- SECURITY DEFINER RPCs that already rely on this helper.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
  select exists (
    select 1
    from public.owner_account_members m
    join public.profiles p on p.id = m.member_user_id
    where m.member_user_id = (select auth.uid())
      and p.role = 'OWNER'
      and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  );
$function$;

create or replace function public.current_owner_account_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
  select m.owner_id
  from public.owner_account_members m
  join public.profiles p on p.id = m.member_user_id
  where m.member_user_id = (select auth.uid())
    and p.role = 'OWNER'
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  limit 1;
$function$;

revoke all on function public.current_owner_account_id() from public, anon;
grant execute on function public.current_owner_account_id() to authenticated, service_role;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated, service_role;

-- Reconcile the foreman message table that exists in production but was
-- missing from the checked-in migration history. IF NOT EXISTS preserves every
-- existing production row and its existing table definition.
create table if not exists public.owner_agent_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  channel_key text not null default 'foreman',
  sender_key text not null,
  recipient_key text not null default 'owner-control-agent',
  message_type text not null default 'MESSAGE'
    check (message_type in ('MESSAGE','TASK','ACK','STATUS','RESULT','ERROR')),
  body text not null
    check (length(btrim(body)) between 1 and 12000),
  status text not null default 'SENT'
    check (status in ('SENT','QUEUED','DELIVERED','PROCESSING','COMPLETED','FAILED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  result text,
  error_code text,
  processed_at timestamptz
);

create index if not exists owner_agent_messages_owner_channel_created_idx
  on public.owner_agent_messages(owner_id, channel_key, created_at desc);
create index if not exists owner_agent_messages_task_id_idx
  on public.owner_agent_messages(task_id) where task_id is not null;

alter table public.owner_agent_messages enable row level security;
revoke all on public.owner_agent_messages from public, anon;
grant select, insert, update on public.owner_agent_messages to authenticated;
grant all on public.owner_agent_messages to service_role;

-- All OWNER-owned records stay under the canonical Lek UUID. Both authenticated
-- accounts see/manage that same owner workspace only after AAL2.
drop policy if exists "owner manage agent tasks" on public.owner_agent_tasks;
create policy "owner manage agent tasks" on public.owner_agent_tasks
for all to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id())
with check (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists "owner read foreman messages" on public.owner_agent_messages;
create policy "owner read foreman messages" on public.owner_agent_messages
for select to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists "owner send foreman messages" on public.owner_agent_messages;
create policy "owner send foreman messages" on public.owner_agent_messages
for insert to authenticated
with check (
  public.is_owner_aal2()
  and owner_id = public.current_owner_account_id()
  and sender_key = 'owner'
  and recipient_key = 'owner-control-agent'
);

drop policy if exists "owner update foreman messages" on public.owner_agent_messages;
create policy "owner update foreman messages" on public.owner_agent_messages
for update to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id())
with check (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_read on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_read
on public.owner_agent_runtime_settings
for select to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_insert on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_insert
on public.owner_agent_runtime_settings
for insert to authenticated
with check (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_update on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_update
on public.owner_agent_runtime_settings
for update to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id())
with check (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists "owner only bonuses" on public.owner_bonuses;
create policy "owner only bonuses" on public.owner_bonuses
for all to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id())
with check (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

drop policy if exists "owner own bonuses" on public.owner_bonuses;
create policy "owner own bonuses" on public.owner_bonuses
for select to authenticated
using (public.is_owner_aal2() and owner_id = public.current_owner_account_id());

comment on table public.owner_account_members is
  'Maps the single canonical OWNER Auth identity to its own workspace; Telegram and email must be linked to that same Auth user.';


-- The existing synchronizer historically required actor_user_id = owner_id.
-- Keep the real member identity in the audit row while calling its validated
-- base implementation with the canonical owner identity.
create or replace function public.owner_sync_ai_agent_permissions(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_agents jsonb,
  p_grants jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  base_result jsonb;
  invalid_count integer;
  previous_audit_id bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null
     or not exists (
       select 1
       from public.owner_account_members m
       join public.profiles p on p.id = m.member_user_id
       where m.owner_id = p_owner_id
         and m.member_user_id = p_actor_user_id
         and p.role = 'OWNER'
     ) then
    raise exception 'owner account membership required' using errcode = '42501';
  end if;

  -- Serialize synchronizations per canonical owner so the audit actor update
  -- below can target exactly the row written by this invocation.
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));

  select coalesce(max(id), 0) into previous_audit_id
  from public.ai_permission_audit
  where owner_id = p_owner_id;

  select count(*) into invalid_count
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, assistant_of text, agent_type text, supervisor_key text
  )
  where assistant_of is not null
    and (
      assistant_of !~ '^[A-Za-z0-9._:-]{1,100}$'
      or assistant_of = agent_key
      or coalesce(agent_type,'') <> 'AI_SPECIALIST'
      or coalesce(supervisor_key,'') <> 'deputy-foreman'
    );
  if invalid_count > 0 then
    raise exception 'invalid assistant relationship metadata' using errcode = '22023';
  end if;

  base_result := public.owner_sync_ai_agent_permissions_base(
    p_owner_id, p_owner_id, p_agents, p_grants
  );

  update public.ai_agent_permission_grants g
  set granted_by = p_actor_user_id
  from public.ai_agent_registry a
  where g.agent_id = a.id
    and g.owner_id = p_owner_id
    and a.owner_id = p_owner_id
    and a.agent_key in (
      select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text)
    );

  update public.ai_permission_audit
  set actor_user_id = p_actor_user_id
  where id = (
    select id
    from public.ai_permission_audit
    where owner_id = p_owner_id
      and id > previous_audit_id
      and event_type = 'SYNC'
    order by id desc
    limit 1
  );

  select count(*) into invalid_count
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, assistant_of text
  )
  left join public.ai_agent_registry assistant
    on assistant.owner_id=p_owner_id and assistant.agent_key=x.agent_key
  left join public.ai_agent_registry primary_agent
    on primary_agent.owner_id=p_owner_id and primary_agent.agent_key=x.assistant_of
  where x.assistant_of is not null
    and (assistant.id is null or primary_agent.id is null or assistant.id=primary_agent.id);
  if invalid_count > 0 then
    raise exception 'assistant or primary agent not found' using errcode = '22023';
  end if;

  delete from public.ai_agent_assistant_links l
  using public.ai_agent_registry a
  where l.owner_id=p_owner_id
    and l.assistant_agent_id=a.id
    and a.owner_id=p_owner_id
    and a.agent_key in (
      select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text)
    );

  insert into public.ai_agent_assistant_links(owner_id,assistant_agent_id,primary_agent_id,updated_at)
  select p_owner_id,assistant.id,primary_agent.id,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text,assistant_of text)
  join public.ai_agent_registry assistant
    on assistant.owner_id=p_owner_id and assistant.agent_key=x.agent_key
  join public.ai_agent_registry primary_agent
    on primary_agent.owner_id=p_owner_id and primary_agent.agent_key=x.assistant_of
  where x.assistant_of is not null
  on conflict(owner_id,assistant_agent_id) do update
    set primary_agent_id=excluded.primary_agent_id,updated_at=now();

  return base_result || jsonb_build_object(
    'assistant_links',
    (select count(*) from public.ai_agent_assistant_links where owner_id=p_owner_id)
  );
end;
$function$;

revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)
  to service_role;

commit;

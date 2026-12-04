-- CASH ZONE: shared owner identity for Lek + Jenny Wap.
-- Canonical owner data remains under Lek's existing owner_id. Both Auth identities
-- stay separate; wallets, balances, transactions, and profile IDs are not merged.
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

-- Seed the two live identities only when both production profiles exist.
-- A clean disposable Supabase test database has neither identity and must still
-- be able to replay every migration without importing production user records.
do $$
declare
  lek_exists boolean;
  jenny_exists boolean;
begin
  select exists (
    select 1 from public.profiles
    where id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
  ) into lek_exists;
  select exists (
    select 1 from public.profiles
    where id = '4e620104-e386-4f47-986e-7d063bbf0985'
  ) into jenny_exists;

  if lek_exists and jenny_exists then
    update public.profiles
    set role = 'OWNER'
    where id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
      and role in ('USER', 'OWNER');

    if not exists (
      select 1 from public.profiles
      where id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
        and role = 'OWNER'
    ) then
      raise exception 'Lek profile cannot be promoted to OWNER';
    end if;
    if not exists (
      select 1 from public.profiles
      where id = '4e620104-e386-4f47-986e-7d063bbf0985'
        and role = 'OWNER'
    ) then
      raise exception 'Jenny Wap profile is missing or is not OWNER';
    end if;

    insert into public.owner_account_members(owner_id, member_user_id)
    values
      ('217fdcca-fdda-4231-ab64-9e6f6b6a2392', '217fdcca-fdda-4231-ab64-9e6f6b6a2392'),
      ('217fdcca-fdda-4231-ab64-9e6f6b6a2392', '4e620104-e386-4f47-986e-7d063bbf0985')
    on conflict (member_user_id) do nothing;

    if (
      select count(*) from public.owner_account_members
      where owner_id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
        and member_user_id in (
          '217fdcca-fdda-4231-ab64-9e6f6b6a2392',
          '4e620104-e386-4f47-986e-7d063bbf0985'
        )
    ) <> 2 then
      raise exception 'Owner account membership conflicts with the expected two identities';
    end if;
  elsif not lek_exists and not jenny_exists then
    raise notice 'No live CASH ZONE owner profiles in this disposable database; skipping identity seed';
  else
    raise exception 'Both live owner profiles must exist before shared identity can be seeded';
  end if;
end
$$;

-- is_owner() now requires a verified AAL2 session. This protects existing
-- SECURITY DEFINER RPCs that already rely on this helper.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'OWNER'
      and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  );
$function$;

create or replace function public.current_owner_account_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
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
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner read foreman messages" on public.owner_agent_messages;
create policy "owner read foreman messages" on public.owner_agent_messages
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner send foreman messages" on public.owner_agent_messages;
create policy "owner send foreman messages" on public.owner_agent_messages
for insert to authenticated
with check (
  public.is_owner()
  and owner_id = public.current_owner_account_id()
  and sender_key = 'owner'
  and recipient_key = 'owner-control-agent'
);

drop policy if exists "owner update foreman messages" on public.owner_agent_messages;
create policy "owner update foreman messages" on public.owner_agent_messages
for update to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_read on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_read
on public.owner_agent_runtime_settings
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_insert on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_insert
on public.owner_agent_runtime_settings
for insert to authenticated
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_update on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_update
on public.owner_agent_runtime_settings
for update to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner only bonuses" on public.owner_bonuses;
create policy "owner only bonuses" on public.owner_bonuses
for all to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner own bonuses" on public.owner_bonuses;
create policy "owner own bonuses" on public.owner_bonuses
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

comment on table public.owner_account_members is
  'Maps distinct authenticated identities to one canonical CASH ZONE OWNER workspace; does not merge wallets or financial histories.';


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

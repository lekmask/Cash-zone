-- Dedicated assistant-to-agent reporting relationships for CASH ZONE.
-- The existing OWNER/AAL2 permission synchronizer remains the only write gateway.
create table if not exists public.ai_agent_assistant_links (
  owner_id uuid not null references auth.users(id) on delete cascade,
  assistant_agent_id uuid not null,
  primary_agent_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, assistant_agent_id),
  constraint ai_agent_assistant_not_self check (assistant_agent_id <> primary_agent_id),
  constraint ai_agent_assistant_assistant_fk
    foreign key (owner_id, assistant_agent_id)
    references public.ai_agent_registry(owner_id, id) on delete cascade,
  constraint ai_agent_assistant_primary_fk
    foreign key (owner_id, primary_agent_id)
    references public.ai_agent_registry(owner_id, id) on delete cascade
);
create index if not exists ai_agent_assistant_primary_idx
  on public.ai_agent_assistant_links(owner_id, primary_agent_id);
alter table public.ai_agent_assistant_links enable row level security;
revoke all on public.ai_agent_assistant_links from public, anon, authenticated;
grant all on public.ai_agent_assistant_links to service_role;

-- Preserve the original security-checked synchronizer under a private implementation name.
alter function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)
  rename to owner_sync_ai_agent_permissions_base;
revoke all on function public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_sync_ai_agent_permissions_base(uuid,uuid,jsonb,jsonb)
  to service_role;

-- The wrapper delegates identity/AAL2/OWNER authorization and permission validation
-- to the original function, then stores the assistant relationships atomically.
create or replace function public.owner_sync_ai_agent_permissions(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_agents jsonb,
  p_grants jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  base_result jsonb;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;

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
    p_owner_id, p_actor_user_id, p_agents, p_grants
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
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb)
  to service_role;

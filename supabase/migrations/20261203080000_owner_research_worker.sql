-- Dedicated, read-only web researcher for explicitly shared CASH ZONE revenue ideas.
-- Branch-only: do not apply until the existing migration history is reconciled and OWNER approves.
create table if not exists public.owner_revenue_ideas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  workstream_id text not null check (workstream_id in ('PHONE_1','PHONE_2','SHARED')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  brief text not null check (char_length(btrim(brief)) between 10 and 4000),
  source_urls text[] not null default '{}',
  approved_source_domains text[] not null default '{}',
  status text not null default 'SHARED' check (status in ('SHARED','ARCHIVED')),
  created_at timestamptz not null default now(),
  check (cardinality(source_urls) <= 8),
  check (cardinality(approved_source_domains) <= 12)
);
create index if not exists owner_revenue_ideas_owner_workstream_idx
  on public.owner_revenue_ideas(owner_id, workstream_id, created_at desc);
alter table public.owner_revenue_ideas enable row level security;
revoke all on public.owner_revenue_ideas from public, anon, authenticated;
grant select, insert on public.owner_revenue_ideas to authenticated;
grant select on public.owner_revenue_ideas to service_role;
create policy owner_revenue_ideas_owner_read
  on public.owner_revenue_ideas for select to authenticated
  using (owner_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'OWNER'));
create policy owner_revenue_ideas_owner_insert
  on public.owner_revenue_ideas for insert to authenticated
  with check (owner_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'OWNER'));

create table if not exists public.owner_agent_research_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null unique references public.owner_agent_tasks(id) on delete cascade,
  worker_id text not null check (worker_id = 'revenue-web-researcher-v1'),
  workstream_id text not null check (workstream_id = 'SHARED'),
  idea_id uuid not null references public.owner_revenue_ideas(id) on delete restrict,
  input_snapshot jsonb not null,
  report jsonb not null,
  created_at timestamptz not null default now(),
  check (pg_column_size(report) <= 65536)
);
create index if not exists owner_agent_research_reports_owner_created_idx
  on public.owner_agent_research_reports(owner_id, created_at desc);
alter table public.owner_agent_research_reports enable row level security;
revoke all on public.owner_agent_research_reports from public, anon, authenticated;
grant select on public.owner_agent_research_reports to authenticated;
grant select, insert on public.owner_agent_research_reports to service_role;
create policy owner_agent_research_reports_owner_read
  on public.owner_agent_research_reports for select to authenticated
  using (owner_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'OWNER'));

-- Only the dedicated researcher identity can claim its own task class.
create or replace function public.owner_agent_claim_research_task(
  p_owner_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 120
) returns public.owner_agent_tasks
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null
     or p_worker_id is null
     or left(p_worker_id, 26) <> 'revenue-web-researcher-v1:'
     or length(p_worker_id) > 120
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid researcher claim parameters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner_id::text, 0));

  if (
    select count(*) from public.owner_agent_tasks
    where owner_id = p_owner_id and status = 'PROCESSING' and lock_expires_at > pg_catalog.now()
  ) >= 2 then
    return v_task;
  end if;

  update public.owner_agent_tasks
  set status = 'FAILED',
      error_code = coalesce(error_code, 'MAX_ATTEMPTS_EXCEEDED'),
      completed_at = coalesce(completed_at, pg_catalog.now()),
      locked_by = null,
      lock_expires_at = null,
      updated_at = pg_catalog.now()
  where owner_id = p_owner_id
    and agent_id = 'revenue-web-researcher'
    and status = 'PROCESSING'
    and (lock_expires_at is null or lock_expires_at <= pg_catalog.now())
    and attempt_count >= max_attempts;

  with candidate as (
    select task.id
    from public.owner_agent_tasks task
    where task.owner_id = p_owner_id
      and task.agent_id = 'revenue-web-researcher'
      and task.category = 'GENERAL'
      and pg_catalog.cardinality(coalesce(task.resource_keys, '{}'::text[])) = 0
      and task.attempt_count < task.max_attempts
      and (
        task.status = 'REQUESTED'
        or (task.status = 'PROCESSING' and (task.lock_expires_at is null or task.lock_expires_at <= pg_catalog.now()))
      )
      and not exists (
        select 1
        from pg_catalog.unnest(coalesce(task.depends_on, '{}'::uuid[])) as dependency_ref(dependency_id)
        left join public.owner_agent_tasks dependency
          on dependency.id = dependency_ref.dependency_id and dependency.owner_id = task.owner_id
        where dependency.id is null
           or dependency.status <> 'COMPLETED'
           or dependency.checkpoint is null
      )
    order by task.priority desc, task.created_at asc, task.id asc
    limit 1
    for update skip locked
  )
  update public.owner_agent_tasks task
  set status = 'PROCESSING',
      locked_by = p_worker_id,
      lock_expires_at = pg_catalog.now() + pg_catalog.make_interval(secs => p_lease_seconds),
      started_at = coalesce(task.started_at, pg_catalog.now()),
      attempt_count = task.attempt_count + 1,
      updated_at = pg_catalog.now()
  from candidate
  where task.id = candidate.id
  returning task.* into v_task;

  return v_task;
end
$function$;
revoke all on function public.owner_agent_claim_research_task(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.owner_agent_claim_research_task(uuid,text,integer) to service_role;

-- Worker can read exactly one SHARED idea attached to its currently leased task.
create or replace function public.owner_agent_get_shared_research_idea(
  p_owner_id uuid, p_task_id uuid, p_worker_id text, p_idea_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_result jsonb;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.owner_agent_tasks t
    where t.id = p_task_id and t.owner_id = p_owner_id
      and t.agent_id = 'revenue-web-researcher'
      and t.status = 'PROCESSING' and t.locked_by = p_worker_id
      and t.lock_expires_at > pg_catalog.now()
  ) then
    raise exception 'Valid researcher lease required' using errcode = '42501';
  end if;
  select pg_catalog.jsonb_build_object(
    'id', i.id, 'title', i.title, 'brief', i.brief,
    'source_urls', i.source_urls, 'approved_source_domains', i.approved_source_domains
  ) into v_result
  from public.owner_revenue_ideas i
  where i.id = p_idea_id and i.owner_id = p_owner_id
    and i.workstream_id = 'SHARED' and i.status = 'SHARED';
  return v_result;
end
$function$;
revoke all on function public.owner_agent_get_shared_research_idea(uuid,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.owner_agent_get_shared_research_idea(uuid,uuid,text,uuid) to service_role;

-- Append-only report writer. The lease and SHARED workstream are rechecked in the database.
create or replace function public.owner_agent_record_research_report(
  p_owner_id uuid, p_task_id uuid, p_worker_id text, p_idea_id uuid,
  p_input_snapshot jsonb, p_report jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare v_report_id uuid;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_worker_id is null or left(p_worker_id, 26) <> 'revenue-web-researcher-v1:'
     or p_input_snapshot is null or p_report is null
     or pg_catalog.pg_column_size(p_report) > 65536 then
    raise exception 'Invalid research report payload' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.owner_agent_tasks t
    where t.id = p_task_id and t.owner_id = p_owner_id
      and t.agent_id = 'revenue-web-researcher'
      and t.status = 'PROCESSING' and t.locked_by = p_worker_id
      and t.lock_expires_at > pg_catalog.now()
  ) then
    raise exception 'Valid researcher lease required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.owner_revenue_ideas i
    where i.id = p_idea_id and i.owner_id = p_owner_id and i.workstream_id = 'SHARED'
  ) then
    raise exception 'Only explicitly shared ideas may be reported' using errcode = '42501';
  end if;
  insert into public.owner_agent_research_reports
    (owner_id, task_id, worker_id, workstream_id, idea_id, input_snapshot, report)
  values (p_owner_id, p_task_id, 'revenue-web-researcher-v1', 'SHARED', p_idea_id, p_input_snapshot, p_report)
  on conflict (task_id) do nothing
  returning id into v_report_id;
  return v_report_id;
end
$function$;
revoke all on function public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb) to service_role;

-- Register the specialist and grant only the narrow, non-financial permissions it needs.
insert into public.owner_agent_specialists(slug, name, team_key, instructions, keywords, source_ref, status, version)
values (
  'revenue-web-researcher',
  'Agent éclaireur commercial',
  'research',
  'Collecte des preuves publiques depuis des URL explicitement approuvées par OWNER, uniquement pour des idées SHARED. N’accède jamais aux flux PHONE_1 ou PHONE_2, aux mémoires privées, aux wallets, paiements, retraits, secrets ou comptes externes. Ne contacte personne et ne dépense rien.',
  array['revenu','partenaire','commission','rémunération','affiliation','CPA','publicité','source officielle'],
  'OWNER_WEB_RESEARCH_AGENT.md',
  'ACTIVE',
  1
)
on conflict (slug) do update set
  name = excluded.name, team_key = excluded.team_key, instructions = excluded.instructions,
  keywords = excluded.keywords, source_ref = excluded.source_ref, status = 'ACTIVE',
  version = public.owner_agent_specialists.version + 1, updated_at = pg_catalog.now(), archived_at = null;

insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval,active) values
  ('ideas.read.shared','Lire les idées explicitement partagées','medium',false,true),
  ('reports.write.own','Ajouter ses propres rapports de recherche','medium',false,true)
on conflict (code) do update set label=excluded.label,risk=excluded.risk,
  requires_owner_approval=excluded.requires_owner_approval,active=true;

insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled)
select p.id,'revenue-web-researcher','Agent éclaireur commercial',
  'Recherche publique en lecture seule sur les idées SHARED, sans dépense ni action externe.',true
from public.profiles p where p.role='OWNER'
on conflict (owner_id,agent_key) do update set
  display_name=excluded.display_name,role_description=excluded.role_description,enabled=true,updated_at=pg_catalog.now();

insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
select a.owner_id,a.id,c.code,a.owner_id
from public.ai_agent_registry a
join public.profiles p on p.id=a.owner_id and p.role='OWNER'
join public.ai_permission_catalog c on c.code in
  ('ideas.read.shared','reports.write.own','web.fetch','network.allowlisted','data.classify')
  and c.active
where a.agent_key='revenue-web-researcher'
on conflict (agent_id,permission_code) do update set granted_by=excluded.granted_by;

-- Dedicated, filtered queue path for the public-revenue research specialist.
-- This migration is intentionally branch-only until migration history is reconciled.
create table if not exists public.owner_agent_research_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null unique references public.owner_agent_tasks(id) on delete cascade,
  worker_id text not null check (worker_id = 'revenue-web-researcher-v1'),
  workstream_id text not null check (workstream_id = 'SHARED'),
  idea_id text not null check (char_length(idea_id) between 1 and 100),
  input_snapshot jsonb not null,
  report jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists owner_agent_research_reports_owner_created_idx
  on public.owner_agent_research_reports(owner_id, created_at desc);
alter table public.owner_agent_research_reports enable row level security;
revoke all on public.owner_agent_research_reports from public, anon, authenticated;
revoke update, delete, truncate, references, trigger on public.owner_agent_research_reports from service_role;
grant select, insert on public.owner_agent_research_reports to service_role;

-- Only the dedicated researcher identity can claim this task class.
create or replace function public.owner_agent_claim_research_task(
  p_owner_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 90
) returns public.owner_agent_tasks
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null
     or p_worker_id <> 'revenue-web-researcher-v1'
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid researcher claim parameters' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));

  if (
    select count(*) from public.owner_agent_tasks
    where owner_id = p_owner_id
      and status = 'PROCESSING'
      and lock_expires_at > now()
  ) >= 2 then
    return v_task;
  end if;

  update public.owner_agent_tasks
  set status = 'FAILED',
      error_code = coalesce(error_code, 'MAX_ATTEMPTS_EXCEEDED'),
      completed_at = coalesce(completed_at, now()),
      locked_by = null,
      lock_expires_at = null,
      updated_at = now()
  where owner_id = p_owner_id
    and agent_id = 'revenue-web-researcher'
    and status = 'PROCESSING'
    and (lock_expires_at is null or lock_expires_at <= now())
    and attempt_count >= max_attempts;

  with candidate as (
    select task.id
    from public.owner_agent_tasks task
    where task.owner_id = p_owner_id
      and task.agent_id = 'revenue-web-researcher'
      and task.category = 'GENERAL'
      and cardinality(coalesce(task.resource_keys, '{}'::text[])) = 0
      and task.attempt_count < task.max_attempts
      and (
        task.status = 'REQUESTED'
        or (task.status = 'PROCESSING' and (task.lock_expires_at is null or task.lock_expires_at <= now()))
      )
      and not exists (
        select 1
        from unnest(coalesce(task.depends_on, '{}'::uuid[])) as dependency_ref(dependency_id)
        left join public.owner_agent_tasks dependency
          on dependency.id = dependency_ref.dependency_id
         and dependency.owner_id = task.owner_id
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
      lock_expires_at = now() + make_interval(secs => p_lease_seconds),
      started_at = coalesce(task.started_at, now()),
      attempt_count = task.attempt_count + 1,
      updated_at = now()
  from candidate
  where task.id = candidate.id
  returning task.* into v_task;

  return v_task;
end
$function$;

revoke all on function public.owner_agent_claim_research_task(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.owner_agent_claim_research_task(uuid, text, integer) to service_role;

insert into public.owner_agent_specialists(slug, name, team_key, instructions, keywords, source_ref, status, version)
values (
  'revenue-web-researcher',
  'Agent éclaireur commercial',
  'research',
  'Vérifie les post-it de rémunération explicitement partagés SHARED. Consulte uniquement les sources HTTPS officielles autorisées, conserve les preuves, dates, limites et incertitudes. Ne contacte personne, ne dépense rien et ne modifie jamais les idées originales.',
  array['revenu','partenaire','commission','rémunération','affiliation','CPA','publicité','source officielle'],
  'OWNER_WEB_RESEARCH_AGENT.md',
  'ACTIVE',
  1
)
on conflict (slug) do update set
  name = excluded.name,
  team_key = excluded.team_key,
  instructions = excluded.instructions,
  keywords = excluded.keywords,
  source_ref = excluded.source_ref,
  status = 'ACTIVE',
  version = public.owner_agent_specialists.version + 1,
  updated_at = now(),
  archived_at = null;

-- CASH ZONE: mission correlation, personal-assistant runtime hooks and observe-only capacity snapshots.
-- Additive only. Existing tasks, assistant links, permissions and financial records are preserved.

alter table public.owner_agent_tasks
  add column if not exists mission_id uuid;

update public.owner_agent_tasks
set mission_id = case
  when task_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    then task_key::uuid
  else id
end
where mission_id is null;

alter table public.owner_agent_tasks
  alter column mission_id drop default,
  alter column mission_id set not null;

alter table public.owner_agent_task_events
  add column if not exists mission_id uuid;

update public.owner_agent_task_events event
set mission_id = coalesce(task.mission_id, event.request_id)
from public.owner_agent_tasks task
where event.task_id = task.id
  and event.owner_id = task.owner_id
  and event.mission_id is null;

update public.owner_agent_task_events
set mission_id = request_id
where mission_id is null and request_id is not null;

create index if not exists owner_agent_tasks_owner_mission_idx
  on public.owner_agent_tasks(owner_id, mission_id);
create index if not exists owner_agent_task_events_owner_mission_idx
  on public.owner_agent_task_events(owner_id, mission_id, created_at);

create or replace function public.owner_agent_assign_mission_id()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.mission_id is null then
    if new.task_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      new.mission_id := new.task_key::uuid;
    else
      new.mission_id := gen_random_uuid();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists owner_agent_tasks_assign_mission_id on public.owner_agent_tasks;
create trigger owner_agent_tasks_assign_mission_id
before insert on public.owner_agent_tasks
for each row execute function public.owner_agent_assign_mission_id();
revoke all on function public.owner_agent_assign_mission_id() from public, anon, authenticated;

create or replace function public.owner_agent_event_correlate_mission()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if new.mission_id is null and new.task_id is not null then
    select task.mission_id into new.mission_id
    from public.owner_agent_tasks task
    where task.id = new.task_id and task.owner_id = new.owner_id;
  end if;
  if new.mission_id is null then
    new.mission_id := new.request_id;
  end if;
  return new;
end;
$$;

drop trigger if exists owner_agent_task_events_correlate_mission on public.owner_agent_task_events;
create trigger owner_agent_task_events_correlate_mission
before insert on public.owner_agent_task_events
for each row execute function public.owner_agent_event_correlate_mission();
revoke all on function public.owner_agent_event_correlate_mission() from public, anon, authenticated;

create table if not exists public.owner_agent_capacity_observations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  mission_id uuid,
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  mode text not null default 'OBSERVE_ONLY' check (mode = 'OBSERVE_ONLY'),
  observed_at timestamptz not null default now(),
  snapshot jsonb not null default '{}'::jsonb,
  recommendations jsonb not null default '[]'::jsonb
);

create index if not exists owner_agent_capacity_observations_owner_observed_idx
  on public.owner_agent_capacity_observations(owner_id, observed_at desc);
create index if not exists owner_agent_capacity_observations_mission_idx
  on public.owner_agent_capacity_observations(owner_id, mission_id)
  where mission_id is not null;

alter table public.owner_agent_capacity_observations enable row level security;
revoke all on public.owner_agent_capacity_observations from public, anon, authenticated;
revoke update, delete, truncate on public.owner_agent_capacity_observations from service_role;
grant select, insert on public.owner_agent_capacity_observations to service_role;

create or replace function public.owner_agent_capacity_observation_immutable()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  raise exception 'Capacity observations are append-only' using errcode = '42501';
end;
$$;

drop trigger if exists owner_agent_capacity_observations_immutable on public.owner_agent_capacity_observations;
create trigger owner_agent_capacity_observations_immutable
before update or delete on public.owner_agent_capacity_observations
for each row execute function public.owner_agent_capacity_observation_immutable();
revoke all on function public.owner_agent_capacity_observation_immutable() from public, anon, authenticated;

-- Add the two new entries to the inspector's active specialist roster.
-- Roster ACTIVE makes a role selectable; ai_agent_registry CONFIGURED keeps runtime activation off.
insert into public.owner_agent_specialists
  (slug, name, team_key, instructions, keywords, source_ref, status, version)
values
  (
    'agent-capacity-orchestrator',
    'Orchestrateur de capacité des agents CASH ZONE',
    'agents',
    'Observe les files de tâches, baux, effectifs actifs, rôles configurés, quotas et dépendances. Produit des mesures sourcées et des recommandations graduées. Le mode initial et obligatoire est OBSERVE_ONLY : aucune activation, suspension, mise à l’échelle, modification de permission, création de worker, dépense ou déploiement. Toute évolution opérationnelle exige une décision OWNER distincte, fraîche et autorisée. Distingue les valeurs mesurées, estimations et inconnues. Remonte au Contremaître adjoint.',
    array['capacité','effectifs','workers','charge','file','baux','quotas','concurrence','backlog','orchestration','observe-only']::text[],
    'owner-agent-domains.json',
    'ACTIVE',
    1
  ),
  (
    'assistant-agent-capacity-orchestrator',
    'Adjoint IA — Contre-audit capacité des agents',
    'agents',
    'Tu es l’adjoint IA de l’Orchestrateur de capacité des agents CASH ZONE. Tu contre-vérifies uniquement les mesures, preuves et recommandations qui te sont explicitement transmises. Repère les chiffres non sourcés, les quotas supposés, les seuils incohérents et les recommandations qui impliqueraient une activation ou une modification non autorisée. Tu restes en lecture seule et en OBSERVE_ONLY ; tu ne crées, n’actives, ne suspends et ne redimensionnes aucun agent ou worker.',
    array['contre-audit','capacité','effectifs','workers','quotas','preuves','observe-only']::text[],
    'owner-agent-domains.json',
    'ACTIVE',
    1
  )
on conflict (slug) do nothing;

-- Register the new coordinator and its personal reviewer as CONFIGURED only.
-- Existing 27 assistant links are never deleted or rewritten.
insert into public.ai_agent_registry (
  owner_id, agent_key, display_name, role_description, agent_type, job_title,
  specialty, skills, execution_mode, supervisor_key, assistant_of,
  permission_profile, runtime_status, enabled
)
select p.id, v.agent_key, v.display_name, v.role_description, 'AI_SPECIALIST',
       v.job_title, 'orchestration', v.skills, 'CONSULTATIVE', 'deputy-foreman',
       v.assistant_of, 'ai_specialist_readonly', 'CONFIGURED', true
from public.profiles p
cross join (values
  ('agent-capacity-orchestrator',
   'Orchestrateur de capacité des agents CASH ZONE',
   'Observe les files, baux, effectifs actifs et rôles configurés. Produit des recommandations de capacité uniquement. N’active, ne suspend, ne déploie et ne redimensionne aucun agent.',
   'Orchestrateur de capacité et de charge',
   array['queue-observation','worker-capacity','lease-monitoring','quota-review','backlog-analysis','observe-only','recommendation-reporting']::text[],
   null::text),
  ('assistant-agent-capacity-orchestrator',
   'Adjoint IA — Contre-audit capacité des agents',
   'Contre-vérifie les mesures et recommandations de capacité fournies. Signale les données absentes, les seuils non prouvés et les risques. Lecture seule.',
   'Adjoint IA — Contre-audit capacité',
   array['capacity-review','queue-evidence-review','quota-evidence-review','risk-reporting']::text[],
   'agent-capacity-orchestrator')
) as v(agent_key,display_name,role_description,job_title,skills,assistant_of)
where p.role = 'OWNER'
on conflict (owner_id, agent_key) do nothing;

insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
select p.id, a.id, 'models.select', p.id
from public.profiles p
join public.ai_agent_registry a on a.owner_id=p.id
join public.ai_permission_catalog c on c.code='models.select' and c.active
where p.role='OWNER'
  and a.agent_key in ('agent-capacity-orchestrator','assistant-agent-capacity-orchestrator')
on conflict (agent_id,permission_code) do nothing;

insert into public.ai_agent_assistant_links(owner_id,assistant_agent_id,primary_agent_id)
select assistant.owner_id, assistant.id, primary_agent.id
from public.ai_agent_registry assistant
join public.ai_agent_registry primary_agent
  on primary_agent.owner_id=assistant.owner_id
 and primary_agent.agent_key='agent-capacity-orchestrator'
where assistant.agent_key='assistant-agent-capacity-orchestrator'
on conflict (owner_id,assistant_agent_id) do nothing;

comment on table public.owner_agent_capacity_observations is
  'Append-only OBSERVE_ONLY capacity snapshots. No automatic agent activation, suspension, scaling or deployment.';

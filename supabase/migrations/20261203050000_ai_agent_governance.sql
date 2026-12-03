-- CASH ZONE AI governance: server-owned agent registry and permission grants.
-- Browser clients receive no direct table access; Edge Functions mediate all writes.
create table if not exists public.ai_agent_registry (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null check (agent_key ~ '^[A-Za-z0-9._:-]{1,100}$'),
  display_name text not null check (char_length(display_name) between 1 and 120),
  role_description text not null default '' check (char_length(role_description) <= 500),
  agent_type text not null default 'AI_SPECIALIST' check (agent_type in ('AI_SPECIALIST','AUTOMATION','HUMAN_REVIEW')),
  job_title text not null default 'Spécialiste' check (char_length(job_title) between 2 and 120),
  specialty text not null default 'general' check (char_length(specialty) between 2 and 80),
  skills text[] not null default '{}' check (cardinality(skills) <= 20),
  execution_mode text not null default 'CONSULTATIVE' check (execution_mode in ('CONSULTATIVE','DETERMINISTIC','APPROVAL_GATED')),
  supervisor_key text check (supervisor_key is null or supervisor_key ~ '^[A-Za-z0-9._:-]{1,100}$'),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  runtime_status text not null default 'CONFIGURED' check (runtime_status in ('ACTIVE','CONFIGURED','PLANNED','DISABLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
alter table public.ai_agent_registry add column if not exists agent_type text not null default 'AI_SPECIALIST';
alter table public.ai_agent_registry add column if not exists job_title text not null default 'Spécialiste';
alter table public.ai_agent_registry add column if not exists specialty text not null default 'general';
alter table public.ai_agent_registry add column if not exists skills text[] not null default '{}';
alter table public.ai_agent_registry add column if not exists execution_mode text not null default 'CONSULTATIVE';
alter table public.ai_agent_registry add column if not exists supervisor_key text;
alter table public.ai_agent_registry add column if not exists permission_profile text not null default 'ai_specialist_readonly';
alter table public.ai_agent_registry add column if not exists runtime_status text not null default 'CONFIGURED';
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, permission_profile text, runtime_status text
  )
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500
     or coalesce(agent_type,'AI_SPECIALIST') not in ('AI_SPECIALIST','AUTOMATION','HUMAN_REVIEW')
     or char_length(coalesce(job_title,'Spécialiste')) not between 2 and 120
     or char_length(coalesce(specialty,'general')) not between 2 and 80
     or coalesce(cardinality(skills),0)>20
     or coalesce(execution_mode,'CONSULTATIVE') not in ('CONSULTATIVE','DETERMINISTIC','APPROVAL_GATED')
     or (supervisor_key is not null and supervisor_key !~ '^[A-Za-z0-9._:-]{1,100}$')
     or char_length(coalesce(permission_profile,'ai_specialist_readonly')) not between 2 and 80
     or coalesce(runtime_status,'CONFIGURED') not in ('ACTIVE','CONFIGURED','PLANNED','DISABLED');
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(
    owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
    skills,execution_mode,supervisor_key,permission_profile,runtime_status,enabled,updated_at
  )
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),
    coalesce(agent_type,'AI_SPECIALIST'),coalesce(job_title,'Spécialiste'),
    coalesce(specialty,'general'),coalesce(skills,'{}'::text[]),
    coalesce(execution_mode,'CONSULTATIVE'),supervisor_key,
    coalesce(permission_profile,'ai_specialist_readonly'),coalesce(runtime_status,'CONFIGURED'),true,now()
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, permission_profile text, runtime_status text
  )
  on conflict(owner_id,agent_key) do update set
    display_name=excluded.display_name,role_description=excluded.role_description,
    agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
    skills=excluded.skills,execution_mode=excluded.execution_mode,
    supervisor_key=excluded.supervisor_key,permission_profile=excluded.permission_profile,
    runtime_status=excluded.runtime_status,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null or coalesce(c.requires_owner_approval,false);
  if invalid_count>0 then
    raise exception 'unknown or approval-gated permission; use a separate OWNER approval flow' using errcode = '42501';
  end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  runtime_status text not null default 'CONFIGURED' check (runtime_status in ('ACTIVE','CONFIGURED','PLANNED','DISABLED')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;

     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500
     or coalesce(agent_type,'AI_SPECIALIST') not in ('AI_SPECIALIST','AUTOMATION','HUMAN_REVIEW')
     or char_length(coalesce(job_title,'Spécialiste')) not between 2 and 120
     or char_length(coalesce(specialty,'general')) not between 2 and 80
     or coalesce(cardinality(skills),0)>20
     or coalesce(execution_mode,'CONSULTATIVE') not in ('CONSULTATIVE','DETERMINISTIC','APPROVAL_GATED')
     or (supervisor_key is not null and supervisor_key !~ '^[A-Za-z0-9._:-]{1,100}

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
)
     or char_length(coalesce(permission_profile,'ai_specialist_readonly')) not between 2 and 80
     or coalesce(runtime_status,'CONFIGURED') not in ('ACTIVE','CONFIGURED','PLANNED','DISABLED');
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(
    owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
    skills,execution_mode,supervisor_key,permission_profile,runtime_status,enabled,updated_at
  )
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),
    coalesce(agent_type,'AI_SPECIALIST'),coalesce(job_title,'Spécialiste'),
    coalesce(specialty,'general'),coalesce(skills,'{}'::text[]),
    coalesce(execution_mode,'CONSULTATIVE'),supervisor_key,
    coalesce(permission_profile,'ai_specialist_readonly'),coalesce(runtime_status,'CONFIGURED'),true,now()
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, permission_profile text, runtime_status text
  )
  on conflict(owner_id,agent_key) do update set
    display_name=excluded.display_name,role_description=excluded.role_description,
    agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
    skills=excluded.skills,execution_mode=excluded.execution_mode,
    supervisor_key=excluded.supervisor_key,permission_profile=excluded.permission_profile,
    runtime_status=excluded.runtime_status,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;


-- Seed a named, métier-based roster for every existing OWNER account.
-- AI specialists are consultative/read-only. Classic agents are deterministic
-- and receive only the workflow or inspection permissions listed below.
with roster(agent_key,display_name,role_description,agent_type,job_title,specialty,skills,execution_mode,supervisor_key,permission_profile,runtime_status) as (
  values
('deputy-foreman','Contremaître adjoint CASH ZONE','Tu secondes le Contremaître principal, coordonnes le suivi opérationnel, contrôles les livrables et preuves, détectes les blocages et prépares les comptes rendus. Aucun droit de déploiement, dépense, modification de permissions ou écriture en production.','AI_SPECIALIST','Directeur des opérations IA adjoint','coordination des opérations',ARRAY['coordination des agents classiques','suivi de la file de tâches','contrôle des livrables','priorisation opérationnelle','détection des blocages','reporting au Contremaître principal']::text[],'CONSULTATIVE','owner-control-agent','ai_coordinator_readonly','CONFIGURED'),
('owner-control-agent','Contremaître CASH ZONE','Coordonne les spécialistes, transforme les demandes OWNER en plans priorisés, contrôle les preuves, dépendances et critères d''acceptation. Ne s''accorde jamais de permissions, ne dépense rien, ne déploie pas et n''écrit pas en production. L''OWNER ROOT garde l''autorité finale.','AI_SPECIALIST','Directeur général IA et chef de projet','direction',ARRAY['pilotage','priorisation','synthèse','coordination','gestion des risques','validation des preuves']::text[],'CONSULTATIVE','owner-root','ai_coordinator_readonly','CONFIGURED'),
('core-platform','Architecture plateforme','MÉTIER : Directeur technique de plateforme. Architecture logicielle, contrats inter-modules, dépendances, compatibilité. Cartographie l’architecture globale, les contrats entre modules, les dépendances et la compatibilité des versions. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Directeur technique de plateforme','architecture',ARRAY['architecture','conception technique','intégration','revue']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('database-architecture','Architecture PostgreSQL','MÉTIER : Architecte bases de données. PostgreSQL, modélisation, migrations, index, intégrité référentielle. Inspecte schémas, tables, colonnes, contraintes, clés étrangères, index, migrations et dérive entre code et base. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Architecte bases de données','data',ARRAY['postgres','sql','migrations','modélisation']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('security-rls','Sécurité Supabase et RLS','MÉTIER : Responsable sécurité applicative. RLS, IAM, OAuth, secrets, audit, moindre privilège. Inspecte RLS, politiques, grants, fonctions SECURITY DEFINER, privilèges, secrets et limites d’accès. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable sécurité applicative','security',ARRAY['appsec','rls','iam','auth','audit']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('queue-orchestration','Files et orchestration','MÉTIER : Ingénieur orchestration et files de tâches. Files persistantes, leases, retries, idempotence, verrous, supervision. Inspecte les files prioritaires, états, leases, retries, dépendances, idempotence, verrous, checkpoints et tâches multi-agents. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur orchestration et files de tâches','agents',ARRAY['queues','workers','retries','orchestration']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('github-code','GitHub et qualité du code','MÉTIER : Ingénieur Git et qualité du code. Branches, commits, pull requests, revues, conflits, versionnement. Inspecte commits, branches, pull requests, conflits, fichiers racines, dépendances et changements à risque. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Git et qualité du code','engineering',ARRAY['git','github','code-review']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('ci-quality','CI et automatisation','MÉTIER : Ingénieur CI/CD. Pipelines, tests, builds, artefacts, caches, automatisation. Inspecte workflows, statuts CI, matrices, tests, caches, artefacts, permissions et reproductibilité. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur CI/CD','engineering',ARRAY['ci','cd','tests','pipelines']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('documentation-knowledge','Documentation et références','MÉTIER : Responsable documentation technique. Cahier des charges, procédures, schémas, décisions, runbooks. Vérifie que la documentation, les schémas, décisions, runbooks et références suivent le code réel. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable documentation technique','knowledge',ARRAY['documentation','knowledge','runbooks']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('frontend-ux','Interface Web et mobile','MÉTIER : Designer UX et développeur frontend. React, responsive, accessibilité, navigation, performance. Inspecte React, accessibilité, navigation, responsive, performance et cohérence UX. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Designer UX et développeur frontend','product',ARRAY['react','ux','accessibility','css']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('telegram-miniapp','Telegram Mini App','MÉTIER : Ingénieur Telegram Mini App. Bot Telegram, initData, authentification, deep links, web app. Inspecte le bot Telegram, initData, authentification, navigation Mini App et compatibilité navigateur. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Telegram Mini App','product',ARRAY['telegram','oauth','mini-app']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('wallet-accounting','Portefeuilles et comptabilité','MÉTIER : Contrôleur financier et comptable. Grand livre, rapprochement, invariants, idempotence, unités. Vérifie invariants de soldes, écritures immuables, idempotence, rapprochement et séparation des unités. Ne modifie jamais les fonds. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Contrôleur financier et comptable','finance',ARRAY['accounting','ledger','reconciliation']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('rewards-ads','Missions, vidéos et récompenses','MÉTIER : Responsable missions et récompenses. Offerwalls, vidéos, callbacks, validation, anti-fraude récompenses. Inspecte missions, offerwalls, vues publicitaires, preuves, callbacks, anti-fraude et réversibilité des récompenses. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable missions et récompenses','growth',ARRAY['offerwall','ads','rewards']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('referral-growth','Parrainage et commissions','MÉTIER : Responsable parrainage et croissance. Attribution, commissions, revenus bruts, lutte contre abus. Inspecte attribution, commissions, revenus bruts, règles anti-abus et traçabilité des références. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable parrainage et croissance','growth',ARRAY['referrals','attribution','growth']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('poker-compliance','Poker et conformité','MÉTIER : Responsable conformité jeux et poker. KYC, AML, géorestrictions, jeu responsable, partenaires agréés. Inspecte séparation FREE/REAL, géorestrictions, KYC/AML, jeu responsable, prestataires agréés et blocages réglementaires. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable conformité jeux et poker','compliance',ARRAY['compliance','kyc','aml']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('cloudflare-edge','Cloudflare et edge','MÉTIER : Ingénieur Cloudflare et edge. Workers, routes, bindings, observabilité, rollback. Inspecte Workers, routes, bindings, secrets, versions, trafic et stratégies de retour arrière. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Cloudflare et edge','cloud',ARRAY['cloudflare','workers','edge']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('vercel-hosting','Vercel et hébergement','MÉTIER : Ingénieur hébergement et déploiement. Vercel, builds, environnements, variables, releases. Inspecte projets, builds, déploiements, métadonnées Git, variables et environnements. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur hébergement et déploiement','cloud',ARRAY['vercel','hosting','deployment']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('google-cloud-iam','Google Cloud et IAM','MÉTIER : Ingénieur Google Cloud et IAM. IAM, Terraform, WIF, monitoring, sécurité cloud. Inspecte IaC, IAM, Workload Identity Federation, monitoring et moindre privilège à partir des preuves disponibles. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Google Cloud et IAM','cloud',ARRAY['gcp','iam','terraform']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('integrations-api','Intégrations et contrats API','MÉTIER : Ingénieur intégrations et API. Contrats API, webhooks, signatures, retries, secrets. Inspecte fournisseurs, webhooks, schémas API, signatures, retries, limites et gestion des secrets. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur intégrations et API','engineering',ARRAY['api','webhooks','integrations']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('fraud-risk','Anti-fraude et abus','MÉTIER : Analyste risques et anti-fraude. Anomalies, multi-comptes, vélocité, détection d''abus. Inspecte signaux d’abus, comptes multiples, vélocité, anomalies de récompenses et journaux sans profilage sensible. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Analyste risques et anti-fraude','security',ARRAY['fraud','risk','abuse']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('qa-testing','Tests et validation','MÉTIER : Ingénieur QA et validation. Tests E2E, régressions, concurrence, performance, accessibilité. Construit des scénarios de régression, tests de concurrence, sécurité, performance et critères d’acceptation. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur QA et validation','quality',ARRAY['qa','e2e','regression']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('revenue-web-researcher','Agent éclaireur commercial','MÉTIER : Analyste partenariats et revenus. Recherche sourcée, comparaison d''offres, analyse de rentabilité sans engagement. Vérifie des opportunités de rémunération avec des sources publiques explicitement approuvées par OWNER, uniquement pour les idées SHARED. Ne contacte personne, ne dépense rien, ne modifie pas les idées originales et n’accède jamais aux flux PHONE_1 ou PHONE_2. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandation','AI_SPECIALIST','Analyste partenariats et revenus','research',ARRAY['research','partners','revenue']::text[],'CONSULTATIVE','owner-control-agent','ai_specialist_readonly','CONFIGURED'),
('automation','Chef d’orchestre des tâches','Agent classique déterministe, sans modèle IA. Réserve et termine uniquement les tâches de la file via les RPC autorisées. Vérifie les prérequis, les baux et les limites. Ne modifie jamais les soldes, secrets ou paramètres sensibles.','AUTOMATION','Responsable orchestration opérationnelle','agents',ARRAY['dispatch','queue','leases','retries','idempotence','audit']::text[],'DETERMINISTIC','owner-control-agent','workflow_orchestrator','PLANNED'),
('pr-reviewer','Contrôleur de Pull Requests','Agent classique déterministe. Analyse les diffs et résultats CI, publie un rapport de revue dans la PR si le workflow l''autorise. Aucun merge, aucune modification du dépôt et aucun déploiement automatique.','AUTOMATION','Contrôleur qualité des Pull Requests','engineering',ARRAY['diff-review','security-checklist','migration-review','ci-status']::text[],'DETERMINISTIC','automation','pr_review_readonly','ACTIVE'),
('ci-runner','Technicien CI et tests','Agent classique déterministe. Exécute uniquement les workflows CI approuvés et restitue les preuves de build et de tests. Ne publie pas en production et ne modifie pas les données métier.','AUTOMATION','Technicien intégration continue','quality',ARRAY['build','lint','unit-tests','smoke-tests','artifact-validation']::text[],'DETERMINISTIC','automation','ci_readonly','ACTIVE'),
('migration-auditor','Vérificateur de migrations','Agent classique déterministe en lecture seule. Compare les versions, historiques et schémas, détecte les écarts et prépare un plan. Ne lance jamais de migration de production.','AUTOMATION','Auditeur de migrations SQL','data',ARRAY['migration-diff','schema-drift','foreign-keys','rls-check']::text[],'DETERMINISTIC','automation','migration_audit_readonly','CONFIGURED'),
('release-validator','Contrôleur de publication','Agent classique déterministe. Vérifie les artefacts, tests, statut de déploiement et plan de retour arrière. Ne peut pas déclencher ni approuver un déploiement de production.','AUTOMATION','Contrôleur de release et de déploiement','cloud',ARRAY['deployment-status','smoke-test','rollback-plan','release-checklist']::text[],'DETERMINISTIC','automation','release_validation_readonly','ACTIVE'),
('webhook-guardian','Gardien des webhooks partenaires','Agent classique déterministe. Valide les signatures, identifiants, doublons et statuts de callbacks en environnement de test. N''accorde aucun crédit et n''exécute aucun paiement sans contrôle serveur dédié.','AUTOMATION','Contrôleur technique des callbacks partenaires','integrations',ARRAY['signature-validation','idempotency','replay-protection','callback-audit']::text[],'DETERMINISTIC','automation','webhook_validation_readonly','PLANNED'),
('security-sentinel','Sentinelle de sécurité','Agent classique déterministe. Exécute les contrôles de sécurité non destructifs, signale les alertes et propose des correctifs. N''accorde pas de droits, ne lit jamais le contenu des secrets et ne change pas les politiques de production.','AUTOMATION','Scanner de sécurité automatisé','security',ARRAY['dependency-audit','secret-scan','policy-diff','security-advisors']::text[],'DETERMINISTIC','automation','security_scan_readonly','ACTIVE')
)
insert into public.ai_agent_registry(
  owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
  skills,execution_mode,supervisor_key,permission_profile,runtime_status,enabled
)
select p.id,r.agent_key,r.display_name,r.role_description,r.agent_type,r.job_title,r.specialty,
  r.skills,r.execution_mode,r.supervisor_key,r.permission_profile,r.runtime_status,true
from public.profiles p cross join roster r
where p.role='OWNER'
on conflict(owner_id,agent_key) do update set
  display_name=excluded.display_name,role_description=excluded.role_description,
  agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
  skills=excluded.skills,execution_mode=excluded.execution_mode,
  supervisor_key=excluded.supervisor_key,permission_profile=excluded.permission_profile,
  runtime_status=excluded.runtime_status,enabled=true,updated_at=now();

with role_grants(agent_key,permission_code) as (
  values
('deputy-foreman','roles.read'),
('deputy-foreman','audit.read'),
('deputy-foreman','web.search'),
('deputy-foreman','web.fetch'),
('deputy-foreman','files.read'),
('deputy-foreman','tools.catalog.read'),
('deputy-foreman','tools.invoke.read'),
('deputy-foreman','network.allowlisted'),
('deputy-foreman','models.select'),
('deputy-foreman','data.classify'),
('deputy-foreman','memory.read.own'),
('deputy-foreman','memory.write.own'),
('owner-control-agent','roles.read'),
('owner-control-agent','audit.read'),
('owner-control-agent','web.search'),
('owner-control-agent','web.fetch'),
('owner-control-agent','files.read'),
('owner-control-agent','tools.catalog.read'),
('owner-control-agent','tools.invoke.read'),
('owner-control-agent','network.allowlisted'),
('owner-control-agent','models.select'),
('owner-control-agent','data.classify'),
('owner-control-agent','memory.read.own'),
('owner-control-agent','memory.write.own'),
('core-platform','roles.read'),
('core-platform','audit.read'),
('core-platform','web.search'),
('core-platform','web.fetch'),
('core-platform','files.read'),
('core-platform','tools.catalog.read'),
('core-platform','tools.invoke.read'),
('core-platform','network.allowlisted'),
('core-platform','models.select'),
('core-platform','data.classify'),
('core-platform','memory.read.own'),
('core-platform','memory.write.own'),
('database-architecture','roles.read'),
('database-architecture','audit.read'),
('database-architecture','web.search'),
('database-architecture','web.fetch'),
('database-architecture','files.read'),
('database-architecture','tools.catalog.read'),
('database-architecture','tools.invoke.read'),
('database-architecture','network.allowlisted'),
('database-architecture','models.select'),
('database-architecture','data.classify'),
('database-architecture','memory.read.own'),
('database-architecture','memory.write.own'),
('security-rls','roles.read'),
('security-rls','audit.read'),
('security-rls','web.search'),
('security-rls','web.fetch'),
('security-rls','files.read'),
('security-rls','tools.catalog.read'),
('security-rls','tools.invoke.read'),
('security-rls','network.allowlisted'),
('security-rls','models.select'),
('security-rls','data.classify'),
('security-rls','memory.read.own'),
('security-rls','memory.write.own'),
('queue-orchestration','roles.read'),
('queue-orchestration','audit.read'),
('queue-orchestration','web.search'),
('queue-orchestration','web.fetch'),
('queue-orchestration','files.read'),
('queue-orchestration','tools.catalog.read'),
('queue-orchestration','tools.invoke.read'),
('queue-orchestration','network.allowlisted'),
('queue-orchestration','models.select'),
('queue-orchestration','data.classify'),
('queue-orchestration','memory.read.own'),
('queue-orchestration','memory.write.own'),
('github-code','roles.read'),
('github-code','audit.read'),
('github-code','web.search'),
('github-code','web.fetch'),
('github-code','files.read'),
('github-code','tools.catalog.read'),
('github-code','tools.invoke.read'),
('github-code','network.allowlisted'),
('github-code','models.select'),
('github-code','data.classify'),
('github-code','memory.read.own'),
('github-code','memory.write.own'),
('ci-quality','roles.read'),
('ci-quality','audit.read'),
('ci-quality','web.search'),
('ci-quality','web.fetch'),
('ci-quality','files.read'),
('ci-quality','tools.catalog.read'),
('ci-quality','tools.invoke.read'),
('ci-quality','network.allowlisted'),
('ci-quality','models.select'),
('ci-quality','data.classify'),
('ci-quality','memory.read.own'),
('ci-quality','memory.write.own'),
('documentation-knowledge','roles.read'),
('documentation-knowledge','audit.read'),
('documentation-knowledge','web.search'),
('documentation-knowledge','web.fetch'),
('documentation-knowledge','files.read'),
('documentation-knowledge','tools.catalog.read'),
('documentation-knowledge','tools.invoke.read'),
('documentation-knowledge','network.allowlisted'),
('documentation-knowledge','models.select'),
('documentation-knowledge','data.classify'),
('documentation-knowledge','memory.read.own'),
('documentation-knowledge','memory.write.own'),
('frontend-ux','roles.read'),
('frontend-ux','audit.read'),
('frontend-ux','web.search'),
('frontend-ux','web.fetch'),
('frontend-ux','files.read'),
('frontend-ux','tools.catalog.read'),
('frontend-ux','tools.invoke.read'),
('frontend-ux','network.allowlisted'),
('frontend-ux','models.select'),
('frontend-ux','data.classify'),
('frontend-ux','memory.read.own'),
('frontend-ux','memory.write.own'),
('telegram-miniapp','roles.read'),
('telegram-miniapp','audit.read'),
('telegram-miniapp','web.search'),
('telegram-miniapp','web.fetch'),
('telegram-miniapp','files.read'),
('telegram-miniapp','tools.catalog.read'),
('telegram-miniapp','tools.invoke.read'),
('telegram-miniapp','network.allowlisted'),
('telegram-miniapp','models.select'),
('telegram-miniapp','data.classify'),
('telegram-miniapp','memory.read.own'),
('telegram-miniapp','memory.write.own'),
('wallet-accounting','roles.read'),
('wallet-accounting','audit.read'),
('wallet-accounting','web.search'),
('wallet-accounting','web.fetch'),
('wallet-accounting','files.read'),
('wallet-accounting','tools.catalog.read'),
('wallet-accounting','tools.invoke.read'),
('wallet-accounting','network.allowlisted'),
('wallet-accounting','models.select'),
('wallet-accounting','data.classify'),
('wallet-accounting','memory.read.own'),
('wallet-accounting','memory.write.own'),
('rewards-ads','roles.read'),
('rewards-ads','audit.read'),
('rewards-ads','web.search'),
('rewards-ads','web.fetch'),
('rewards-ads','files.read'),
('rewards-ads','tools.catalog.read'),
('rewards-ads','tools.invoke.read'),
('rewards-ads','network.allowlisted'),
('rewards-ads','models.select'),
('rewards-ads','data.classify'),
('rewards-ads','memory.read.own'),
('rewards-ads','memory.write.own'),
('referral-growth','roles.read'),
('referral-growth','audit.read'),
('referral-growth','web.search'),
('referral-growth','web.fetch'),
('referral-growth','files.read'),
('referral-growth','tools.catalog.read'),
('referral-growth','tools.invoke.read'),
('referral-growth','network.allowlisted'),
('referral-growth','models.select'),
('referral-growth','data.classify'),
('referral-growth','memory.read.own'),
('referral-growth','memory.write.own'),
('poker-compliance','roles.read'),
('poker-compliance','audit.read'),
('poker-compliance','web.search'),
('poker-compliance','web.fetch'),
('poker-compliance','files.read'),
('poker-compliance','tools.catalog.read'),
('poker-compliance','tools.invoke.read'),
('poker-compliance','network.allowlisted'),
('poker-compliance','models.select'),
('poker-compliance','data.classify'),
('poker-compliance','memory.read.own'),
('poker-compliance','memory.write.own'),
('cloudflare-edge','roles.read'),
('cloudflare-edge','audit.read'),
('cloudflare-edge','web.search'),
('cloudflare-edge','web.fetch'),
('cloudflare-edge','files.read'),
('cloudflare-edge','tools.catalog.read'),
('cloudflare-edge','tools.invoke.read'),
('cloudflare-edge','network.allowlisted'),
('cloudflare-edge','models.select'),
('cloudflare-edge','data.classify'),
('cloudflare-edge','memory.read.own'),
('cloudflare-edge','memory.write.own'),
('vercel-hosting','roles.read'),
('vercel-hosting','audit.read'),
('vercel-hosting','web.search'),
('vercel-hosting','web.fetch'),
('vercel-hosting','files.read'),
('vercel-hosting','tools.catalog.read'),
('vercel-hosting','tools.invoke.read'),
('vercel-hosting','network.allowlisted'),
('vercel-hosting','models.select'),
('vercel-hosting','data.classify'),
('vercel-hosting','memory.read.own'),
('vercel-hosting','memory.write.own'),
('google-cloud-iam','roles.read'),
('google-cloud-iam','audit.read'),
('google-cloud-iam','web.search'),
('google-cloud-iam','web.fetch'),
('google-cloud-iam','files.read'),
('google-cloud-iam','tools.catalog.read'),
('google-cloud-iam','tools.invoke.read'),
('google-cloud-iam','network.allowlisted'),
('google-cloud-iam','models.select'),
('google-cloud-iam','data.classify'),
('google-cloud-iam','memory.read.own'),
('google-cloud-iam','memory.write.own'),
('integrations-api','roles.read'),
('integrations-api','audit.read'),
('integrations-api','web.search'),
('integrations-api','web.fetch'),
('integrations-api','files.read'),
('integrations-api','tools.catalog.read'),
('integrations-api','tools.invoke.read'),
('integrations-api','network.allowlisted'),
('integrations-api','models.select'),
('integrations-api','data.classify'),
('integrations-api','memory.read.own'),
('integrations-api','memory.write.own'),
('fraud-risk','roles.read'),
('fraud-risk','audit.read'),
('fraud-risk','web.search'),
('fraud-risk','web.fetch'),
('fraud-risk','files.read'),
('fraud-risk','tools.catalog.read'),
('fraud-risk','tools.invoke.read'),
('fraud-risk','network.allowlisted'),
('fraud-risk','models.select'),
('fraud-risk','data.classify'),
('fraud-risk','memory.read.own'),
('fraud-risk','memory.write.own'),
('qa-testing','roles.read'),
('qa-testing','audit.read'),
('qa-testing','web.search'),
('qa-testing','web.fetch'),
('qa-testing','files.read'),
('qa-testing','tools.catalog.read'),
('qa-testing','tools.invoke.read'),
('qa-testing','network.allowlisted'),
('qa-testing','models.select'),
('qa-testing','data.classify'),
('qa-testing','memory.read.own'),
('qa-testing','memory.write.own'),
('revenue-web-researcher','roles.read'),
('revenue-web-researcher','audit.read'),
('revenue-web-researcher','web.search'),
('revenue-web-researcher','web.fetch'),
('revenue-web-researcher','files.read'),
('revenue-web-researcher','tools.catalog.read'),
('revenue-web-researcher','tools.invoke.read'),
('revenue-web-researcher','network.allowlisted'),
('revenue-web-researcher','models.select'),
('revenue-web-researcher','data.classify'),
('revenue-web-researcher','memory.read.own'),
('revenue-web-researcher','memory.write.own'),
('automation','workflow.run'),
('automation','audit.read'),
('automation','tools.catalog.read'),
('automation','tools.invoke.read'),
('automation','memory.read.own'),
('automation','memory.write.own'),
('pr-reviewer','files.read'),
('pr-reviewer','tools.catalog.read'),
('pr-reviewer','tools.invoke.read'),
('pr-reviewer','audit.read'),
('ci-runner','workflow.run'),
('ci-runner','files.read'),
('ci-runner','tools.catalog.read'),
('ci-runner','tools.invoke.read'),
('ci-runner','audit.read'),
('migration-auditor','files.read'),
('migration-auditor','tools.catalog.read'),
('migration-auditor','tools.invoke.read'),
('migration-auditor','audit.read'),
('release-validator','files.read'),
('release-validator','tools.catalog.read'),
('release-validator','tools.invoke.read'),
('release-validator','audit.read'),
('webhook-guardian','tools.catalog.read'),
('webhook-guardian','tools.invoke.read'),
('webhook-guardian','audit.read'),
('security-sentinel','files.read'),
('security-sentinel','tools.catalog.read'),
('security-sentinel','tools.invoke.read'),
('security-sentinel','audit.read')
)
insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
select p.id,a.id,g.permission_code,p.id
from public.profiles p
join public.ai_agent_registry a on a.owner_id=p.id
join role_grants g on g.agent_key=a.agent_key
join public.ai_permission_catalog c on c.code=g.permission_code and c.active
where p.role='OWNER'
on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

-- No agent is granted secret access, unrestricted network, private memory access,
-- arbitrary writes, spending, production deployment, or infrastructure deletion.
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  runtime_status text not null default 'CONFIGURED' check (runtime_status in ('ACTIVE','CONFIGURED','PLANNED','DISABLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, permission_profile text, runtime_status text
  )
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  runtime_status text not null default 'CONFIGURED' check (runtime_status in ('ACTIVE','CONFIGURED','PLANNED','DISABLED')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;

     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500
     or coalesce(agent_type,'AI_SPECIALIST') not in ('AI_SPECIALIST','AUTOMATION','HUMAN_REVIEW')
     or char_length(coalesce(job_title,'Spécialiste')) not between 2 and 120
     or char_length(coalesce(specialty,'general')) not between 2 and 80
     or coalesce(cardinality(skills),0)>20
     or coalesce(execution_mode,'CONSULTATIVE') not in ('CONSULTATIVE','DETERMINISTIC','APPROVAL_GATED')
     or (supervisor_key is not null and supervisor_key !~ '^[A-Za-z0-9._:-]{1,100}

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
)
     or char_length(coalesce(permission_profile,'ai_specialist_readonly')) not between 2 and 80
     or coalesce(runtime_status,'CONFIGURED') not in ('ACTIVE','CONFIGURED','PLANNED','DISABLED');
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(
    owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
    skills,execution_mode,supervisor_key,permission_profile,runtime_status,enabled,updated_at
  )
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),
    coalesce(agent_type,'AI_SPECIALIST'),coalesce(job_title,'Spécialiste'),
    coalesce(specialty,'general'),coalesce(skills,'{}'::text[]),
    coalesce(execution_mode,'CONSULTATIVE'),supervisor_key,
    coalesce(permission_profile,'ai_specialist_readonly'),coalesce(runtime_status,'CONFIGURED'),true,now()
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, permission_profile text, runtime_status text
  )
  on conflict(owner_id,agent_key) do update set
    display_name=excluded.display_name,role_description=excluded.role_description,
    agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
    skills=excluded.skills,execution_mode=excluded.execution_mode,
    supervisor_key=excluded.supervisor_key,permission_profile=excluded.permission_profile,
    runtime_status=excluded.runtime_status,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;
),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id)
);
create table if not exists public.ai_permission_catalog (
  code text primary key check (code ~ '^[a-z][a-z0-9._-]{1,100}$'),
  label text not null,
  risk text not null check (risk in ('low','medium','high','critical')),
  requires_owner_approval boolean not null default false,
  active boolean not null default true
);
insert into public.ai_permission_catalog(code,label,risk,requires_owner_approval) values
('identity.read','Lire les identités et rôles','low',false),
('identity.manage','Créer / modifier des identités d’agents','high',true),
('roles.read','Consulter les rôles et politiques','low',false),
('roles.assign','Attribuer un rôle à un agent','critical',true),
('permissions.request','Demander une permission temporaire','low',false),
('permissions.grant','Accorder ou retirer des permissions','critical',true),
('policy.edit','Modifier les politiques globales','critical',true),
('audit.read','Consulter les journaux d’audit','medium',false),
('memory.read.own','Lire sa mémoire privée','medium',false),
('memory.write.own','Écrire dans sa mémoire privée','medium',false),
('memory.read.shared','Lire la mémoire partagée','high',true),
('memory.write.shared','Écrire dans la mémoire partagée','high',true),
('memory.read.private','Accéder aux mémoires privées d’autrui','critical',true),
('memory.export','Exporter des mémoires / données','high',true),
('memory.delete','Supprimer des mémoires / fichiers','critical',true),
('data.classify','Classifier et étiqueter les données','medium',false),
('web.search','Recherche web','low',false),
('web.fetch','Ouvrir des pages et documents externes','medium',false),
('web.submit','Envoyer des données vers un service externe','critical',true),
('messages.read','Lire les messages connectés','high',true),
('messages.send','Envoyer des messages','critical',true),
('files.read','Lire les fichiers autorisés','medium',false),
('files.write','Créer / modifier des fichiers','high',true),
('files.share','Partager des fichiers','critical',true),
('tools.catalog.read','Voir le catalogue des outils / API','low',false),
('tools.invoke.read','Appeler des outils en lecture seule','medium',false),
('tools.invoke.write','Appeler des outils qui modifient des données','high',true),
('code.run.sandbox','Exécuter du code en bac à sable','high',true),
('code.run.host','Exécuter du code sur l’hôte / production','critical',true),
('network.allowlisted','Accéder aux domaines autorisés','medium',false),
('network.unrestricted','Accès réseau non restreint','critical',true),
('workflow.run','Lancer un workflow approuvé','medium',false),
('workflow.edit','Créer / modifier des workflows','high',true),
('models.select','Choisir parmi les modèles connectés','low',false),
('models.configure','Configurer fournisseurs et modèles','high',true),
('secrets.use.scoped','Utiliser un secret temporaire et limité','high',true),
('secrets.read','Lire une clé secrète en clair','critical',true),
('billing.read','Consulter les coûts et quotas','medium',false),
('billing.spend','Engager des dépenses / crédits','critical',true),
('deploy.preview','Préparer un déploiement de prévisualisation','high',true),
('deploy.production','Déployer en production','critical',true),
('system.restart','Redémarrer un service','critical',true),
('system.delete','Supprimer une ressource d’infrastructure','critical',true)
on conflict(code) do update set label=excluded.label,risk=excluded.risk,requires_owner_approval=excluded.requires_owner_approval,active=true;

create table if not exists public.ai_agent_permission_grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null,
  permission_code text not null references public.ai_permission_catalog(code),
  granted_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique(agent_id, permission_code),
  foreign key(owner_id, agent_id) references public.ai_agent_registry(owner_id,id) on delete cascade
);
create index if not exists ai_agent_registry_owner_idx on public.ai_agent_registry(owner_id, updated_at desc);
create index if not exists ai_agent_permission_grants_owner_idx on public.ai_agent_permission_grants(owner_id, agent_id);

create table if not exists public.ai_permission_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id),
  agent_key text,
  permission_code text,
  event_type text not null check(event_type in ('SYNC','GRANT','REVOKE','DENY','CHECK')),
  outcome text not null check(outcome in ('SUCCESS','DENIED','FAILURE')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_permission_audit_owner_created_idx on public.ai_permission_audit(owner_id, created_at desc);

alter table public.ai_agent_registry enable row level security;
alter table public.ai_permission_catalog enable row level security;
alter table public.ai_agent_permission_grants enable row level security;
alter table public.ai_permission_audit enable row level security;
revoke all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit from public,anon,authenticated;
grant all on public.ai_agent_registry,public.ai_permission_catalog,public.ai_agent_permission_grants,public.ai_permission_audit to service_role;

-- Atomic replacement of the permission snapshot for the supplied agents.
-- Only service_role may execute this RPC; the Edge Function authenticates OWNER + fresh AAL2 first.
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
  agent_count integer;
  grant_count integer;
  invalid_count integer;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_owner_id <> p_actor_user_id then
    raise exception 'owner actor mismatch' using errcode = '42501';
  end if;
  if not exists(select 1 from public.profiles where id=p_owner_id and role='OWNER') then
    raise exception 'OWNER role required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_agents) <> 'array' or jsonb_array_length(p_agents)>100
     or jsonb_typeof(p_grants) <> 'array' or jsonb_array_length(p_grants)>2000 then
    raise exception 'invalid payload size' using errcode = '22023';
  end if;

  select count(*) into invalid_count from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500;
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(owner_id,agent_key,display_name,role_description,enabled,updated_at)
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),true,now()
  from jsonb_to_recordset(p_agents) as x(agent_key text, display_name text, role_description text)
  on conflict(owner_id,agent_key) do update set display_name=excluded.display_name,
    role_description=excluded.role_description,enabled=true,updated_at=now();

  delete from public.ai_agent_permission_grants g
  using public.ai_agent_registry a
  where g.agent_id=a.id and g.owner_id=p_owner_id
    and a.owner_id=p_owner_id
    and a.agent_key in (select agent_key from jsonb_to_recordset(p_agents) as x(agent_key text));

  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  left join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  left join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  where a.id is null or c.code is null;
  if invalid_count>0 then raise exception 'unknown agent or permission code' using errcode = '22023'; end if;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id,a.id,x.permission_code,p_actor_user_id
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  join public.ai_permission_catalog c on c.code=x.permission_code and c.active
  on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

  insert into public.ai_permission_audit(owner_id,actor_user_id,event_type,outcome,details)
  values(p_owner_id,p_actor_user_id,'SYNC','SUCCESS',
    jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants)));

  return jsonb_build_object('agents',jsonb_array_length(p_agents),'grants',jsonb_array_length(p_grants),'saved',true);
end;
$$;
revoke all on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.owner_sync_ai_agent_permissions(uuid,uuid,jsonb,jsonb) to service_role;


-- Server-side authorization primitive for agent runtimes.
-- Runtime code must call this RPC before every tool/API/data operation.
create or replace function public.owner_can_agent_perform(
  p_owner_id uuid,
  p_agent_key text,
  p_permission_code text
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  allowed boolean := false;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or coalesce(p_agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(p_permission_code,'') !~ '^[a-z][a-z0-9._-]{1,100}$' then
    return false;
  end if;
  select exists(
    select 1
    from public.ai_agent_registry a
    join public.ai_agent_permission_grants g on g.agent_id=a.id and g.owner_id=a.owner_id
    join public.ai_permission_catalog c on c.code=g.permission_code and c.active
    where a.owner_id=p_owner_id and a.agent_key=p_agent_key and a.enabled
      and g.permission_code=p_permission_code
  ) into allowed;
  insert into public.ai_permission_audit(owner_id,actor_user_id,agent_key,permission_code,event_type,outcome)
  select p_owner_id,p_owner_id,p_agent_key,p_permission_code,'CHECK',
    case when allowed then 'SUCCESS' else 'DENIED' end
  where exists(select 1 from public.profiles where id=p_owner_id and role='OWNER');
  return allowed;
end;
$$;
revoke all on function public.owner_can_agent_perform(uuid,text,text) from public,anon,authenticated;
grant execute on function public.owner_can_agent_perform(uuid,text,text) to service_role;


-- Seed a named, métier-based roster for every existing OWNER account.
-- AI specialists are consultative/read-only. Classic agents are deterministic
-- and receive only the workflow or inspection permissions listed below.
with roster(agent_key,display_name,role_description,agent_type,job_title,specialty,skills,execution_mode,supervisor_key,permission_profile,runtime_status) as (
  values
('core-platform','Architecture plateforme','MÉTIER : Directeur technique de plateforme. Architecture logicielle, contrats inter-modules, dépendances, compatibilité. Cartographie l’architecture globale, les contrats entre modules, les dépendances et la compatibilité des versions. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Directeur technique de plateforme','architecture',ARRAY['architecture','conception technique','intégration','revue']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('database-architecture','Architecture PostgreSQL','MÉTIER : Architecte bases de données. PostgreSQL, modélisation, migrations, index, intégrité référentielle. Inspecte schémas, tables, colonnes, contraintes, clés étrangères, index, migrations et dérive entre code et base. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Architecte bases de données','data',ARRAY['postgres','sql','migrations','modélisation']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('security-rls','Sécurité Supabase et RLS','MÉTIER : Responsable sécurité applicative. RLS, IAM, OAuth, secrets, audit, moindre privilège. Inspecte RLS, politiques, grants, fonctions SECURITY DEFINER, privilèges, secrets et limites d’accès. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable sécurité applicative','security',ARRAY['appsec','rls','iam','auth','audit']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('queue-orchestration','Files et orchestration','MÉTIER : Ingénieur orchestration et files de tâches. Files persistantes, leases, retries, idempotence, verrous, supervision. Inspecte les files prioritaires, états, leases, retries, dépendances, idempotence, verrous, checkpoints et tâches multi-agents. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur orchestration et files de tâches','agents',ARRAY['queues','workers','retries','orchestration']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('github-code','GitHub et qualité du code','MÉTIER : Ingénieur Git et qualité du code. Branches, commits, pull requests, revues, conflits, versionnement. Inspecte commits, branches, pull requests, conflits, fichiers racines, dépendances et changements à risque. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Git et qualité du code','engineering',ARRAY['git','github','code-review']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('ci-quality','CI et automatisation','MÉTIER : Ingénieur CI/CD. Pipelines, tests, builds, artefacts, caches, automatisation. Inspecte workflows, statuts CI, matrices, tests, caches, artefacts, permissions et reproductibilité. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur CI/CD','engineering',ARRAY['ci','cd','tests','pipelines']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('documentation-knowledge','Documentation et références','MÉTIER : Responsable documentation technique. Cahier des charges, procédures, schémas, décisions, runbooks. Vérifie que la documentation, les schémas, décisions, runbooks et références suivent le code réel. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable documentation technique','knowledge',ARRAY['documentation','knowledge','runbooks']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('frontend-ux','Interface Web et mobile','MÉTIER : Designer UX et développeur frontend. React, responsive, accessibilité, navigation, performance. Inspecte React, accessibilité, navigation, responsive, performance et cohérence UX. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Designer UX et développeur frontend','product',ARRAY['react','ux','accessibility','css']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('telegram-miniapp','Telegram Mini App','MÉTIER : Ingénieur Telegram Mini App. Bot Telegram, initData, authentification, deep links, web app. Inspecte le bot Telegram, initData, authentification, navigation Mini App et compatibilité navigateur. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Telegram Mini App','product',ARRAY['telegram','oauth','mini-app']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('wallet-accounting','Portefeuilles et comptabilité','MÉTIER : Contrôleur financier et comptable. Grand livre, rapprochement, invariants, idempotence, unités. Vérifie invariants de soldes, écritures immuables, idempotence, rapprochement et séparation des unités. Ne modifie jamais les fonds. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Contrôleur financier et comptable','finance',ARRAY['accounting','ledger','reconciliation']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('rewards-ads','Missions, vidéos et récompenses','MÉTIER : Responsable missions et récompenses. Offerwalls, vidéos, callbacks, validation, anti-fraude récompenses. Inspecte missions, offerwalls, vues publicitaires, preuves, callbacks, anti-fraude et réversibilité des récompenses. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable missions et récompenses','growth',ARRAY['offerwall','ads','rewards']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('referral-growth','Parrainage et commissions','MÉTIER : Responsable parrainage et croissance. Attribution, commissions, revenus bruts, lutte contre abus. Inspecte attribution, commissions, revenus bruts, règles anti-abus et traçabilité des références. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable parrainage et croissance','growth',ARRAY['referrals','attribution','growth']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('poker-compliance','Poker et conformité','MÉTIER : Responsable conformité jeux et poker. KYC, AML, géorestrictions, jeu responsable, partenaires agréés. Inspecte séparation FREE/REAL, géorestrictions, KYC/AML, jeu responsable, prestataires agréés et blocages réglementaires. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable conformité jeux et poker','compliance',ARRAY['compliance','kyc','aml']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('cloudflare-edge','Cloudflare et edge','MÉTIER : Ingénieur Cloudflare et edge. Workers, routes, bindings, observabilité, rollback. Inspecte Workers, routes, bindings, secrets, versions, trafic et stratégies de retour arrière. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Cloudflare et edge','cloud',ARRAY['cloudflare','workers','edge']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('vercel-hosting','Vercel et hébergement','MÉTIER : Ingénieur hébergement et déploiement. Vercel, builds, environnements, variables, releases. Inspecte projets, builds, déploiements, métadonnées Git, variables et environnements. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur hébergement et déploiement','cloud',ARRAY['vercel','hosting','deployment']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('google-cloud-iam','Google Cloud et IAM','MÉTIER : Ingénieur Google Cloud et IAM. IAM, Terraform, WIF, monitoring, sécurité cloud. Inspecte IaC, IAM, Workload Identity Federation, monitoring et moindre privilège à partir des preuves disponibles. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Google Cloud et IAM','cloud',ARRAY['gcp','iam','terraform']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('integrations-api','Intégrations et contrats API','MÉTIER : Ingénieur intégrations et API. Contrats API, webhooks, signatures, retries, secrets. Inspecte fournisseurs, webhooks, schémas API, signatures, retries, limites et gestion des secrets. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur intégrations et API','engineering',ARRAY['api','webhooks','integrations']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('fraud-risk','Anti-fraude et abus','MÉTIER : Analyste risques et anti-fraude. Anomalies, multi-comptes, vélocité, détection d''abus. Inspecte signaux d’abus, comptes multiples, vélocité, anomalies de récompenses et journaux sans profilage sensible. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Analyste risques et anti-fraude','security',ARRAY['fraud','risk','abuse']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('qa-testing','Tests et validation','MÉTIER : Ingénieur QA et validation. Tests E2E, régressions, concurrence, performance, accessibilité. Construit des scénarios de régression, tests de concurrence, sécurité, performance et critères d’acceptation. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur QA et validation','quality',ARRAY['qa','e2e','regression']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('revenue-web-researcher','Agent éclaireur commercial','MÉTIER : Analyste partenariats et revenus. Recherche sourcée, comparaison d''offres, analyse de rentabilité sans engagement. Vérifie des opportunités de rémunération avec des sources publiques explicitement approuvées par OWNER, uniquement pour les idées SHARED. Ne contacte personne, ne dépense rien, ne modifie pas les idées originales et n’accède jamais aux flux PHONE_1 ou PHONE_2. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandation','AI_SPECIALIST','Analyste partenariats et revenus','research',ARRAY['research','partners','revenue']::text[],'CONSULTATIVE','automation','ai_specialist_readonly','CONFIGURED'),
('automation','Chef d’orchestre des tâches','Agent classique déterministe, sans modèle IA. Réserve et termine uniquement les tâches de la file via les RPC autorisées. Vérifie les prérequis, les baux et les limites. Ne modifie jamais les soldes, secrets ou paramètres sensibles.','AUTOMATION','Responsable orchestration opérationnelle','agents',ARRAY['dispatch','queue','leases','retries','idempotence','audit']::text[],'DETERMINISTIC',null,'workflow_orchestrator','PLANNED'),
('pr-reviewer','Contrôleur de Pull Requests','Agent classique déterministe. Analyse les diffs et résultats CI, publie un rapport de revue dans la PR si le workflow l''autorise. Aucun merge, aucune modification du dépôt et aucun déploiement automatique.','AUTOMATION','Contrôleur qualité des Pull Requests','engineering',ARRAY['diff-review','security-checklist','migration-review','ci-status']::text[],'DETERMINISTIC','automation','pr_review_readonly','ACTIVE'),
('ci-runner','Technicien CI et tests','Agent classique déterministe. Exécute uniquement les workflows CI approuvés et restitue les preuves de build et de tests. Ne publie pas en production et ne modifie pas les données métier.','AUTOMATION','Technicien intégration continue','quality',ARRAY['build','lint','unit-tests','smoke-tests','artifact-validation']::text[],'DETERMINISTIC','automation','ci_readonly','ACTIVE'),
('migration-auditor','Vérificateur de migrations','Agent classique déterministe en lecture seule. Compare les versions, historiques et schémas, détecte les écarts et prépare un plan. Ne lance jamais de migration de production.','AUTOMATION','Auditeur de migrations SQL','data',ARRAY['migration-diff','schema-drift','foreign-keys','rls-check']::text[],'DETERMINISTIC','automation','migration_audit_readonly','CONFIGURED'),
('release-validator','Contrôleur de publication','Agent classique déterministe. Vérifie les artefacts, tests, statut de déploiement et plan de retour arrière. Ne peut pas déclencher ni approuver un déploiement de production.','AUTOMATION','Contrôleur de release et de déploiement','cloud',ARRAY['deployment-status','smoke-test','rollback-plan','release-checklist']::text[],'DETERMINISTIC','automation','release_validation_readonly','ACTIVE'),
('webhook-guardian','Gardien des webhooks partenaires','Agent classique déterministe. Valide les signatures, identifiants, doublons et statuts de callbacks en environnement de test. N''accorde aucun crédit et n''exécute aucun paiement sans contrôle serveur dédié.','AUTOMATION','Contrôleur technique des callbacks partenaires','integrations',ARRAY['signature-validation','idempotency','replay-protection','callback-audit']::text[],'DETERMINISTIC','automation','webhook_validation_readonly','PLANNED'),
('security-sentinel','Sentinelle de sécurité','Agent classique déterministe. Exécute les contrôles de sécurité non destructifs, signale les alertes et propose des correctifs. N''accorde pas de droits, ne lit jamais le contenu des secrets et ne change pas les politiques de production.','AUTOMATION','Scanner de sécurité automatisé','security',ARRAY['dependency-audit','secret-scan','policy-diff','security-advisors']::text[],'DETERMINISTIC','automation','security_scan_readonly','ACTIVE')
)
insert into public.ai_agent_registry(
  owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
  skills,execution_mode,supervisor_key,permission_profile,runtime_status,enabled
)
select p.id,r.agent_key,r.display_name,r.role_description,r.agent_type,r.job_title,r.specialty,
  r.skills,r.execution_mode,r.supervisor_key,r.permission_profile,r.runtime_status,true
from public.profiles p cross join roster r
where p.role='OWNER'
on conflict(owner_id,agent_key) do update set
  display_name=excluded.display_name,role_description=excluded.role_description,
  agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
  skills=excluded.skills,execution_mode=excluded.execution_mode,
  supervisor_key=excluded.supervisor_key,permission_profile=excluded.permission_profile,
  runtime_status=excluded.runtime_status,enabled=true,updated_at=now();

with role_grants(agent_key,permission_code) as (
  values
('core-platform','roles.read'),
('core-platform','audit.read'),
('core-platform','web.search'),
('core-platform','web.fetch'),
('core-platform','files.read'),
('core-platform','tools.catalog.read'),
('core-platform','tools.invoke.read'),
('core-platform','network.allowlisted'),
('core-platform','models.select'),
('core-platform','data.classify'),
('core-platform','memory.read.own'),
('core-platform','memory.write.own'),
('database-architecture','roles.read'),
('database-architecture','audit.read'),
('database-architecture','web.search'),
('database-architecture','web.fetch'),
('database-architecture','files.read'),
('database-architecture','tools.catalog.read'),
('database-architecture','tools.invoke.read'),
('database-architecture','network.allowlisted'),
('database-architecture','models.select'),
('database-architecture','data.classify'),
('database-architecture','memory.read.own'),
('database-architecture','memory.write.own'),
('security-rls','roles.read'),
('security-rls','audit.read'),
('security-rls','web.search'),
('security-rls','web.fetch'),
('security-rls','files.read'),
('security-rls','tools.catalog.read'),
('security-rls','tools.invoke.read'),
('security-rls','network.allowlisted'),
('security-rls','models.select'),
('security-rls','data.classify'),
('security-rls','memory.read.own'),
('security-rls','memory.write.own'),
('queue-orchestration','roles.read'),
('queue-orchestration','audit.read'),
('queue-orchestration','web.search'),
('queue-orchestration','web.fetch'),
('queue-orchestration','files.read'),
('queue-orchestration','tools.catalog.read'),
('queue-orchestration','tools.invoke.read'),
('queue-orchestration','network.allowlisted'),
('queue-orchestration','models.select'),
('queue-orchestration','data.classify'),
('queue-orchestration','memory.read.own'),
('queue-orchestration','memory.write.own'),
('github-code','roles.read'),
('github-code','audit.read'),
('github-code','web.search'),
('github-code','web.fetch'),
('github-code','files.read'),
('github-code','tools.catalog.read'),
('github-code','tools.invoke.read'),
('github-code','network.allowlisted'),
('github-code','models.select'),
('github-code','data.classify'),
('github-code','memory.read.own'),
('github-code','memory.write.own'),
('ci-quality','roles.read'),
('ci-quality','audit.read'),
('ci-quality','web.search'),
('ci-quality','web.fetch'),
('ci-quality','files.read'),
('ci-quality','tools.catalog.read'),
('ci-quality','tools.invoke.read'),
('ci-quality','network.allowlisted'),
('ci-quality','models.select'),
('ci-quality','data.classify'),
('ci-quality','memory.read.own'),
('ci-quality','memory.write.own'),
('documentation-knowledge','roles.read'),
('documentation-knowledge','audit.read'),
('documentation-knowledge','web.search'),
('documentation-knowledge','web.fetch'),
('documentation-knowledge','files.read'),
('documentation-knowledge','tools.catalog.read'),
('documentation-knowledge','tools.invoke.read'),
('documentation-knowledge','network.allowlisted'),
('documentation-knowledge','models.select'),
('documentation-knowledge','data.classify'),
('documentation-knowledge','memory.read.own'),
('documentation-knowledge','memory.write.own'),
('frontend-ux','roles.read'),
('frontend-ux','audit.read'),
('frontend-ux','web.search'),
('frontend-ux','web.fetch'),
('frontend-ux','files.read'),
('frontend-ux','tools.catalog.read'),
('frontend-ux','tools.invoke.read'),
('frontend-ux','network.allowlisted'),
('frontend-ux','models.select'),
('frontend-ux','data.classify'),
('frontend-ux','memory.read.own'),
('frontend-ux','memory.write.own'),
('telegram-miniapp','roles.read'),
('telegram-miniapp','audit.read'),
('telegram-miniapp','web.search'),
('telegram-miniapp','web.fetch'),
('telegram-miniapp','files.read'),
('telegram-miniapp','tools.catalog.read'),
('telegram-miniapp','tools.invoke.read'),
('telegram-miniapp','network.allowlisted'),
('telegram-miniapp','models.select'),
('telegram-miniapp','data.classify'),
('telegram-miniapp','memory.read.own'),
('telegram-miniapp','memory.write.own'),
('wallet-accounting','roles.read'),
('wallet-accounting','audit.read'),
('wallet-accounting','web.search'),
('wallet-accounting','web.fetch'),
('wallet-accounting','files.read'),
('wallet-accounting','tools.catalog.read'),
('wallet-accounting','tools.invoke.read'),
('wallet-accounting','network.allowlisted'),
('wallet-accounting','models.select'),
('wallet-accounting','data.classify'),
('wallet-accounting','memory.read.own'),
('wallet-accounting','memory.write.own'),
('rewards-ads','roles.read'),
('rewards-ads','audit.read'),
('rewards-ads','web.search'),
('rewards-ads','web.fetch'),
('rewards-ads','files.read'),
('rewards-ads','tools.catalog.read'),
('rewards-ads','tools.invoke.read'),
('rewards-ads','network.allowlisted'),
('rewards-ads','models.select'),
('rewards-ads','data.classify'),
('rewards-ads','memory.read.own'),
('rewards-ads','memory.write.own'),
('referral-growth','roles.read'),
('referral-growth','audit.read'),
('referral-growth','web.search'),
('referral-growth','web.fetch'),
('referral-growth','files.read'),
('referral-growth','tools.catalog.read'),
('referral-growth','tools.invoke.read'),
('referral-growth','network.allowlisted'),
('referral-growth','models.select'),
('referral-growth','data.classify'),
('referral-growth','memory.read.own'),
('referral-growth','memory.write.own'),
('poker-compliance','roles.read'),
('poker-compliance','audit.read'),
('poker-compliance','web.search'),
('poker-compliance','web.fetch'),
('poker-compliance','files.read'),
('poker-compliance','tools.catalog.read'),
('poker-compliance','tools.invoke.read'),
('poker-compliance','network.allowlisted'),
('poker-compliance','models.select'),
('poker-compliance','data.classify'),
('poker-compliance','memory.read.own'),
('poker-compliance','memory.write.own'),
('cloudflare-edge','roles.read'),
('cloudflare-edge','audit.read'),
('cloudflare-edge','web.search'),
('cloudflare-edge','web.fetch'),
('cloudflare-edge','files.read'),
('cloudflare-edge','tools.catalog.read'),
('cloudflare-edge','tools.invoke.read'),
('cloudflare-edge','network.allowlisted'),
('cloudflare-edge','models.select'),
('cloudflare-edge','data.classify'),
('cloudflare-edge','memory.read.own'),
('cloudflare-edge','memory.write.own'),
('vercel-hosting','roles.read'),
('vercel-hosting','audit.read'),
('vercel-hosting','web.search'),
('vercel-hosting','web.fetch'),
('vercel-hosting','files.read'),
('vercel-hosting','tools.catalog.read'),
('vercel-hosting','tools.invoke.read'),
('vercel-hosting','network.allowlisted'),
('vercel-hosting','models.select'),
('vercel-hosting','data.classify'),
('vercel-hosting','memory.read.own'),
('vercel-hosting','memory.write.own'),
('google-cloud-iam','roles.read'),
('google-cloud-iam','audit.read'),
('google-cloud-iam','web.search'),
('google-cloud-iam','web.fetch'),
('google-cloud-iam','files.read'),
('google-cloud-iam','tools.catalog.read'),
('google-cloud-iam','tools.invoke.read'),
('google-cloud-iam','network.allowlisted'),
('google-cloud-iam','models.select'),
('google-cloud-iam','data.classify'),
('google-cloud-iam','memory.read.own'),
('google-cloud-iam','memory.write.own'),
('integrations-api','roles.read'),
('integrations-api','audit.read'),
('integrations-api','web.search'),
('integrations-api','web.fetch'),
('integrations-api','files.read'),
('integrations-api','tools.catalog.read'),
('integrations-api','tools.invoke.read'),
('integrations-api','network.allowlisted'),
('integrations-api','models.select'),
('integrations-api','data.classify'),
('integrations-api','memory.read.own'),
('integrations-api','memory.write.own'),
('fraud-risk','roles.read'),
('fraud-risk','audit.read'),
('fraud-risk','web.search'),
('fraud-risk','web.fetch'),
('fraud-risk','files.read'),
('fraud-risk','tools.catalog.read'),
('fraud-risk','tools.invoke.read'),
('fraud-risk','network.allowlisted'),
('fraud-risk','models.select'),
('fraud-risk','data.classify'),
('fraud-risk','memory.read.own'),
('fraud-risk','memory.write.own'),
('qa-testing','roles.read'),
('qa-testing','audit.read'),
('qa-testing','web.search'),
('qa-testing','web.fetch'),
('qa-testing','files.read'),
('qa-testing','tools.catalog.read'),
('qa-testing','tools.invoke.read'),
('qa-testing','network.allowlisted'),
('qa-testing','models.select'),
('qa-testing','data.classify'),
('qa-testing','memory.read.own'),
('qa-testing','memory.write.own'),
('revenue-web-researcher','roles.read'),
('revenue-web-researcher','audit.read'),
('revenue-web-researcher','web.search'),
('revenue-web-researcher','web.fetch'),
('revenue-web-researcher','files.read'),
('revenue-web-researcher','tools.catalog.read'),
('revenue-web-researcher','tools.invoke.read'),
('revenue-web-researcher','network.allowlisted'),
('revenue-web-researcher','models.select'),
('revenue-web-researcher','data.classify'),
('revenue-web-researcher','memory.read.own'),
('revenue-web-researcher','memory.write.own'),
('automation','workflow.run'),
('automation','audit.read'),
('automation','tools.catalog.read'),
('automation','tools.invoke.read'),
('automation','memory.read.own'),
('automation','memory.write.own'),
('pr-reviewer','files.read'),
('pr-reviewer','tools.catalog.read'),
('pr-reviewer','tools.invoke.read'),
('pr-reviewer','audit.read'),
('ci-runner','workflow.run'),
('ci-runner','files.read'),
('ci-runner','tools.catalog.read'),
('ci-runner','tools.invoke.read'),
('ci-runner','audit.read'),
('migration-auditor','files.read'),
('migration-auditor','tools.catalog.read'),
('migration-auditor','tools.invoke.read'),
('migration-auditor','audit.read'),
('release-validator','files.read'),
('release-validator','tools.catalog.read'),
('release-validator','tools.invoke.read'),
('release-validator','audit.read'),
('webhook-guardian','tools.catalog.read'),
('webhook-guardian','tools.invoke.read'),
('webhook-guardian','audit.read'),
('security-sentinel','files.read'),
('security-sentinel','tools.catalog.read'),
('security-sentinel','tools.invoke.read'),
('security-sentinel','audit.read')
)
insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
select p.id,a.id,g.permission_code,p.id
from public.profiles p
join public.ai_agent_registry a on a.owner_id=p.id
join role_grants g on g.agent_key=a.agent_key
join public.ai_permission_catalog c on c.code=g.permission_code and c.active
where p.role='OWNER'
on conflict(agent_id,permission_code) do update set granted_by=excluded.granted_by;

-- No agent is granted secret access, unrestricted network, private memory access,
-- arbitrary writes, spending, production deployment, or infrastructure deletion.

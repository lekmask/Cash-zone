-- CASH ZONE AI governance: server-owned agent registry and permission grants.
-- Browser clients receive no direct table access; Edge Functions mediate all writes.
create table if not exists public.ai_agent_registry (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  agent_key text not null check (agent_key ~ '^[A-Za-z0-9._:-]{1,100}$'),
  display_name text not null check (char_length(display_name) between 1 and 120),
  role_description text not null default '' check (char_length(role_description) <= 500),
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

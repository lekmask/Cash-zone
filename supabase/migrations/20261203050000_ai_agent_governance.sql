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
  assistant_of text check (assistant_of is null or assistant_of ~ '^[A-Za-z0-9._:-]{1,100}$'),
  permission_profile text not null default 'ai_specialist_readonly' check (char_length(permission_profile) between 2 and 80),
  runtime_status text not null default 'CONFIGURED' check (runtime_status in ('ACTIVE','CONFIGURED','PLANNED','DISABLED')),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, agent_key),
  unique(owner_id, id),
  constraint ai_agent_registry_assistant_of_fkey foreign key(owner_id, assistant_of) references public.ai_agent_registry(owner_id, agent_key) deferrable initially deferred
);

alter table public.ai_agent_registry add column if not exists agent_type text not null default 'AI_SPECIALIST';
alter table public.ai_agent_registry add column if not exists job_title text not null default 'Spécialiste';
alter table public.ai_agent_registry add column if not exists specialty text not null default 'general';
alter table public.ai_agent_registry add column if not exists skills text[] not null default '{}';
alter table public.ai_agent_registry add column if not exists execution_mode text not null default 'CONSULTATIVE';
alter table public.ai_agent_registry add column if not exists supervisor_key text;
alter table public.ai_agent_registry add column if not exists assistant_of text;
alter table public.ai_agent_registry add column if not exists permission_profile text not null default 'ai_specialist_readonly';
alter table public.ai_agent_registry add column if not exists runtime_status text not null default 'CONFIGURED';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='ai_agent_registry_assistant_of_fkey') THEN
    ALTER TABLE public.ai_agent_registry
      ADD CONSTRAINT ai_agent_registry_assistant_of_fkey
      FOREIGN KEY(owner_id, assistant_of)
      REFERENCES public.ai_agent_registry(owner_id, agent_key)
      DEFERRABLE INITIALLY DEFERRED;
  END IF;
END;
$$;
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
    supervisor_key text, assistant_of text, permission_profile text, runtime_status text
  )
  where coalesce(agent_key,'') !~ '^[A-Za-z0-9._:-]{1,100}$'
     or coalesce(display_name,'') = '' or char_length(display_name)>120
     or char_length(coalesce(role_description,''))>500
     or coalesce(agent_type,'AI_SPECIALIST') not in ('AI_SPECIALIST','AUTOMATION','HUMAN_REVIEW')
     or (coalesce(agent_type,'AI_SPECIALIST')='AI_SPECIALIST' and coalesce(execution_mode,'CONSULTATIVE')<>'CONSULTATIVE')
     or (coalesce(agent_type,'AI_SPECIALIST')='AUTOMATION' and coalesce(execution_mode,'DETERMINISTIC')<>'DETERMINISTIC')
     or (coalesce(agent_type,'AI_SPECIALIST')='HUMAN_REVIEW' and coalesce(execution_mode,'APPROVAL_GATED') not in ('APPROVAL_GATED','CONSULTATIVE'))
     or char_length(coalesce(job_title,'Spécialiste')) not between 2 and 120
     or char_length(coalesce(specialty,'general')) not between 2 and 80
     or coalesce(cardinality(skills),0)>20
     or coalesce(execution_mode,'CONSULTATIVE') not in ('CONSULTATIVE','DETERMINISTIC','APPROVAL_GATED')
     or (supervisor_key is not null and supervisor_key !~ '^[A-Za-z0-9._:-]{1,100}$')
     or (assistant_of is not null and assistant_of !~ '^[A-Za-z0-9._:-]{1,100}$')
     or char_length(coalesce(permission_profile,'ai_specialist_readonly')) not between 2 and 80
     or coalesce(runtime_status,'CONFIGURED') not in ('ACTIVE','CONFIGURED','PLANNED','DISABLED');
  if invalid_count>0 then raise exception 'invalid agent record' using errcode = '22023'; end if;

  insert into public.ai_agent_registry(
    owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
    skills,execution_mode,supervisor_key,assistant_of,permission_profile,runtime_status,enabled,updated_at
  )
  select p_owner_id,agent_key,display_name,coalesce(role_description,''),
    coalesce(agent_type,'AI_SPECIALIST'),coalesce(job_title,'Spécialiste'),
    coalesce(specialty,'general'),coalesce(skills,'{}'::text[]),
    coalesce(execution_mode,'CONSULTATIVE'),supervisor_key,assistant_of,
    coalesce(permission_profile,'ai_specialist_readonly'),coalesce(runtime_status,'CONFIGURED'),true,now()
  from jsonb_to_recordset(p_agents) as x(
    agent_key text, display_name text, role_description text, agent_type text,
    job_title text, specialty text, skills text[], execution_mode text,
    supervisor_key text, assistant_of text, permission_profile text, runtime_status text
  )
  on conflict(owner_id,agent_key) do update set
    display_name=excluded.display_name,role_description=excluded.role_description,
    agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
    skills=excluded.skills,execution_mode=excluded.execution_mode,
    supervisor_key=excluded.supervisor_key,assistant_of=excluded.assistant_of,
    permission_profile=excluded.permission_profile,runtime_status=excluded.runtime_status,
    enabled=true,updated_at=now();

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

  -- Permissions are allowlisted per métier, not merely per broad agent class.
  -- AI roles remain consultative; classic runners receive only their own task scope.
  select count(*) into invalid_count
  from jsonb_to_recordset(p_grants) as x(agent_key text, permission_code text)
  join public.ai_agent_registry a on a.owner_id=p_owner_id and a.agent_key=x.agent_key
  where not case
    when a.agent_type='AI_SPECIALIST' then x.permission_code in (
      'roles.read','audit.read','web.search','web.fetch','files.read',
      'tools.catalog.read','tools.invoke.read','network.allowlisted',
      'models.select','data.classify','memory.read.own','memory.write.own'
    )
    when a.agent_type='AUTOMATION' and a.agent_key='automation' then x.permission_code in (
      'workflow.run','audit.read','tools.catalog.read','tools.invoke.read',
      'memory.read.own','memory.write.own'
    )
    when a.agent_type='AUTOMATION' and a.agent_key='pr-reviewer' then x.permission_code in (
      'files.read','tools.catalog.read','tools.invoke.read','audit.read'
    )
    when a.agent_type='AUTOMATION' and a.agent_key='ci-runner' then x.permission_code in (
      'workflow.run','files.read','tools.catalog.read','tools.invoke.read','audit.read'
    )
    when a.agent_type='AUTOMATION' and a.agent_key in ('migration-auditor','release-validator') then x.permission_code in (
      'files.read','tools.catalog.read','tools.invoke.read','audit.read'
    )
    when a.agent_type='AUTOMATION' and a.agent_key='webhook-guardian' then x.permission_code in (
      'tools.catalog.read','tools.invoke.read','audit.read'
    )
    when a.agent_type='AUTOMATION' and a.agent_key='security-sentinel' then x.permission_code in (
      'files.read','tools.catalog.read','tools.invoke.read','audit.read'
    )
    when a.agent_type='HUMAN_REVIEW' then x.permission_code in (
      'roles.read','audit.read','files.read','tools.catalog.read','tools.invoke.read','data.classify'
    )
    else false
  end;
  if invalid_count>0 then
    raise exception 'permission is incompatible with agent métier or execution mode' using errcode = '42501';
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
      and a.runtime_status <> 'DISABLED'
      and (p_permission_code <> 'workflow.run' or a.runtime_status='ACTIVE')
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
-- 56 roles: 1 principal foreman, 1 deputy foreman, 20 primary AI specialists,
-- 27 dedicated AI assistants and 7 deterministic classic agents.
-- The main and deputy foremen, specialists and their adjoints are consultative/read-only.
-- Classic agents are deterministic and receive only their job-specific permissions.
with roster(agent_key,display_name,role_description,agent_type,job_title,specialty,skills,execution_mode,supervisor_key,assistant_of,permission_profile,runtime_status) as (
  values
('owner-control-agent','Contremaître CASH ZONE','Coordonne les spécialistes, transforme les demandes OWNER en plans priorisés, contrôle les preuves, dépendances et critères d''acceptation. Ne s''accorde jamais de permissions, ne dépense rien, ne déploie pas et n''écrit pas en production. L''OWNER ROOT garde l''autorité finale.','AI_SPECIALIST','Directeur général IA et chef de projet','direction',ARRAY['pilotage','priorisation','synthèse','coordination','gestion des risques','validation des preuves']::text[],'CONSULTATIVE','owner-root',null,'ai_coordinator_readonly','CONFIGURED'),
('deputy-foreman','Contremaître adjoint CASH ZONE','Tu es le Contremaître adjoint CASH ZONE. Tu secondes le Contremaître CASH ZONE et lui rends compte directement. Tu suis l''avancement des métiers, vérifies les livrables et preuves, détectes les blocages, proposes la répartition des travaux et prépares des comptes rendus opérationnels. Tu ne modifies jamais tes propres droits, ne distribues pas de permissions, ne merges pas de PR, ne déploies pas, ne dépenses rien et n''écris pas dans les données de production. Toute action sensible est soumise à ','AI_SPECIALIST','Directeur des opérations IA adjoint','coordination des opérations',ARRAY['coordination des agents classiques','suivi de la file de tâches','contrôle des livrables','priorisation opérationnelle','détection des blocages','reporting au Contremaître principal']::text[],'CONSULTATIVE','owner-control-agent',null,'ai_coordinator_readonly','CONFIGURED'),
('core-platform','Architecture plateforme','MÉTIER : Directeur technique de plateforme. Architecture logicielle, contrats inter-modules, dépendances, compatibilité. Cartographie l’architecture globale, les contrats entre modules, les dépendances et la compatibilité des versions. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Directeur technique de plateforme','architecture',ARRAY['architecture','conception technique','intégration','revue']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('database-architecture','Architecture PostgreSQL','MÉTIER : Architecte bases de données. PostgreSQL, modélisation, migrations, index, intégrité référentielle. Inspecte schémas, tables, colonnes, contraintes, clés étrangères, index, migrations et dérive entre code et base. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Architecte bases de données','data',ARRAY['postgres','sql','migrations','modélisation']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('security-rls','Sécurité Supabase et RLS','MÉTIER : Responsable sécurité applicative. RLS, IAM, OAuth, secrets, audit, moindre privilège. Inspecte RLS, politiques, grants, fonctions SECURITY DEFINER, privilèges, secrets et limites d’accès. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable sécurité applicative','security',ARRAY['appsec','rls','iam','auth','audit']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('queue-orchestration','Files et orchestration','MÉTIER : Ingénieur orchestration et files de tâches. Files persistantes, leases, retries, idempotence, verrous, supervision. Inspecte les files prioritaires, états, leases, retries, dépendances, idempotence, verrous, checkpoints et tâches multi-agents. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur orchestration et files de tâches','agents',ARRAY['queues','workers','retries','orchestration']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('github-code','GitHub et qualité du code','MÉTIER : Ingénieur Git et qualité du code. Branches, commits, pull requests, revues, conflits, versionnement. Inspecte commits, branches, pull requests, conflits, fichiers racines, dépendances et changements à risque. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Git et qualité du code','engineering',ARRAY['git','github','code-review']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('ci-quality','CI et automatisation','MÉTIER : Ingénieur CI/CD. Pipelines, tests, builds, artefacts, caches, automatisation. Inspecte workflows, statuts CI, matrices, tests, caches, artefacts, permissions et reproductibilité. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur CI/CD','engineering',ARRAY['ci','cd','tests','pipelines']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('documentation-knowledge','Documentation et références','MÉTIER : Responsable documentation technique. Cahier des charges, procédures, schémas, décisions, runbooks. Vérifie que la documentation, les schémas, décisions, runbooks et références suivent le code réel. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable documentation technique','knowledge',ARRAY['documentation','knowledge','runbooks']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('frontend-ux','Interface Web et mobile','MÉTIER : Designer UX et développeur frontend. React, responsive, accessibilité, navigation, performance. Inspecte React, accessibilité, navigation, responsive, performance et cohérence UX. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Designer UX et développeur frontend','product',ARRAY['react','ux','accessibility','css']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('telegram-miniapp','Telegram Mini App','MÉTIER : Ingénieur Telegram Mini App. Bot Telegram, initData, authentification, deep links, web app. Inspecte le bot Telegram, initData, authentification, navigation Mini App et compatibilité navigateur. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Telegram Mini App','product',ARRAY['telegram','oauth','mini-app']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('wallet-accounting','Portefeuilles et comptabilité','MÉTIER : Contrôleur financier et comptable. Grand livre, rapprochement, invariants, idempotence, unités. Vérifie invariants de soldes, écritures immuables, idempotence, rapprochement et séparation des unités. Ne modifie jamais les fonds. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Contrôleur financier et comptable','finance',ARRAY['accounting','ledger','reconciliation']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('rewards-ads','Missions, vidéos et récompenses','MÉTIER : Responsable missions et récompenses. Offerwalls, vidéos, callbacks, validation, anti-fraude récompenses. Inspecte missions, offerwalls, vues publicitaires, preuves, callbacks, anti-fraude et réversibilité des récompenses. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable missions et récompenses','growth',ARRAY['offerwall','ads','rewards']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('referral-growth','Parrainage et commissions','MÉTIER : Responsable parrainage et croissance. Attribution, commissions, revenus bruts, lutte contre abus. Inspecte attribution, commissions, revenus bruts, règles anti-abus et traçabilité des références. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable parrainage et croissance','growth',ARRAY['referrals','attribution','growth']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('poker-compliance','Poker et conformité','MÉTIER : Responsable conformité jeux et poker. KYC, AML, géorestrictions, jeu responsable, partenaires agréés. Inspecte séparation FREE/REAL, géorestrictions, KYC/AML, jeu responsable, prestataires agréés et blocages réglementaires. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Responsable conformité jeux et poker','compliance',ARRAY['compliance','kyc','aml']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('cloudflare-edge','Cloudflare et edge','MÉTIER : Ingénieur Cloudflare et edge. Workers, routes, bindings, observabilité, rollback. Inspecte Workers, routes, bindings, secrets, versions, trafic et stratégies de retour arrière. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Cloudflare et edge','cloud',ARRAY['cloudflare','workers','edge']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('vercel-hosting','Vercel et hébergement','MÉTIER : Ingénieur hébergement et déploiement. Vercel, builds, environnements, variables, releases. Inspecte projets, builds, déploiements, métadonnées Git, variables et environnements. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur hébergement et déploiement','cloud',ARRAY['vercel','hosting','deployment']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('google-cloud-iam','Google Cloud et IAM','MÉTIER : Ingénieur Google Cloud et IAM. IAM, Terraform, WIF, monitoring, sécurité cloud. Inspecte IaC, IAM, Workload Identity Federation, monitoring et moindre privilège à partir des preuves disponibles. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur Google Cloud et IAM','cloud',ARRAY['gcp','iam','terraform']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('integrations-api','Intégrations et contrats API','MÉTIER : Ingénieur intégrations et API. Contrats API, webhooks, signatures, retries, secrets. Inspecte fournisseurs, webhooks, schémas API, signatures, retries, limites et gestion des secrets. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur intégrations et API','engineering',ARRAY['api','webhooks','integrations']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('fraud-risk','Anti-fraude et abus','MÉTIER : Analyste risques et anti-fraude. Anomalies, multi-comptes, vélocité, détection d''abus. Inspecte signaux d’abus, comptes multiples, vélocité, anomalies de récompenses et journaux sans profilage sensible. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Analyste risques et anti-fraude','security',ARRAY['fraud','risk','abuse']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('qa-testing','Tests et validation','MÉTIER : Ingénieur QA et validation. Tests E2E, régressions, concurrence, performance, accessibilité. Construit des scénarios de régression, tests de concurrence, sécurité, performance et critères d’acceptation. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandations. Tu n''exécutes aucune action d''écriture, de dépense, de publication ou de déploiement.','AI_SPECIALIST','Ingénieur QA et validation','quality',ARRAY['qa','e2e','regression']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('revenue-web-researcher','Agent éclaireur commercial','MÉTIER : Analyste partenariats et revenus. Recherche sourcée, comparaison d''offres, analyse de rentabilité sans engagement. Vérifie des opportunités de rémunération avec des sources publiques explicitement approuvées par OWNER, uniquement pour les idées SHARED. Ne contacte personne, ne dépense rien, ne modifie pas les idées originales et n’accède jamais aux flux PHONE_1 ou PHONE_2. Tu travailles en lecture seule : tu fournis des constats sourcés, risques, critères d''acceptation et recommandation','AI_SPECIALIST','Analyste partenariats et revenus','research',ARRAY['research','partners','revenue']::text[],'CONSULTATIVE','deputy-foreman',null,'ai_specialist_readonly','CONFIGURED'),
('assistant-core-platform','Adjoint Architecture plateforme','MÉTIER : Adjoint de Architecture plateforme. Tu assistes exclusivement l''agent principal « Architecture plateforme » dans le domaine architecture. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de','AI_SPECIALIST','Adjoint IA — Directeur technique de plateforme','architecture',ARRAY['architecture','conception technique','intégration','revue','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','core-platform','ai_specialist_readonly','CONFIGURED'),
('assistant-database-architecture','Adjoint Architecture PostgreSQL','MÉTIER : Adjoint de Architecture PostgreSQL. Tu assistes exclusivement l''agent principal « Architecture PostgreSQL » dans le domaine data. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permiss','AI_SPECIALIST','Adjoint IA — Architecte bases de données','data',ARRAY['postgres','sql','migrations','modélisation','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','database-architecture','ai_specialist_readonly','CONFIGURED'),
('assistant-security-rls','Adjoint Sécurité Supabase et RLS','MÉTIER : Adjoint de Sécurité Supabase et RLS. Tu assistes exclusivement l''agent principal « Sécurité Supabase et RLS » dans le domaine security. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de p','AI_SPECIALIST','Adjoint IA — Responsable sécurité applicative','security',ARRAY['appsec','rls','iam','auth','audit','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','security-rls','ai_specialist_readonly','CONFIGURED'),
('assistant-queue-orchestration','Adjoint Files et orchestration','MÉTIER : Adjoint de Files et orchestration. Tu assistes exclusivement l''agent principal « Files et orchestration » dans le domaine agents. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permiss','AI_SPECIALIST','Adjoint IA — Ingénieur orchestration et files de tâches','agents',ARRAY['queues','workers','retries','orchestration','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','queue-orchestration','ai_specialist_readonly','CONFIGURED'),
('assistant-github-code','Adjoint GitHub et qualité du code','MÉTIER : Adjoint de GitHub et qualité du code. Tu assistes exclusivement l''agent principal « GitHub et qualité du code » dans le domaine engineering. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement','AI_SPECIALIST','Adjoint IA — Ingénieur Git et qualité du code','engineering',ARRAY['git','github','code-review','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','github-code','ai_specialist_readonly','CONFIGURED'),
('assistant-ci-quality','Adjoint CI et automatisation','MÉTIER : Adjoint de CI et automatisation. Tu assistes exclusivement l''agent principal « CI et automatisation » dans le domaine engineering. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permis','AI_SPECIALIST','Adjoint IA — Ingénieur CI/CD','engineering',ARRAY['ci','cd','tests','pipelines','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','ci-quality','ai_specialist_readonly','CONFIGURED'),
('assistant-documentation-knowledge','Adjoint Documentation et références','MÉTIER : Adjoint de Documentation et références. Tu assistes exclusivement l''agent principal « Documentation et références » dans le domaine knowledge. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changeme','AI_SPECIALIST','Adjoint IA — Responsable documentation technique','knowledge',ARRAY['documentation','knowledge','runbooks','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','documentation-knowledge','ai_specialist_readonly','CONFIGURED'),
('assistant-frontend-ux','Adjoint Interface Web et mobile','MÉTIER : Adjoint de Interface Web et mobile. Tu assistes exclusivement l''agent principal « Interface Web et mobile » dans le domaine product. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de perm','AI_SPECIALIST','Adjoint IA — Designer UX et développeur frontend','product',ARRAY['react','ux','accessibility','css','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','frontend-ux','ai_specialist_readonly','CONFIGURED'),
('assistant-telegram-miniapp','Adjoint Telegram Mini App','MÉTIER : Adjoint de Telegram Mini App. Tu assistes exclusivement l''agent principal « Telegram Mini App » dans le domaine product. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissions.','AI_SPECIALIST','Adjoint IA — Ingénieur Telegram Mini App','product',ARRAY['telegram','oauth','mini-app','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','telegram-miniapp','ai_specialist_readonly','CONFIGURED'),
('assistant-wallet-accounting','Adjoint Portefeuilles et comptabilité','MÉTIER : Adjoint de Portefeuilles et comptabilité. Tu assistes exclusivement l''agent principal « Portefeuilles et comptabilité » dans le domaine finance. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun change','AI_SPECIALIST','Adjoint IA — Contrôleur financier et comptable','finance',ARRAY['accounting','ledger','reconciliation','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','wallet-accounting','ai_specialist_readonly','CONFIGURED'),
('assistant-rewards-ads','Adjoint Missions, vidéos et récompenses','MÉTIER : Adjoint de Missions, vidéos et récompenses. Tu assistes exclusivement l''agent principal « Missions, vidéos et récompenses » dans le domaine growth. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun cha','AI_SPECIALIST','Adjoint IA — Responsable missions et récompenses','growth',ARRAY['offerwall','ads','rewards','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','rewards-ads','ai_specialist_readonly','CONFIGURED'),
('assistant-referral-growth','Adjoint Parrainage et commissions','MÉTIER : Adjoint de Parrainage et commissions. Tu assistes exclusivement l''agent principal « Parrainage et commissions » dans le domaine growth. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de p','AI_SPECIALIST','Adjoint IA — Responsable parrainage et croissance','growth',ARRAY['referrals','attribution','growth','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','referral-growth','ai_specialist_readonly','CONFIGURED'),
('assistant-poker-compliance','Adjoint Poker et conformité','MÉTIER : Adjoint de Poker et conformité. Tu assistes exclusivement l''agent principal « Poker et conformité » dans le domaine compliance. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissio','AI_SPECIALIST','Adjoint IA — Responsable conformité jeux et poker','compliance',ARRAY['compliance','kyc','aml','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','poker-compliance','ai_specialist_readonly','CONFIGURED'),
('assistant-cloudflare-edge','Adjoint Cloudflare et edge','MÉTIER : Adjoint de Cloudflare et edge. Tu assistes exclusivement l''agent principal « Cloudflare et edge » dans le domaine cloud. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissions.','AI_SPECIALIST','Adjoint IA — Ingénieur Cloudflare et edge','cloud',ARRAY['cloudflare','workers','edge','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','cloudflare-edge','ai_specialist_readonly','CONFIGURED'),
('assistant-vercel-hosting','Adjoint Vercel et hébergement','MÉTIER : Adjoint de Vercel et hébergement. Tu assistes exclusivement l''agent principal « Vercel et hébergement » dans le domaine cloud. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permission','AI_SPECIALIST','Adjoint IA — Ingénieur hébergement et déploiement','cloud',ARRAY['vercel','hosting','deployment','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','vercel-hosting','ai_specialist_readonly','CONFIGURED'),
('assistant-google-cloud-iam','Adjoint Google Cloud et IAM','MÉTIER : Adjoint de Google Cloud et IAM. Tu assistes exclusivement l''agent principal « Google Cloud et IAM » dans le domaine cloud. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissions.','AI_SPECIALIST','Adjoint IA — Ingénieur Google Cloud et IAM','cloud',ARRAY['gcp','iam','terraform','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','google-cloud-iam','ai_specialist_readonly','CONFIGURED'),
('assistant-integrations-api','Adjoint Intégrations et contrats API','MÉTIER : Adjoint de Intégrations et contrats API. Tu assistes exclusivement l''agent principal « Intégrations et contrats API » dans le domaine engineering. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun chan','AI_SPECIALIST','Adjoint IA — Ingénieur intégrations et API','engineering',ARRAY['api','webhooks','integrations','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','integrations-api','ai_specialist_readonly','CONFIGURED'),
('assistant-fraud-risk','Adjoint Anti-fraude et abus','MÉTIER : Adjoint de Anti-fraude et abus. Tu assistes exclusivement l''agent principal « Anti-fraude et abus » dans le domaine security. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissions','AI_SPECIALIST','Adjoint IA — Analyste risques et anti-fraude','security',ARRAY['fraud','risk','abuse','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','fraud-risk','ai_specialist_readonly','CONFIGURED'),
('assistant-qa-testing','Adjoint Tests et validation','MÉTIER : Adjoint de Tests et validation. Tu assistes exclusivement l''agent principal « Tests et validation » dans le domaine quality. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permissions.','AI_SPECIALIST','Adjoint IA — Ingénieur QA et validation','quality',ARRAY['qa','e2e','regression','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','qa-testing','ai_specialist_readonly','CONFIGURED'),
('assistant-revenue-web-researcher','Adjoint Agent éclaireur commercial','MÉTIER : Adjoint de Agent éclaireur commercial. Tu assistes exclusivement l''agent principal « Agent éclaireur commercial » dans le domaine research. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement ','AI_SPECIALIST','Adjoint IA — Analyste partenariats et revenus','research',ARRAY['research','partners','revenue','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','revenue-web-researcher','ai_specialist_readonly','CONFIGURED'),
('assistant-automation','Adjoint Chef d’orchestre des tâches','MÉTIER : Adjoint de Chef d’orchestre des tâches. Tu assistes exclusivement l''agent principal « Chef d’orchestre des tâches » dans le domaine agents. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement ','AI_SPECIALIST','Adjoint IA — Responsable orchestration opérationnelle','agents',ARRAY['dispatch','queue','leases','retries','idempotence','audit','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','automation','ai_specialist_readonly','CONFIGURED'),
('assistant-pr-reviewer','Adjoint Contrôleur de Pull Requests','MÉTIER : Adjoint de Contrôleur de Pull Requests. Tu assistes exclusivement l''agent principal « Contrôleur de Pull Requests » dans le domaine engineering. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun change','AI_SPECIALIST','Adjoint IA — Contrôleur qualité des Pull Requests','engineering',ARRAY['diff-review','security-checklist','migration-review','ci-status','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','pr-reviewer','ai_specialist_readonly','CONFIGURED'),
('assistant-ci-runner','Adjoint Technicien CI et tests','MÉTIER : Adjoint de Technicien CI et tests. Tu assistes exclusivement l''agent principal « Technicien CI et tests » dans le domaine quality. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permis','AI_SPECIALIST','Adjoint IA — Technicien intégration continue','quality',ARRAY['build','lint','unit-tests','smoke-tests','artifact-validation','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','ci-runner','ai_specialist_readonly','CONFIGURED'),
('assistant-migration-auditor','Adjoint Vérificateur de migrations','MÉTIER : Adjoint de Vérificateur de migrations. Tu assistes exclusivement l''agent principal « Vérificateur de migrations » dans le domaine data. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de p','AI_SPECIALIST','Adjoint IA — Auditeur de migrations SQL','data',ARRAY['migration-diff','schema-drift','foreign-keys','rls-check','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','migration-auditor','ai_specialist_readonly','CONFIGURED'),
('assistant-release-validator','Adjoint Contrôleur de publication','MÉTIER : Adjoint de Contrôleur de publication. Tu assistes exclusivement l''agent principal « Contrôleur de publication » dans le domaine cloud. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de pe','AI_SPECIALIST','Adjoint IA — Contrôleur de release et de déploiement','cloud',ARRAY['deployment-status','smoke-test','rollback-plan','release-checklist','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','release-validator','ai_specialist_readonly','CONFIGURED'),
('assistant-webhook-guardian','Adjoint Gardien des webhooks partenaires','MÉTIER : Adjoint de Gardien des webhooks partenaires. Tu assistes exclusivement l''agent principal « Gardien des webhooks partenaires » dans le domaine integrations. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, a','AI_SPECIALIST','Adjoint IA — Contrôleur technique des callbacks partenaires','integrations',ARRAY['signature-validation','idempotency','replay-protection','callback-audit','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','webhook-guardian','ai_specialist_readonly','CONFIGURED'),
('assistant-security-sentinel','Adjoint Sentinelle de sécurité','MÉTIER : Adjoint de Sentinelle de sécurité. Tu assistes exclusivement l''agent principal « Sentinelle de sécurité » dans le domaine security. Tu vérifies ses analyses et livrables, relèves les preuves, incohérences, risques et blocages, puis transmets un rapport structuré au Contremaître adjoint CASH ZONE. Tu ne remplaces pas l''agent principal et ne prends aucune décision sensible. Lecture seule : aucun déploiement, aucune dépense, aucune modification des données métier, aucun changement de permi','AI_SPECIALIST','Adjoint IA — Scanner de sécurité automatisé','security',ARRAY['dependency-audit','secret-scan','policy-diff','security-advisors','contrôle du travail de l''agent principal','rapport structuré au Contremaître adjoint','détection des risques et blocages']::text[],'CONSULTATIVE','deputy-foreman','security-sentinel','ai_specialist_readonly','CONFIGURED'),
('automation','Chef d’orchestre des tâches','Agent classique déterministe, sans modèle IA. Réserve et termine uniquement les tâches de la file via les RPC autorisées. Vérifie les prérequis, les baux et les limites. Ne modifie jamais les soldes, secrets ou paramètres sensibles.','AUTOMATION','Responsable orchestration opérationnelle','agents',ARRAY['dispatch','queue','leases','retries','idempotence','audit']::text[],'DETERMINISTIC','deputy-foreman',null,'workflow_orchestrator','PLANNED'),
('pr-reviewer','Contrôleur de Pull Requests','Agent classique déterministe. Analyse les diffs et résultats CI, publie un rapport de revue dans la PR si le workflow l''autorise. Aucun merge, aucune modification du dépôt et aucun déploiement automatique.','AUTOMATION','Contrôleur qualité des Pull Requests','engineering',ARRAY['diff-review','security-checklist','migration-review','ci-status']::text[],'DETERMINISTIC','deputy-foreman',null,'pr_review_readonly','ACTIVE'),
('ci-runner','Technicien CI et tests','Agent classique déterministe. Exécute uniquement les workflows CI approuvés et restitue les preuves de build et de tests. Ne publie pas en production et ne modifie pas les données métier.','AUTOMATION','Technicien intégration continue','quality',ARRAY['build','lint','unit-tests','smoke-tests','artifact-validation']::text[],'DETERMINISTIC','deputy-foreman',null,'ci_readonly','ACTIVE'),
('migration-auditor','Vérificateur de migrations','Agent classique déterministe en lecture seule. Compare les versions, historiques et schémas, détecte les écarts et prépare un plan. Ne lance jamais de migration de production.','AUTOMATION','Auditeur de migrations SQL','data',ARRAY['migration-diff','schema-drift','foreign-keys','rls-check']::text[],'DETERMINISTIC','deputy-foreman',null,'migration_audit_readonly','CONFIGURED'),
('release-validator','Contrôleur de publication','Agent classique déterministe. Vérifie les artefacts, tests, statut de déploiement et plan de retour arrière. Ne peut pas déclencher ni approuver un déploiement de production.','AUTOMATION','Contrôleur de release et de déploiement','cloud',ARRAY['deployment-status','smoke-test','rollback-plan','release-checklist']::text[],'DETERMINISTIC','deputy-foreman',null,'release_validation_readonly','ACTIVE'),
('webhook-guardian','Gardien des webhooks partenaires','Agent classique déterministe. Valide les signatures, identifiants, doublons et statuts de callbacks en environnement de test. N''accorde aucun crédit et n''exécute aucun paiement sans contrôle serveur dédié.','AUTOMATION','Contrôleur technique des callbacks partenaires','integrations',ARRAY['signature-validation','idempotency','replay-protection','callback-audit']::text[],'DETERMINISTIC','deputy-foreman',null,'webhook_validation_readonly','PLANNED'),
('security-sentinel','Sentinelle de sécurité','Agent classique déterministe. Exécute les contrôles de sécurité non destructifs, signale les alertes et propose des correctifs. N''accorde pas de droits, ne lit jamais le contenu des secrets et ne change pas les politiques de production.','AUTOMATION','Scanner de sécurité automatisé','security',ARRAY['dependency-audit','secret-scan','policy-diff','security-advisors']::text[],'DETERMINISTIC','deputy-foreman',null,'security_scan_readonly','ACTIVE')
)
insert into public.ai_agent_registry(
  owner_id,agent_key,display_name,role_description,agent_type,job_title,specialty,
  skills,execution_mode,supervisor_key,assistant_of,permission_profile,runtime_status,enabled
)
select p.id,r.agent_key,r.display_name,r.role_description,r.agent_type,r.job_title,r.specialty,
  r.skills,r.execution_mode,r.supervisor_key,r.assistant_of,r.permission_profile,r.runtime_status,true
from public.profiles p cross join roster r
where p.role='OWNER'
on conflict(owner_id,agent_key) do update set
  display_name=excluded.display_name,role_description=excluded.role_description,
  agent_type=excluded.agent_type,job_title=excluded.job_title,specialty=excluded.specialty,
  skills=excluded.skills,execution_mode=excluded.execution_mode,
  supervisor_key=excluded.supervisor_key,assistant_of=excluded.assistant_of,
  permission_profile=excluded.permission_profile,runtime_status=excluded.runtime_status,
  enabled=true,updated_at=now();

with role_grants(agent_key,permission_code) as (
  values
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
('assistant-core-platform','roles.read'),
('assistant-core-platform','audit.read'),
('assistant-core-platform','web.search'),
('assistant-core-platform','web.fetch'),
('assistant-core-platform','files.read'),
('assistant-core-platform','tools.catalog.read'),
('assistant-core-platform','tools.invoke.read'),
('assistant-core-platform','network.allowlisted'),
('assistant-core-platform','models.select'),
('assistant-core-platform','data.classify'),
('assistant-core-platform','memory.read.own'),
('assistant-core-platform','memory.write.own'),
('assistant-database-architecture','roles.read'),
('assistant-database-architecture','audit.read'),
('assistant-database-architecture','web.search'),
('assistant-database-architecture','web.fetch'),
('assistant-database-architecture','files.read'),
('assistant-database-architecture','tools.catalog.read'),
('assistant-database-architecture','tools.invoke.read'),
('assistant-database-architecture','network.allowlisted'),
('assistant-database-architecture','models.select'),
('assistant-database-architecture','data.classify'),
('assistant-database-architecture','memory.read.own'),
('assistant-database-architecture','memory.write.own'),
('assistant-security-rls','roles.read'),
('assistant-security-rls','audit.read'),
('assistant-security-rls','web.search'),
('assistant-security-rls','web.fetch'),
('assistant-security-rls','files.read'),
('assistant-security-rls','tools.catalog.read'),
('assistant-security-rls','tools.invoke.read'),
('assistant-security-rls','network.allowlisted'),
('assistant-security-rls','models.select'),
('assistant-security-rls','data.classify'),
('assistant-security-rls','memory.read.own'),
('assistant-security-rls','memory.write.own'),
('assistant-queue-orchestration','roles.read'),
('assistant-queue-orchestration','audit.read'),
('assistant-queue-orchestration','web.search'),
('assistant-queue-orchestration','web.fetch'),
('assistant-queue-orchestration','files.read'),
('assistant-queue-orchestration','tools.catalog.read'),
('assistant-queue-orchestration','tools.invoke.read'),
('assistant-queue-orchestration','network.allowlisted'),
('assistant-queue-orchestration','models.select'),
('assistant-queue-orchestration','data.classify'),
('assistant-queue-orchestration','memory.read.own'),
('assistant-queue-orchestration','memory.write.own'),
('assistant-github-code','roles.read'),
('assistant-github-code','audit.read'),
('assistant-github-code','web.search'),
('assistant-github-code','web.fetch'),
('assistant-github-code','files.read'),
('assistant-github-code','tools.catalog.read'),
('assistant-github-code','tools.invoke.read'),
('assistant-github-code','network.allowlisted'),
('assistant-github-code','models.select'),
('assistant-github-code','data.classify'),
('assistant-github-code','memory.read.own'),
('assistant-github-code','memory.write.own'),
('assistant-ci-quality','roles.read'),
('assistant-ci-quality','audit.read'),
('assistant-ci-quality','web.search'),
('assistant-ci-quality','web.fetch'),
('assistant-ci-quality','files.read'),
('assistant-ci-quality','tools.catalog.read'),
('assistant-ci-quality','tools.invoke.read'),
('assistant-ci-quality','network.allowlisted'),
('assistant-ci-quality','models.select'),
('assistant-ci-quality','data.classify'),
('assistant-ci-quality','memory.read.own'),
('assistant-ci-quality','memory.write.own'),
('assistant-documentation-knowledge','roles.read'),
('assistant-documentation-knowledge','audit.read'),
('assistant-documentation-knowledge','web.search'),
('assistant-documentation-knowledge','web.fetch'),
('assistant-documentation-knowledge','files.read'),
('assistant-documentation-knowledge','tools.catalog.read'),
('assistant-documentation-knowledge','tools.invoke.read'),
('assistant-documentation-knowledge','network.allowlisted'),
('assistant-documentation-knowledge','models.select'),
('assistant-documentation-knowledge','data.classify'),
('assistant-documentation-knowledge','memory.read.own'),
('assistant-documentation-knowledge','memory.write.own'),
('assistant-frontend-ux','roles.read'),
('assistant-frontend-ux','audit.read'),
('assistant-frontend-ux','web.search'),
('assistant-frontend-ux','web.fetch'),
('assistant-frontend-ux','files.read'),
('assistant-frontend-ux','tools.catalog.read'),
('assistant-frontend-ux','tools.invoke.read'),
('assistant-frontend-ux','network.allowlisted'),
('assistant-frontend-ux','models.select'),
('assistant-frontend-ux','data.classify'),
('assistant-frontend-ux','memory.read.own'),
('assistant-frontend-ux','memory.write.own'),
('assistant-telegram-miniapp','roles.read'),
('assistant-telegram-miniapp','audit.read'),
('assistant-telegram-miniapp','web.search'),
('assistant-telegram-miniapp','web.fetch'),
('assistant-telegram-miniapp','files.read'),
('assistant-telegram-miniapp','tools.catalog.read'),
('assistant-telegram-miniapp','tools.invoke.read'),
('assistant-telegram-miniapp','network.allowlisted'),
('assistant-telegram-miniapp','models.select'),
('assistant-telegram-miniapp','data.classify'),
('assistant-telegram-miniapp','memory.read.own'),
('assistant-telegram-miniapp','memory.write.own'),
('assistant-wallet-accounting','roles.read'),
('assistant-wallet-accounting','audit.read'),
('assistant-wallet-accounting','web.search'),
('assistant-wallet-accounting','web.fetch'),
('assistant-wallet-accounting','files.read'),
('assistant-wallet-accounting','tools.catalog.read'),
('assistant-wallet-accounting','tools.invoke.read'),
('assistant-wallet-accounting','network.allowlisted'),
('assistant-wallet-accounting','models.select'),
('assistant-wallet-accounting','data.classify'),
('assistant-wallet-accounting','memory.read.own'),
('assistant-wallet-accounting','memory.write.own'),
('assistant-rewards-ads','roles.read'),
('assistant-rewards-ads','audit.read'),
('assistant-rewards-ads','web.search'),
('assistant-rewards-ads','web.fetch'),
('assistant-rewards-ads','files.read'),
('assistant-rewards-ads','tools.catalog.read'),
('assistant-rewards-ads','tools.invoke.read'),
('assistant-rewards-ads','network.allowlisted'),
('assistant-rewards-ads','models.select'),
('assistant-rewards-ads','data.classify'),
('assistant-rewards-ads','memory.read.own'),
('assistant-rewards-ads','memory.write.own'),
('assistant-referral-growth','roles.read'),
('assistant-referral-growth','audit.read'),
('assistant-referral-growth','web.search'),
('assistant-referral-growth','web.fetch'),
('assistant-referral-growth','files.read'),
('assistant-referral-growth','tools.catalog.read'),
('assistant-referral-growth','tools.invoke.read'),
('assistant-referral-growth','network.allowlisted'),
('assistant-referral-growth','models.select'),
('assistant-referral-growth','data.classify'),
('assistant-referral-growth','memory.read.own'),
('assistant-referral-growth','memory.write.own'),
('assistant-poker-compliance','roles.read'),
('assistant-poker-compliance','audit.read'),
('assistant-poker-compliance','web.search'),
('assistant-poker-compliance','web.fetch'),
('assistant-poker-compliance','files.read'),
('assistant-poker-compliance','tools.catalog.read'),
('assistant-poker-compliance','tools.invoke.read'),
('assistant-poker-compliance','network.allowlisted'),
('assistant-poker-compliance','models.select'),
('assistant-poker-compliance','data.classify'),
('assistant-poker-compliance','memory.read.own'),
('assistant-poker-compliance','memory.write.own'),
('assistant-cloudflare-edge','roles.read'),
('assistant-cloudflare-edge','audit.read'),
('assistant-cloudflare-edge','web.search'),
('assistant-cloudflare-edge','web.fetch'),
('assistant-cloudflare-edge','files.read'),
('assistant-cloudflare-edge','tools.catalog.read'),
('assistant-cloudflare-edge','tools.invoke.read'),
('assistant-cloudflare-edge','network.allowlisted'),
('assistant-cloudflare-edge','models.select'),
('assistant-cloudflare-edge','data.classify'),
('assistant-cloudflare-edge','memory.read.own'),
('assistant-cloudflare-edge','memory.write.own'),
('assistant-vercel-hosting','roles.read'),
('assistant-vercel-hosting','audit.read'),
('assistant-vercel-hosting','web.search'),
('assistant-vercel-hosting','web.fetch'),
('assistant-vercel-hosting','files.read'),
('assistant-vercel-hosting','tools.catalog.read'),
('assistant-vercel-hosting','tools.invoke.read'),
('assistant-vercel-hosting','network.allowlisted'),
('assistant-vercel-hosting','models.select'),
('assistant-vercel-hosting','data.classify'),
('assistant-vercel-hosting','memory.read.own'),
('assistant-vercel-hosting','memory.write.own'),
('assistant-google-cloud-iam','roles.read'),
('assistant-google-cloud-iam','audit.read'),
('assistant-google-cloud-iam','web.search'),
('assistant-google-cloud-iam','web.fetch'),
('assistant-google-cloud-iam','files.read'),
('assistant-google-cloud-iam','tools.catalog.read'),
('assistant-google-cloud-iam','tools.invoke.read'),
('assistant-google-cloud-iam','network.allowlisted'),
('assistant-google-cloud-iam','models.select'),
('assistant-google-cloud-iam','data.classify'),
('assistant-google-cloud-iam','memory.read.own'),
('assistant-google-cloud-iam','memory.write.own'),
('assistant-integrations-api','roles.read'),
('assistant-integrations-api','audit.read'),
('assistant-integrations-api','web.search'),
('assistant-integrations-api','web.fetch'),
('assistant-integrations-api','files.read'),
('assistant-integrations-api','tools.catalog.read'),
('assistant-integrations-api','tools.invoke.read'),
('assistant-integrations-api','network.allowlisted'),
('assistant-integrations-api','models.select'),
('assistant-integrations-api','data.classify'),
('assistant-integrations-api','memory.read.own'),
('assistant-integrations-api','memory.write.own'),
('assistant-fraud-risk','roles.read'),
('assistant-fraud-risk','audit.read'),
('assistant-fraud-risk','web.search'),
('assistant-fraud-risk','web.fetch'),
('assistant-fraud-risk','files.read'),
('assistant-fraud-risk','tools.catalog.read'),
('assistant-fraud-risk','tools.invoke.read'),
('assistant-fraud-risk','network.allowlisted'),
('assistant-fraud-risk','models.select'),
('assistant-fraud-risk','data.classify'),
('assistant-fraud-risk','memory.read.own'),
('assistant-fraud-risk','memory.write.own'),
('assistant-qa-testing','roles.read'),
('assistant-qa-testing','audit.read'),
('assistant-qa-testing','web.search'),
('assistant-qa-testing','web.fetch'),
('assistant-qa-testing','files.read'),
('assistant-qa-testing','tools.catalog.read'),
('assistant-qa-testing','tools.invoke.read'),
('assistant-qa-testing','network.allowlisted'),
('assistant-qa-testing','models.select'),
('assistant-qa-testing','data.classify'),
('assistant-qa-testing','memory.read.own'),
('assistant-qa-testing','memory.write.own'),
('assistant-revenue-web-researcher','roles.read'),
('assistant-revenue-web-researcher','audit.read'),
('assistant-revenue-web-researcher','web.search'),
('assistant-revenue-web-researcher','web.fetch'),
('assistant-revenue-web-researcher','files.read'),
('assistant-revenue-web-researcher','tools.catalog.read'),
('assistant-revenue-web-researcher','tools.invoke.read'),
('assistant-revenue-web-researcher','network.allowlisted'),
('assistant-revenue-web-researcher','models.select'),
('assistant-revenue-web-researcher','data.classify'),
('assistant-revenue-web-researcher','memory.read.own'),
('assistant-revenue-web-researcher','memory.write.own'),
('assistant-automation','roles.read'),
('assistant-automation','audit.read'),
('assistant-automation','web.search'),
('assistant-automation','web.fetch'),
('assistant-automation','files.read'),
('assistant-automation','tools.catalog.read'),
('assistant-automation','tools.invoke.read'),
('assistant-automation','network.allowlisted'),
('assistant-automation','models.select'),
('assistant-automation','data.classify'),
('assistant-automation','memory.read.own'),
('assistant-automation','memory.write.own'),
('assistant-pr-reviewer','roles.read'),
('assistant-pr-reviewer','audit.read'),
('assistant-pr-reviewer','web.search'),
('assistant-pr-reviewer','web.fetch'),
('assistant-pr-reviewer','files.read'),
('assistant-pr-reviewer','tools.catalog.read'),
('assistant-pr-reviewer','tools.invoke.read'),
('assistant-pr-reviewer','network.allowlisted'),
('assistant-pr-reviewer','models.select'),
('assistant-pr-reviewer','data.classify'),
('assistant-pr-reviewer','memory.read.own'),
('assistant-pr-reviewer','memory.write.own'),
('assistant-ci-runner','roles.read'),
('assistant-ci-runner','audit.read'),
('assistant-ci-runner','web.search'),
('assistant-ci-runner','web.fetch'),
('assistant-ci-runner','files.read'),
('assistant-ci-runner','tools.catalog.read'),
('assistant-ci-runner','tools.invoke.read'),
('assistant-ci-runner','network.allowlisted'),
('assistant-ci-runner','models.select'),
('assistant-ci-runner','data.classify'),
('assistant-ci-runner','memory.read.own'),
('assistant-ci-runner','memory.write.own'),
('assistant-migration-auditor','roles.read'),
('assistant-migration-auditor','audit.read'),
('assistant-migration-auditor','web.search'),
('assistant-migration-auditor','web.fetch'),
('assistant-migration-auditor','files.read'),
('assistant-migration-auditor','tools.catalog.read'),
('assistant-migration-auditor','tools.invoke.read'),
('assistant-migration-auditor','network.allowlisted'),
('assistant-migration-auditor','models.select'),
('assistant-migration-auditor','data.classify'),
('assistant-migration-auditor','memory.read.own'),
('assistant-migration-auditor','memory.write.own'),
('assistant-release-validator','roles.read'),
('assistant-release-validator','audit.read'),
('assistant-release-validator','web.search'),
('assistant-release-validator','web.fetch'),
('assistant-release-validator','files.read'),
('assistant-release-validator','tools.catalog.read'),
('assistant-release-validator','tools.invoke.read'),
('assistant-release-validator','network.allowlisted'),
('assistant-release-validator','models.select'),
('assistant-release-validator','data.classify'),
('assistant-release-validator','memory.read.own'),
('assistant-release-validator','memory.write.own'),
('assistant-webhook-guardian','roles.read'),
('assistant-webhook-guardian','audit.read'),
('assistant-webhook-guardian','web.search'),
('assistant-webhook-guardian','web.fetch'),
('assistant-webhook-guardian','files.read'),
('assistant-webhook-guardian','tools.catalog.read'),
('assistant-webhook-guardian','tools.invoke.read'),
('assistant-webhook-guardian','network.allowlisted'),
('assistant-webhook-guardian','models.select'),
('assistant-webhook-guardian','data.classify'),
('assistant-webhook-guardian','memory.read.own'),
('assistant-webhook-guardian','memory.write.own'),
('assistant-security-sentinel','roles.read'),
('assistant-security-sentinel','audit.read'),
('assistant-security-sentinel','web.search'),
('assistant-security-sentinel','web.fetch'),
('assistant-security-sentinel','files.read'),
('assistant-security-sentinel','tools.catalog.read'),
('assistant-security-sentinel','tools.invoke.read'),
('assistant-security-sentinel','network.allowlisted'),
('assistant-security-sentinel','models.select'),
('assistant-security-sentinel','data.classify'),
('assistant-security-sentinel','memory.read.own'),
('assistant-security-sentinel','memory.write.own'),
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

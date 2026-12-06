-- Reconcile six manifest roles missing from the OWNER registry.
-- All added roles remain CONFIGURED and read-only; this migration does not activate agents.
-- The same function is exercised by pgTAP with a disposable OWNER fixture.
create or replace function public.owner_reconcile_manifest_roles(p_owner_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
begin
  if p_owner_id is null or not exists (
    select 1 from public.profiles where id = p_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER profile required';
  end if;

-- Reconcile six manifest roles missing from the OWNER registry.
-- All added roles remain CONFIGURED and read-only; this migration does not activate agents.
insert into public.ai_agent_registry (
  owner_id, agent_key, display_name, role_description, agent_type, job_title,
  specialty, skills, execution_mode, supervisor_key, assistant_of,
  permission_profile, runtime_status, enabled
)
select owner_profile.id, v.agent_key, v.display_name, v.role_description, 'AI_SPECIALIST',
       v.job_title, v.specialty, v.skills, 'CONSULTATIVE', 'deputy-foreman',
       v.assistant_of, v.permission_profile, 'CONFIGURED', true
from public.profiles owner_profile
cross join (values
  ('system-cartographer',
   'Cartographe et auditeur du système CASH ZONE',
   'Inventaire transversal du dépôt, des services, agents, dépendances, PR et déploiements. Rapporte chaque constat avec preuve et niveau de certitude. Lecture seule.',
   'Architecte d’inventaire et auditeur transversal','architecture',
   array['repository-inventory','service-mapping','dependency-graph','registry-reconciliation','pr-traceability','ci-traceability','external-provider-mapping','drift-detection','evidence-reporting']::text[],
   null::text,'ai_specialist_readonly'),
  ('assistant-system-cartographer',
   'Adjoint Cartographe et audit transversal',
   'Contre-audit indépendant des inventaires, dépendances, registres et preuves fournis. Signale omissions et incertitudes. Lecture seule.',
   'Adjoint IA — Auditeur transversal','architecture',
   array['counter-audit','dependency-review','registry-review','evidence-validation','drift-review','risk-reporting']::text[],
   'system-cartographer','ai_specialist_readonly'),
  ('blomp-memory-manager',
   'Gestionnaire de capacité mémoire Blomp',
   'Analyse les rapports de capacité, quotas, intégrité, doublons et restauration Blomp. Ne crée aucun compte, ne supprime aucun objet et ne déclenche aucune dépense.',
   'Gestionnaire de capacité et intégrité du stockage mémoire','storage',
   array['blomp-s3','storage-inventory','quota-monitoring','capacity-trend','checksum-validation','deduplication-analysis','compression-planning','retention-planning','restore-testing','cost-guardrails']::text[],
   null::text,'ai_specialist_readonly'),
  ('assistant-blomp-memory-manager',
   'Adjoint du Gestionnaire mémoire Blomp',
   'Contre-vérifie les chiffres de capacité, quotas, checksums et rapports de restauration fournis. Aucun accès fournisseur direct, aucune écriture ni suppression.',
   'Adjoint IA — Contre-audit du stockage Blomp','storage',
   array['capacity-review','quota-evidence-review','checksum-review','restore-evidence-review','risk-reporting']::text[],
   'blomp-memory-manager','ai_specialist_readonly'),
  ('execution-integration-main',
   'Agent principal d’exécution et d’intégration',
   'Décompose les plans validés en tâches techniques, prépare les changements, tests, migrations et intégrations. Toute écriture ou publication reste soumise au contrôle serveur et à l’approbation OWNER.',
   'Agent IA principal — Exécution et intégration','engineering',
   array['task-breakdown','code-change-planning','integration-design','api-contracts','supabase-integration','migration-planning','test-design','ci-cd','observability','rollback-planning','release-readiness']::text[],
   null::text,'ai_coordinator_readonly'),
  ('assistant-supabase-integration',
   'Agent IA Supabase — intégration et exécution',
   'Audite PostgreSQL, RLS, Auth, Edge Functions, RPC, Storage et migrations. Prépare des correctifs et tests sans toucher la production ni les secrets.',
   'Agent IA spécialisé — Supabase','supabase',
   array['supabase','postgresql','rls-policy-review','auth-integration','edge-functions','rpc','storage','migration-planning','secrets-hygiene','quota-monitoring','integration-tests','deployment-readiness']::text[],
   'execution-integration-main','ai_specialist_readonly')
) as v(agent_key,display_name,role_description,job_title,specialty,skills,assistant_of,permission_profile)
where owner_profile.role = 'OWNER' and owner_profile.id = p_owner_id
on conflict (owner_id, agent_key) do nothing;

with owner_profile as (
  select id from public.profiles where role = 'OWNER' and id = p_owner_id
), role_permissions(agent_key, permission_code) as (
  values
  ('system-cartographer','roles.read'),('system-cartographer','audit.read'),
  ('system-cartographer','web.search'),('system-cartographer','web.fetch'),
  ('system-cartographer','files.read'),('system-cartographer','tools.catalog.read'),
  ('system-cartographer','tools.invoke.read'),('system-cartographer','network.allowlisted'),
  ('system-cartographer','models.select'),('system-cartographer','data.classify'),
  ('system-cartographer','memory.read.own'),
  ('assistant-system-cartographer','roles.read'),('assistant-system-cartographer','audit.read'),
  ('assistant-system-cartographer','web.search'),('assistant-system-cartographer','web.fetch'),
  ('assistant-system-cartographer','files.read'),('assistant-system-cartographer','tools.catalog.read'),
  ('assistant-system-cartographer','tools.invoke.read'),('assistant-system-cartographer','network.allowlisted'),
  ('assistant-system-cartographer','models.select'),('assistant-system-cartographer','data.classify'),
  ('assistant-system-cartographer','memory.read.own'),
  ('blomp-memory-manager','roles.read'),('blomp-memory-manager','audit.read'),
  ('blomp-memory-manager','files.read'),('blomp-memory-manager','tools.catalog.read'),
  ('blomp-memory-manager','tools.invoke.read'),('blomp-memory-manager','memory.read.own'),
  ('blomp-memory-manager','data.classify'),('blomp-memory-manager','models.select'),
  ('assistant-blomp-memory-manager','roles.read'),('assistant-blomp-memory-manager','audit.read'),
  ('assistant-blomp-memory-manager','files.read'),('assistant-blomp-memory-manager','tools.catalog.read'),
  ('assistant-blomp-memory-manager','tools.invoke.read'),('assistant-blomp-memory-manager','memory.read.own'),
  ('assistant-blomp-memory-manager','data.classify'),('assistant-blomp-memory-manager','models.select'),
  ('execution-integration-main','roles.read'),('execution-integration-main','audit.read'),
  ('execution-integration-main','web.search'),('execution-integration-main','web.fetch'),
  ('execution-integration-main','files.read'),('execution-integration-main','tools.catalog.read'),
  ('execution-integration-main','tools.invoke.read'),('execution-integration-main','network.allowlisted'),
  ('execution-integration-main','models.select'),('execution-integration-main','data.classify'),
  ('execution-integration-main','memory.read.own'),
  ('assistant-supabase-integration','roles.read'),('assistant-supabase-integration','audit.read'),
  ('assistant-supabase-integration','web.search'),('assistant-supabase-integration','web.fetch'),
  ('assistant-supabase-integration','files.read'),('assistant-supabase-integration','tools.catalog.read'),
  ('assistant-supabase-integration','tools.invoke.read'),('assistant-supabase-integration','network.allowlisted'),
  ('assistant-supabase-integration','models.select'),('assistant-supabase-integration','data.classify'),
  ('assistant-supabase-integration','memory.read.own')
)
insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
select owner_profile.id, agent.id, role_permissions.permission_code, owner_profile.id
from owner_profile
join public.ai_agent_registry agent on agent.owner_id=owner_profile.id
join role_permissions on role_permissions.agent_key=agent.agent_key
join public.ai_permission_catalog catalog
  on catalog.code=role_permissions.permission_code and catalog.active
on conflict (agent_id,permission_code) do nothing;

insert into public.ai_agent_assistant_links(owner_id,assistant_agent_id,primary_agent_id)
select assistant.owner_id, assistant.id, primary_agent.id
from public.ai_agent_registry assistant
join public.ai_agent_registry primary_agent
  on primary_agent.owner_id=assistant.owner_id
 and primary_agent.agent_key=assistant.assistant_of
where assistant.agent_key in (
  'assistant-system-cartographer',
  'assistant-blomp-memory-manager',
  'assistant-supabase-integration'
)
  and assistant.owner_id = p_owner_id
on conflict (owner_id,assistant_agent_id) do nothing;
end;
$function$;

revoke all on function public.owner_reconcile_manifest_roles(uuid) from public, anon, authenticated, service_role;
comment on function public.owner_reconcile_manifest_roles(uuid) is
  'Migration-only helper for a reviewed OWNER-approved registry seed. No runtime role has EXECUTE; future registry changes require a separate approved migration.';

do $$
declare
  v_owner_id uuid;
begin
  for v_owner_id in select id from public.profiles where role = 'OWNER' loop
    perform public.owner_reconcile_manifest_roles(v_owner_id);
  end loop;
end;
$$;

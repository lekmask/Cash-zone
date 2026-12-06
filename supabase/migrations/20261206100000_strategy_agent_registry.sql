-- Add the consultative strategy specialist to every OWNER registry.
-- This migration only registers a read-only role; it does not activate a worker,
-- change user data, touch Blomp, or deploy any service.

alter function public.owner_reconcile_manifest_roles(uuid)
  rename to owner_reconcile_manifest_roles_base;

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

  perform public.owner_reconcile_manifest_roles_base(p_owner_id);

  insert into public.ai_agent_registry (
    owner_id, agent_key, display_name, role_description, agent_type, job_title,
    specialty, skills, execution_mode, supervisor_key, assistant_of,
    permission_profile, runtime_status, enabled
  ) values
  (
    p_owner_id,
    'strategy-planning',
    'Agent de stratégie CASH ZONE',
    'Analyse les objectifs OWNER, priorise les chantiers, cartographie les dépendances, compare les options, chiffre les coûts et risques, définit les critères d’acceptation et propose des plans séquencés avec scénarios de repli. Distingue faits vérifiés, hypothèses et recommandations. Mode consultatif, lecture seule.',
    'AI_SPECIALIST',
    'Stratège produit, technique et opérationnel',
    'strategy',
    array[
      'roadmap-planning','portfolio-prioritization','dependency-analysis',
      'risk-assessment','cost-analysis','decision-records',
      'acceptance-criteria','contingency-planning','progress-audit'
    ]::text[],
    'CONSULTATIVE',
    'deputy-foreman',
    null,
    'ai_specialist_readonly',
    'CONFIGURED',
    false
  ),
  (
    p_owner_id,
    'assistant-strategy-planning',
    'Adjoint de l’Agent de stratégie CASH ZONE',
    'Contre-audit indépendant des hypothèses, dépendances, coûts, risques, critères d’acceptation et scénarios de repli du stratège. Signale les angles morts et conflits avec les décisions OWNER. Mode consultatif, lecture seule.',
    'AI_SPECIALIST',
    'Adjoint IA — Contre-audit stratégique',
    'strategy',
    array[
      'independent-plan-review','assumption-validation','risk-challenge',
      'dependency-cross-check','cost-review','acceptance-criteria-review',
      'decision-record-audit'
    ]::text[],
    'CONSULTATIVE',
    'deputy-foreman',
    'strategy-planning',
    'ai_specialist_readonly',
    'CONFIGURED',
    false
  )
  on conflict (owner_id, agent_key) do nothing;

  insert into public.ai_agent_permission_grants(owner_id,agent_id,permission_code,granted_by)
  select p_owner_id, agent.id, permission.code, p_owner_id
  from public.ai_agent_registry agent
  cross join (values
    ('roles.read'),('audit.read'),('web.search'),('web.fetch'),('files.read'),
    ('tools.catalog.read'),('tools.invoke.read'),('network.allowlisted'),
    ('models.select'),('data.classify'),('memory.read.own')
  ) as permission(code)
  join public.ai_permission_catalog catalog
    on catalog.code = permission.code and catalog.active
  where agent.owner_id = p_owner_id
    and agent.agent_key in ('strategy-planning','assistant-strategy-planning')
  on conflict (agent_id,permission_code) do nothing;

  insert into public.ai_agent_assistant_links(owner_id,assistant_agent_id,primary_agent_id)
  select assistant.owner_id, assistant.id, primary_agent.id
  from public.ai_agent_registry assistant
  join public.ai_agent_registry primary_agent
    on primary_agent.owner_id = assistant.owner_id
   and primary_agent.agent_key = assistant.assistant_of
  where assistant.owner_id = p_owner_id
    and assistant.agent_key = 'assistant-strategy-planning'
    and primary_agent.agent_key = 'strategy-planning'
  on conflict (owner_id,assistant_agent_id) do nothing;
end;
$function$;

revoke all on function public.owner_reconcile_manifest_roles(uuid) from public, anon, authenticated;
grant execute on function public.owner_reconcile_manifest_roles(uuid) to service_role;
revoke all on function public.owner_reconcile_manifest_roles_base(uuid) from public, anon, authenticated;
grant execute on function public.owner_reconcile_manifest_roles_base(uuid) to service_role;

do $$
declare
  v_owner_id uuid;
begin
  for v_owner_id in select id from public.profiles where role = 'OWNER' loop
    perform public.owner_reconcile_manifest_roles(v_owner_id);
  end loop;
end;
$$;

-- CASH ZONE: freeze the canonical AI orchestration structure at runtime.
-- Applied to production migration version 20261205234948.
-- Reads remain available to trusted server functions; runtime writes are disabled.
-- Reconfiguration requires a separately reviewed OWNER-approved migration.
begin;

revoke all on table
  public.ai_agent_registry,
  public.ai_agent_permission_grants,
  public.ai_agent_assistant_links,
  public.ai_permission_catalog,
  public.owner_architecture_configs,
  public.owner_architecture_config_revisions
from public, anon, authenticated, service_role;

grant select on table
  public.ai_agent_registry,
  public.ai_agent_permission_grants,
  public.ai_agent_assistant_links,
  public.ai_permission_catalog,
  public.owner_architecture_configs,
  public.owner_architecture_config_revisions
to service_role;

revoke all on function public.owner_save_architecture_config(uuid, uuid, bigint, jsonb)
  from public, anon, authenticated, service_role;

revoke all on function public.owner_sync_ai_agent_permissions(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated, service_role;

revoke all on function public.owner_sync_ai_agent_permissions_base(uuid, uuid, jsonb, jsonb)
  from public, anon, authenticated, service_role;

comment on table public.ai_agent_registry is
  'LOCKED: canonical orchestration agent structure is read-only at runtime; changes require a reviewed OWNER-approved migration.';
comment on table public.ai_agent_permission_grants is
  'LOCKED: canonical agent permission grants are read-only at runtime; changes require a reviewed OWNER-approved migration.';
comment on table public.ai_agent_assistant_links is
  'LOCKED: assistant-to-agent reporting relationships are read-only at runtime; changes require a reviewed OWNER-approved migration.';
comment on table public.ai_permission_catalog is
  'LOCKED: permission catalog is read-only at runtime; changes require a reviewed OWNER-approved migration.';
comment on table public.owner_architecture_configs is
  'LOCKED: OWNER architecture configuration is read-only at runtime; changes require a reviewed OWNER-approved migration.';
comment on table public.owner_architecture_config_revisions is
  'LOCKED: architecture configuration history is immutable at runtime.';

commit;

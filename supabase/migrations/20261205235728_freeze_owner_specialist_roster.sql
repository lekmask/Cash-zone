-- Freeze the derived CASH ZONE specialist roster and its only write RPC.
-- The roster remains readable for diagnostics; runtime re-index writes are disabled.
begin;
revoke all on table public.owner_agent_specialists from public, anon, authenticated, service_role;
grant select on table public.owner_agent_specialists to service_role;
revoke all on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)
  from public, anon, authenticated, service_role;
comment on table public.owner_agent_specialists is
  'LOCKED: derived orchestration specialist roster is read-only at runtime; changes require a reviewed OWNER-approved migration.';
commit;

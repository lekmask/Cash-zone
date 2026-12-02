-- Increase the per-OWNER active worker ceiling from 2 to 8.
-- The pool dispatcher still scales to queue depth; this is a hard safety ceiling.
-- Fail closed if the expected function body has drifted: never rewrite an unknown definition.
do $migration$
declare
  v_oid oid;
  v_definition text;
  v_updated text;
  v_old text := E'  ) >= 2 then';
  v_new text := E'  ) >= 8 then';
begin
  select p.oid into v_oid
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'owner_agent_claim_task'
    and pg_get_function_identity_arguments(p.oid) = 'p_owner_id uuid, p_worker_id text, p_lease_seconds integer';

  if v_oid is null then
    raise exception 'Expected owner_agent_claim_task(uuid,text,integer) function not found';
  end if;

  v_definition := pg_get_functiondef(v_oid);
  if length(v_definition) - length(replace(v_definition, v_old, '')) <> length(v_old) then
    raise exception 'Expected concurrency guard not found exactly once; refusing to alter function';
  end if;

  v_updated := replace(v_definition, v_old, v_new);
  execute v_updated;
end
$migration$;

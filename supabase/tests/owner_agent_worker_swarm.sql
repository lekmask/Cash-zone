-- Read-only contract checks for elastic stateless worker capacity.
begin;
do $test$
declare
  v_definition text;
  v_capacity regprocedure := to_regprocedure('public.owner_agent_pool_capacity(uuid)');
begin
  if to_regprocedure('public.owner_agent_claim_task(uuid,text,integer)') is null then
    raise exception 'Task claim function is missing';
  end if;
  select pg_get_functiondef(to_regprocedure('public.owner_agent_claim_task(uuid,text,integer)')) into v_definition;
  if position('>= 8 then' in v_definition) = 0 then
    raise exception 'Expected bounded eight-worker database ceiling';
  end if;
  if to_regclass('public.owner_agent_tasks') is null then
    raise exception 'Task queue is missing';
  end if;
  if v_capacity is null then
    raise exception 'Eligible capacity RPC is missing';
  end if;
  if has_function_privilege('authenticated', v_capacity, 'EXECUTE') then
    raise exception 'Authenticated role must not execute pool capacity RPC';
  end if;
  if not has_function_privilege('service_role', v_capacity, 'EXECUTE') then
    raise exception 'Service role must execute pool capacity RPC';
  end if;
  select pg_get_functiondef(v_capacity) into v_definition;
  if position('owner_agent_resource_locks' in v_definition) = 0
     or position('depends_on' in v_definition) = 0 then
    raise exception 'Capacity RPC must exclude locked resources and unresolved dependencies';
  end if;
end
$test$;
rollback;

-- Static contract checks for the stateless worker swarm.
do $test$
declare
  v_definition text;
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
end
$test$;

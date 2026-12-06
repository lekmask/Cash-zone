-- pgTAP checks for server-only, audited OWNER task transitions.
create extension if not exists pgtap with schema extensions;
select extensions.plan(7);

select extensions.ok(
  to_regprocedure('public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)') is not null,
  'OWNER transition RPC exists'
);

select extensions.ok(
  not has_function_privilege('anon','public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)','EXECUTE')
  and has_function_privilege('service_role','public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)','EXECUTE'),
  'only service_role can execute the transition RPC'
);

select extensions.ok(
  position('for update' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('status is distinct from p_expected_status' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0,
  'transition locks the task and checks its expected current status'
);

select extensions.ok(
  position('TASK_CANCELLED' in pg_get_constraintdef(oid)) > 0
  and position('TASK_REQUEUED' in pg_get_constraintdef(oid)) > 0,
  'event journal accepts both audited OWNER transition events'
)
from pg_constraint
where conrelid='public.owner_agent_task_events'::regclass
  and conname='owner_agent_task_events_event_type_check';

select extensions.ok(
  to_regprocedure('public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)') is not null
  and not has_function_privilege('anon','public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)','EXECUTE')
  and has_function_privilege('service_role','public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)','EXECUTE'),
  'task submission RPC exists and is service_role-only'
);

select extensions.ok(
  position('on conflict' in lower(pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ))) > 0
  and position('task_key is not null' in lower(pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ))) > 0
  and position('order_received' in lower(pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ))) > 0
  and position('order_deduplicated' in lower(pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ))) > 0
  and position('insert into public.owner_agent_task_events' in lower(pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  ))) > 0,
  'task insert and idempotent event journal are atomic in one RPC'
);

select extensions.ok(
  position('attempt_count = case when p_next_status = ''requested'' then 0' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('lock_expires_at = case when p_next_status = ''requested'' then null' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('retry_budget_reset' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('next_attempt_at = case when p_next_status = ''requested'' then null' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0,
  'FAILED to REQUESTED resets the exhausted retry budget, clears stale lease state, and journals the reset'
);

select * from extensions.finish();

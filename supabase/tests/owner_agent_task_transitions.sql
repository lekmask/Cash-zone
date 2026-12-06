-- pgTAP checks for server-only, audited OWNER task transitions.
create extension if not exists pgtap with schema extensions;
select extensions.plan(8);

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
  position('v_task.attempt_count >= v_task.max_attempts' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0,
  'FAILED to REQUESTED requeue refuses tasks whose retry budget is exhausted'
);

select extensions.ok(
  position('locked_by = case when p_next_status = ''requested'' then null else locked_by end' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('lock_expires_at = case when p_next_status = ''requested'' then null else lock_expires_at end' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('error_code = case when p_next_status = ''requested'' then null else error_code end' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0
  and position('completed_at = case when p_next_status = ''requested'' then null else completed_at end' in lower(pg_get_functiondef(
    'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure
  ))) > 0,
  'requeue clears stale lease, failure and terminal metadata'
);

select * from extensions.finish();

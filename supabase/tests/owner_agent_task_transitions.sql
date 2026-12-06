-- pgTAP checks for server-only, audited OWNER task transitions.
create extension if not exists pgtap with schema extensions;
begin;
select extensions.plan(17);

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

select extensions.ok(
  position('AUDIT' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0
  and position('MAINTENANCE' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0
  and position('ARCHITECTURE' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0
  and position('SECURITE' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0
  and position('QUALITE' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0
  and position('DEVOPS' in pg_get_functiondef(
    'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure
  )) > 0,
  'OWNER task submission accepts all eleven documented categories'
);


-- Exercise the transition RPC against isolated synthetic rows, not only its definition.
insert into auth.users (
  id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) values (
  'a5100000-0000-4000-8000-000000000001','authenticated','authenticated',
  'owner-task-transition-test@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now()
) on conflict (id) do nothing;

insert into public.owner_agent_tasks(
  id,owner_id,task_key,title,prompt,category,status,attempt_count,max_attempts
) values (
  'a5200000-0000-4000-8000-000000000001',
  'a5100000-0000-4000-8000-000000000001',
  'a5300000-0000-4000-8000-000000000001',
  'Cancel test','Cancel a synthetic task','GENERAL','REQUESTED',0,3
),(
  'a5200000-0000-4000-8000-000000000002',
  'a5100000-0000-4000-8000-000000000001',
  'a5300000-0000-4000-8000-000000000002',
  'Requeue test','Requeue an exhausted synthetic task','GENERAL','FAILED',3,3
);

update public.owner_agent_tasks
set locked_by='expired-worker',
    lock_expires_at=now()+interval '1 minute',
    error_code='MAX_ATTEMPTS_EXCEEDED',
    started_at=now()-interval '2 minutes',
    completed_at=now()-interval '1 minute',
    next_attempt_at=now()+interval '1 hour'
where id='a5200000-0000-4000-8000-000000000002';

select set_config('request.jwt.claim.role','service_role',true);

select extensions.is(
  (select status from public.owner_agent_owner_transition_task(
    'a5100000-0000-4000-8000-000000000001',
    'a5100000-0000-4000-8000-000000000001',
    'a5200000-0000-4000-8000-000000000001',
    'REQUESTED','CANCELLED','iphone-se'
  )),
  'CANCELLED'::text,
  'REQUESTED task can be cancelled through the transactional RPC'
);

select extensions.ok(
  exists(select 1 from public.owner_agent_task_events
    where task_id='a5200000-0000-4000-8000-000000000001'
      and event_type='TASK_CANCELLED' and actor_type='OWNER'
      and source_device='iphone-se'
      and details->>'from_status'='REQUESTED'
      and details->>'to_status'='CANCELLED'),
  'cancellation and its OWNER audit event are committed together'
);

select extensions.is(
  (select status from public.owner_agent_owner_transition_task(
    'a5100000-0000-4000-8000-000000000001',
    'a5100000-0000-4000-8000-000000000001',
    'a5200000-0000-4000-8000-000000000002',
    'FAILED','REQUESTED','iphone-13'
  )),
  'REQUESTED'::text,
  'FAILED task can be requeued through the transactional RPC'
);

select extensions.is(
  (select attempt_count from public.owner_agent_tasks
   where id='a5200000-0000-4000-8000-000000000002'),
  0,
  'requeue resets the exhausted retry budget'
);

select extensions.ok(
  (select locked_by is null and lock_expires_at is null
          and error_code is null and completed_at is null
          and started_at is null and next_attempt_at is null
   from public.owner_agent_tasks
   where id='a5200000-0000-4000-8000-000000000002'),
  'requeue clears stale lease, failure and retry scheduling state'
);

select extensions.ok(
  exists(select 1 from public.owner_agent_task_events
    where task_id='a5200000-0000-4000-8000-000000000002'
      and event_type='TASK_REQUEUED' and actor_type='OWNER'
      and source_device='iphone-13'
      and details->>'attempt_count_before'='3'
      and details->>'attempt_count_after'='0'
      and details->>'previous_error_code'='MAX_ATTEMPTS_EXCEEDED'
      and details->>'retry_budget_reset'='true'),
  'requeue journal records prior failure and retry-budget reset'
);

select extensions.throws_ok(
  $q$select * from public.owner_agent_owner_transition_task(
    'a5100000-0000-4000-8000-000000000001',
    'a5100000-0000-4000-8000-000000000001',
    'a5200000-0000-4000-8000-000000000002',
    'FAILED','REQUESTED','unknown'
  )$q$,
  '40001',
  'Task status changed; refresh before retrying',
  'stale expected status is rejected after the task has changed'
);

select extensions.throws_ok(
  $q$select * from public.owner_agent_owner_transition_task(
    'a5100000-0000-4000-8000-000000000001',
    'a5100000-0000-4000-8000-000000000001',
    'a5200000-0000-4000-8000-000000000002',
    'REQUESTED','COMPLETED','unknown'
  )$q$,
  '22023',
  'Task transition not allowed',
  'unlisted status transitions are rejected'
);

select set_config('request.jwt.claim.role','authenticated',true);

select extensions.throws_ok(
  $q$select * from public.owner_agent_owner_transition_task(
    'a5100000-0000-4000-8000-000000000001',
    'a5100000-0000-4000-8000-000000000001',
    'a5200000-0000-4000-8000-000000000002',
    'REQUESTED','CANCELLED','unknown'
  )$q$,
  '42501',
  'Service role required',
  'authenticated clients cannot invoke the transition RPC'
);

select * from extensions.finish();
rollback;


-- pgTAP checks for per-OWNER adjustable task concurrency.
create extension if not exists pgtap with schema extensions;
select extensions.plan(28);

select extensions.ok(
  exists (select 1 from pg_class where oid='public.owner_agent_concurrency_settings'::regclass and relrowsecurity),
  'concurrency settings table has RLS enabled'
);

select extensions.ok(
  not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','SELECT')
  and not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','INSERT')
  and not has_table_privilege('authenticated','public.owner_agent_concurrency_settings','UPDATE'),
  'clients cannot directly read or change concurrency settings'
);

select extensions.ok(
  exists (select 1 from pg_constraint
    where conrelid='public.owner_agent_concurrency_settings'::regclass
      and conname='owner_agent_concurrency_cap_range'),
  'concurrency cap is constrained to the supported range'
);

select extensions.ok(
  exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='owner_agent_concurrency_settings'
      and column_name='max_concurrent_tasks' and column_default like '%2%'),
  'new OWNER settings default to two simultaneous tasks'
);

select extensions.ok(
  not has_function_privilege('anon','public.owner_agent_set_concurrency_cap(integer)','EXECUTE')
  and has_function_privilege('authenticated','public.owner_agent_set_concurrency_cap(integer)','EXECUTE'),
  'only authenticated sessions can invoke the self-service setter'
);

select extensions.ok(
  has_function_privilege('service_role','public.owner_agent_set_owner_concurrency_cap(uuid,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_agent_set_owner_concurrency_cap(uuid,integer)','EXECUTE'),
  'owner-scoped administrative setter is service-role only'
);

select extensions.ok(
  position('v_concurrency_cap' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0
  and position('owner_agent_concurrency_settings' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'atomic claim RPC reads the per-OWNER concurrency cap'
);

select extensions.ok(
  position('pg_advisory_xact_lock' in pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  )) > 0,
  'claim RPC serializes concurrent claims for the same OWNER'
);

select extensions.ok(
  to_regprocedure('public.owner_agent_get_concurrency_cap()') is not null,
  'OWNER self-service cap getter exists'
);

select extensions.ok(
  has_function_privilege('authenticated','public.owner_agent_get_concurrency_cap()','EXECUTE')
  and not has_function_privilege('anon','public.owner_agent_get_concurrency_cap()','EXECUTE'),
  'only authenticated sessions can invoke the cap getter'
);

-- Use session-scoped claims because pg_prove executes each statement in its
-- own autocommit transaction. These synthetic identities exist only in the
-- disposable local test database.
select set_config('request.jwt.claim.role', 'authenticated', false);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);

select extensions.throws_ok(
  $$select public.owner_agent_set_concurrency_cap(3)$$,
  'P0001',
  'OWNER account required',
  'an authenticated identity without an OWNER profile cannot change a cap'
);

select extensions.throws_ok(
  $$select public.owner_agent_get_concurrency_cap()$$,
  'P0001',
  'OWNER account required',
  'an authenticated identity without an OWNER profile cannot read an OWNER cap'
);

select extensions.throws_ok(
  $$select public.owner_agent_set_owner_concurrency_cap('00000000-0000-0000-0000-000000000001'::uuid, 3)$$,
  'P0001',
  'Service role required',
  'authenticated callers cannot use the service-only owner-scoped setter'
);

select extensions.throws_ok(
  $$select public.owner_agent_claim_task('00000000-0000-0000-0000-000000000001'::uuid, 'test-worker', 90)$$,
  'P0001',
  'Service role required',
  'authenticated callers cannot claim background tasks'
);

select extensions.throws_ok(
  $$select public.owner_agent_set_concurrency_cap(0)$$,
  'P0001',
  'Concurrency cap must be between 1 and 10',
  'the self-service setter rejects a cap below the supported range before identity lookup'
);


-- Exercise real claims against disposable synthetic OWNER accounts. The
-- advisory lock is transaction-scoped; this proves the cap's state transition
-- and per-OWNER isolation, while a separate multi-connection race test remains
-- necessary to prove simultaneous worker behavior.
select set_config('request.jwt.claim.role', 'service_role', false);
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated',
   'cz-owner-concurrency-a@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}'::jsonb,
   '{"display_name":"Test OWNER A"}'::jsonb, now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated',
   'cz-owner-concurrency-b@example.invalid', '', now(),
   '{"provider":"email","providers":["email"]}'::jsonb,
   '{"display_name":"Test OWNER B"}'::jsonb, now(), now());

update public.profiles set role = 'OWNER'
where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

select set_config('request.jwt.claim.role', 'authenticated', false);
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

select extensions.is(
  public.owner_agent_get_concurrency_cap(),
  2,
  'new OWNER getter returns the default cap of two before any custom setting exists'
);

select set_config('request.jwt.claim.role', 'service_role', false);

insert into public.owner_agent_tasks
  (owner_id, title, prompt, category, task_key, priority)
values
  ('11111111-1111-4111-8111-111111111111', 'Concurrency A', 'Test task A prompt', 'GENERAL', 'cap-test-a', 200),
  ('11111111-1111-4111-8111-111111111111', 'Concurrency B', 'Test task B prompt', 'GENERAL', 'cap-test-b', 100),
  ('22222222-2222-4222-8222-222222222222', 'Concurrency C', 'Test task C prompt', 'GENERAL', 'cap-test-c', 100),
  ('11111111-1111-4111-8111-111111111111', 'Concurrency D', 'Test task D prompt', 'GENERAL', 'cap-test-d', 50);

select public.owner_agent_set_owner_concurrency_cap('11111111-1111-4111-8111-111111111111'::uuid, 1);
select public.owner_agent_set_owner_concurrency_cap('22222222-2222-4222-8222-222222222222'::uuid, 1);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a1', 90)).id)
    = (select id from public.owner_agent_tasks where task_key = 'cap-test-a'),
  'OWNER A can claim its first task under cap 1'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a2', 90)).id) is null,
  'OWNER A cannot claim a second task while cap 1 is occupied'
);

select public.owner_agent_set_owner_concurrency_cap('11111111-1111-4111-8111-111111111111'::uuid, 2);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a2', 90)).id)
    = (select id from public.owner_agent_tasks where task_key = 'cap-test-b'),
  'OWNER A can claim a second task after increasing its cap to 2'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a3', 90)).id) is null,
  'OWNER A cannot exceed its configured cap of 2'
);

select public.owner_agent_set_owner_concurrency_cap('11111111-1111-4111-8111-111111111111'::uuid, 1);

select extensions.ok(
  (select count(*) = 2 from public.owner_agent_tasks
   where owner_id = '11111111-1111-4111-8111-111111111111'
     and status = 'PROCESSING' and lock_expires_at > now()),
  'lowering the cap does not interrupt tasks that are already active'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a4', 90)).id) is null,
  'lowering the cap blocks new claims while active tasks remain above the new limit'
);

select extensions.ok(
  public.owner_agent_finish_task(
    '11111111-1111-4111-8111-111111111111'::uuid,
    (select id from public.owner_agent_tasks where task_key = 'cap-test-a'),
    'test-worker-a1', 'COMPLETED', 'done', '{"test":true}'::jsonb, null, 'cap-test-complete', false
  ),
  'an existing worker can finish its task after the cap is lowered'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a4', 90)).id) is null,
  'new work remains blocked while one active task still occupies the lowered cap of 1'
);

select extensions.ok(
  public.owner_agent_finish_task(
    '11111111-1111-4111-8111-111111111111'::uuid,
    (select id from public.owner_agent_tasks where task_key = 'cap-test-b'),
    'test-worker-a2', 'COMPLETED', 'done', '{"test":true}'::jsonb, null, 'cap-test-complete', false
  ),
  'the second existing worker can finish without being interrupted by the lower cap'
);

select extensions.ok(
  (select count(*) = 0 from public.owner_agent_tasks
   where owner_id = '11111111-1111-4111-8111-111111111111'
     and status = 'PROCESSING' and lock_expires_at > now()),
  'both existing tasks can finish and release their active leases'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('11111111-1111-4111-8111-111111111111'::uuid, 'test-worker-a4', 90)).id)
    = (select id from public.owner_agent_tasks where task_key = 'cap-test-d'),
  'new work becomes claimable once active tasks fall below the lowered cap'
);

select extensions.ok(
  (select (public.owner_agent_claim_task('22222222-2222-4222-8222-222222222222'::uuid, 'test-worker-b1', 90)).id)
    = (select id from public.owner_agent_tasks where task_key = 'cap-test-c'),
  'OWNER B can claim independently while OWNER A is at its own cap'
);

delete from auth.users
where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

select * from extensions.finish();

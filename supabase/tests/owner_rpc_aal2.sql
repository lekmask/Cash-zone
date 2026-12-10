-- Structural regression tests for the sensitive OWNER RPC AAL2 migration.
-- This file runs only in the disposable local Supabase test database.
-- Runtime AAL1/AAL2 behavior is exercised below with isolated JWT claim fixtures.
-- Real browser MFA enrollment and authenticated-session acceptance remain separate.

create extension if not exists pgtap with schema extensions;
select extensions.plan(24);

-- Runtime JWT-claim fixtures are created only in the disposable local test database.
-- The auth.users trigger creates the matching profile and wallets.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('00000000-0000-4000-8000-00000000a201','authenticated','authenticated',
   'cashzone-aal2-owner-fixture@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('00000000-0000-4000-8000-00000000a202','authenticated','authenticated',
   'cashzone-aal2-user-fixture@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now())
on conflict (id) do nothing;

select extensions.is(
  (select count(*)::integer from public.wallets
   where user_id='00000000-0000-4000-8000-00000000a201'),
  3,
  'new auth signup creates exactly three wallets'
);

select extensions.is(
  (select count(*)::integer from public.wallets
   where user_id='00000000-0000-4000-8000-00000000a201'
     and wallet_type in ('FREE','POKER','REWARD') and balance <> 0),
  0,
  'new signup wallets are created with zero balances'
);

update public.profiles
set role='OWNER'
where id='00000000-0000-4000-8000-00000000a201';

insert into public.owner_account_members(owner_id,member_user_id)
values (
  '00000000-0000-4000-8000-00000000a201',
  '00000000-0000-4000-8000-00000000a201'
)
on conflict (member_user_id) do nothing;



select extensions.ok(
  to_regprocedure('public.is_owner_aal2()') is not null,
  'the AAL2 OWNER guard exists'
);

select extensions.ok(
  has_function_privilege('authenticated', 'public.is_owner_aal2()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.is_owner_aal2()', 'EXECUTE'),
  'authenticated can execute the AAL2 helper while anon is denied'
);

select extensions.ok(
  has_function_privilege('service_role', 'public.record_referral_commission(uuid,uuid,numeric,numeric,text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.record_referral_commission(uuid,uuid,numeric,numeric,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.record_referral_commission(uuid,uuid,numeric,numeric,text)', 'EXECUTE')
  and position('auth.jwt()' in pg_get_functiondef('public.record_referral_commission(uuid,uuid,numeric,numeric,text)'::regprocedure)) > 0
  and position('->> ''role''' in pg_get_functiondef('public.record_referral_commission(uuid,uuid,numeric,numeric,text)'::regprocedure)) > 0
  and position('public.is_owner_aal2()' in pg_get_functiondef('public.record_referral_commission(uuid,uuid,numeric,numeric,text)'::regprocedure)) = 0,
  'referral commission stays backend-only and uses a service-role guard, not user AAL2'
);

select extensions.ok(
  (
    select count(*) = 15
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.proname = any(array[
        'approve_mission','configure_wheel','owner_adjust_wallet',
        'owner_delete_gift_card','owner_delete_mission','owner_list_users',
        'owner_list_withdrawals','owner_review_mission','owner_review_withdrawal',
        'owner_save_gift_card','owner_save_mission','owner_set_catalog_active',
        'owner_set_user_role','owner_set_user_suspended',
        'set_user_jurisdiction'
      ])
      and position('public.is_owner_aal2()' in pg_get_functiondef(p.oid)) > 0
  ),
  'all 15 targeted SECURITY DEFINER RPCs enforce the AAL2 OWNER guard'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and p.prosecdef
      and p.provolatile = 's'
  ),
  'the AAL2 helper is SECURITY DEFINER and STABLE'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and p.proconfig @> ARRAY['search_path=""']::text[]
  ),
  'the AAL2 helper has an empty search_path'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and position('auth.uid()' in pg_get_functiondef(p.oid)) > 0
      and position('auth.jwt()' in pg_get_functiondef(p.oid)) > 0
      and position('aal2' in pg_get_functiondef(p.oid)) > 0
  ),
  'the AAL2 helper checks the authenticated user and JWT assurance level'
);

select extensions.ok(
  exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.oid = 'public.is_owner_aal2()'::regprocedure
      and position('public.profiles' in pg_get_functiondef(p.oid)) > 0
      and position('OWNER' in pg_get_functiondef(p.oid)) > 0
  ),
  'the AAL2 helper verifies the OWNER role in public.profiles'
);

-- Runtime behavior: claims are simulated in this isolated disposable database.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a201',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a201","role":"authenticated","aal":"aal1"}',false);
select extensions.is(
  public.is_owner_aal2(),
  false,
  'OWNER with AAL1 is denied by the runtime helper'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a201',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a201","role":"authenticated","aal":"aal2"}',false);
select extensions.is(
  public.is_owner_aal2(),
  true,
  'OWNER with AAL2 is accepted by the runtime helper'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a202',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a202","role":"authenticated","aal":"aal2"}',false);
select extensions.is(
  public.is_owner_aal2(),
  false,
  'non-OWNER with AAL2 is denied by the runtime helper'
);

select extensions.throws_ok(
  $$select * from public.owner_list_users('')$$,
  'P0001',
  'Accès réservé au propriétaire',
  'OWNER AAL1 is denied by a sensitive OWNER RPC'
);

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000a201',false);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-00000000a201","role":"authenticated","aal":"aal2"}',false);
select extensions.lives_ok(
  $$select * from public.owner_list_users('')$$,
  'OWNER AAL2 can invoke a sensitive read-only OWNER RPC'
);

select set_config('request.jwt.claim.sub','',false);
select set_config('request.jwt.claims','{}',false);
select extensions.is(
  public.is_owner_aal2(),
  false,
  'unauthenticated session is denied by the runtime helper'
);

select extensions.is(
  (
    to_regclass('public.owner_agent_task_events') is not null
    and to_regclass('public.owner_agent_runtime_runs') is not null
    and to_regclass('public.owner_agent_scheduler_runs') is not null
  ),
  true,
  'all OWNER runtime and scheduler ledgers exist after migration replay'
);

select extensions.ok(
  has_table_privilege('service_role', 'public.owner_agent_task_events', 'SELECT')
  and has_table_privilege('service_role', 'public.owner_agent_task_events', 'INSERT')
  and not has_table_privilege('service_role', 'public.owner_agent_task_events', 'UPDATE')
  and not has_table_privilege('service_role', 'public.owner_agent_task_events', 'DELETE')
  and has_table_privilege('service_role', 'public.owner_agent_runtime_runs', 'UPDATE')
  and has_table_privilege('service_role', 'public.owner_agent_scheduler_runs', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.owner_agent_task_events', 'SELECT')
  and not has_table_privilege('anon', 'public.owner_agent_scheduler_runs', 'SELECT'),
  'runtime ledgers enforce service-role-only least-privilege grants'
);

select extensions.ok(
  has_function_privilege('service_role', 'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)', 'EXECUTE')
  and has_function_privilege('service_role', 'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)', 'EXECUTE')
  and position('public.owner_account_members' in pg_get_functiondef('public.owner_agent_owner_submit_task(uuid,uuid,uuid,text,text,text,text,text)'::regprocedure)) > 0
  and position('public.owner_account_members' in pg_get_functiondef('public.owner_agent_owner_transition_task(uuid,uuid,uuid,text,text,text)'::regprocedure)) > 0,
  'OWNER task command RPCs are service-role-only and verify actor workspace membership'
);

select extensions.ok(
  (
    select count(*) = 3
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = any(array[
        'owner_agent_task_events', 'owner_agent_runtime_runs', 'owner_agent_scheduler_runs'
      ])
      and c.relrowsecurity
  ),
  'all OWNER runtime ledgers have row-level security enabled'
);


select extensions.ok(
  position('automation.runtime_status = ''ACTIVE''' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0,
  'task claims require the global automation agent to be explicitly ACTIVE'
);

select extensions.ok(
  position('target_agent.runtime_status = ''ACTIVE''' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0,
  'task claims require the assigned agent to be explicitly ACTIVE before its attempt is incremented'
);

select extensions.ok(
  position('ai_agent_permission_grants' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0
  and position('workflow.run' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0
  and position('tools.invoke.read' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0
  and position('models.select' in
    pg_get_functiondef('public.owner_agent_claim_task(uuid,text,integer)'::regprocedure)) > 0,
  'task claims require active catalogued permissions for the orchestrator and assigned agent'
);

select extensions.ok(
  has_function_privilege('service_role', 'public.owner_agent_claim_task(uuid,text,integer)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.owner_agent_claim_task(uuid,text,integer)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.owner_agent_claim_task(uuid,text,integer)', 'EXECUTE'),
  'the gated task claim RPC remains service-role-only'
);

delete from auth.users
where id in (
  '00000000-0000-4000-8000-00000000a201',
  '00000000-0000-4000-8000-00000000a202'
);

select * from extensions.finish();

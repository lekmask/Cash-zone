-- Supplemental P0 counter-audit assertions for CASH ZONE OWNER security.
-- Runs only in the disposable local Supabase test database.
-- Runtime device/MFA acceptance remains a separate release gate.
create extension if not exists pgtap with schema extensions;
select extensions.plan(10);

select extensions.ok(
  to_regprocedure('public.is_owner_aal2()') is not null
  and has_function_privilege('authenticated','public.is_owner_aal2()','EXECUTE')
  and not has_function_privilege('anon','public.is_owner_aal2()','EXECUTE'),
  'AAL2 helper exists and is not callable by anon'
);

select extensions.ok(
  (select count(*) = 15
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.prosecdef
     and p.proname = any(array[
       'approve_mission','configure_wheel','owner_adjust_wallet',
       'owner_delete_gift_card','owner_delete_mission','owner_list_users',
       'owner_list_withdrawals','owner_review_mission','owner_review_withdrawal',
       'owner_save_gift_card','owner_save_mission','owner_set_catalog_active',
       'owner_set_user_role','owner_set_user_suspended','set_user_jurisdiction'
     ])
     and position('public.is_owner_aal2()' in pg_get_functiondef(p.oid)) > 0),
  'all 15 sensitive OWNER SECURITY DEFINER RPCs enforce AAL2'
);

select extensions.ok(
  has_function_privilege('service_role','public.record_referral_commission(uuid,uuid,numeric,numeric,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.record_referral_commission(uuid,uuid,numeric,numeric,text)','EXECUTE')
  and not has_function_privilege('anon','public.record_referral_commission(uuid,uuid,numeric,numeric,text)','EXECUTE')
  and position('auth.jwt()' in pg_get_functiondef('public.record_referral_commission(uuid,uuid,numeric,numeric,text)'::regprocedure)) > 0
  and position('->> ''role''' in pg_get_functiondef('public.record_referral_commission(uuid,uuid,numeric,numeric,text)'::regprocedure)) > 0,
  'referral commission is a backend-only service-role accounting RPC, not an interactive OWNER RPC'
);

select extensions.ok(
  (select count(*) >= 20
   from pg_policy pol join pg_class c on c.oid=pol.polrelid
   join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public'
     and (coalesce(pg_get_expr(pol.polqual,pol.polrelid),'') like '%is_owner_aal2()%'
       or coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') like '%is_owner_aal2()%')),
  'the OWNER/privileged RLS policy set has been migrated to the AAL2 helper'
);

select extensions.is(
  (select count(*)::integer
   from pg_policy pol join pg_class c on c.oid=pol.polrelid
   join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public'
     and (coalesce(pg_get_expr(pol.polqual,pol.polrelid),'') like '%is_owner()%'
       or coalesce(pg_get_expr(pol.polqual,pol.polrelid),'') like '%is_privileged()%'
       or coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') like '%is_owner()%'
       or coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'') like '%is_privileged()%')),
  0,
  'no public RLS policy retains the legacy OWNER/privileged helper'
);

select extensions.ok(
  position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)'::regprocedure
  ))) > 0
  and position('p_lease_seconds is null' in lower(pg_get_functiondef(
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)'::regprocedure
  ))) > 0,
  'both lease RPCs explicitly reject NULL durations'
);

select extensions.ok(
  not has_function_privilege('authenticated',
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)','EXECUTE')
  and not has_function_privilege('authenticated',
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)','EXECUTE')
  and has_function_privilege('service_role',
    'public.owner_agent_acquire_resource_lock(uuid,uuid,text,text,integer)','EXECUTE')
  and has_function_privilege('service_role',
    'public.owner_agent_heartbeat_task(uuid,uuid,text,integer)','EXECUTE'),
  'lease RPC execution remains restricted to service_role'
);

select extensions.ok(
  position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0
  and position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) < position('update public.wallets' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))),
  'missing POKER wallet is rejected before the first balance update'
);

select extensions.ok(
  position('for update' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > 0
  and position('insert into public.transactions' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))) > position('if v_poker.id is null then' in lower(pg_get_functiondef(
    'public.convert_free_to_poker(numeric)'::regprocedure
  ))),
  'both wallet rows are locked and confirmed before transaction rows are written'
);

select extensions.ok(
  to_regprocedure('public.owner_reconcile_manifest_roles(uuid)') is not null
  and not has_function_privilege('anon','public.owner_reconcile_manifest_roles(uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_reconcile_manifest_roles(uuid)','EXECUTE')
  and not has_function_privilege('service_role','public.owner_reconcile_manifest_roles(uuid)','EXECUTE'),
  'manifest reconciliation is not executable by runtime API roles'
);

select * from extensions.finish();

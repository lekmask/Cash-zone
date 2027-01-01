-- pgTAP checks for the dedicated SHARED-only research worker.
-- Executed only against the disposable local Supabase database.
create extension if not exists pgtap with schema extensions;
select extensions.plan(9);

select extensions.ok(
  to_regprocedure('public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)') is not null,
  'research report writer exists'
);

select extensions.ok(
  (select count(*) = 3
   from pg_proc
   where oid in (
     'public.owner_agent_claim_research_task(uuid,text,integer)'::regprocedure,
     'public.owner_agent_get_shared_research_idea(uuid,uuid,text,uuid)'::regprocedure,
     'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
   )
   and position('COALESCE(CURRENT_SETTING(' in upper(pg_get_functiondef(oid))) > 0),
  'all service-role-only RPCs reject a missing role claim instead of allowing SQL NULL to bypass the guard'
);

select extensions.ok(
  position('FOR UPDATE' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0,
  'report writer locks the task row while validating the lease'
);

select extensions.ok(
  position('STATUS = ''SHARED''' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0
  and position('FOR SHARE' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0
  and position('FOR KEY SHARE' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) = 0,
  'report writer blocks concurrent status changes while appending a SHARED idea'
);

select extensions.ok(
  not has_function_privilege('authenticated',
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)','EXECUTE')
  and has_function_privilege('service_role',
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)','EXECUTE'),
  'only service_role can invoke the report writer'
);

select extensions.ok(
  position('aal2' in lower(coalesce((select pg_get_expr(polwithcheck, polrelid)
    from pg_policy where polname='owner_revenue_ideas_owner_insert'
      and polrelid='public.owner_revenue_ideas'::regclass), ''))) > 0,
  'direct idea insertion policy requires OWNER AAL2'
);

select extensions.ok(
  position('LOCKED_BY = P_WORKER_ID' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0
  and position('LOCK_EXPIRES_AT >' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0,
  'report writer validates worker identity and unexpired lease'
);

select extensions.ok(
  position('IF V_REPORT_ID IS NULL THEN' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0
  and position('FROM PUBLIC.OWNER_AGENT_RESEARCH_REPORTS' in upper(pg_get_functiondef(
    'public.owner_agent_record_research_report(uuid,uuid,text,uuid,jsonb,jsonb)'::regprocedure
  ))) > 0,
  'idempotent retries return the original report rather than NULL'
);


select extensions.ok(
  position('current_owner_account_id' in lower(coalesce((select pg_get_expr(polqual, polrelid)
    from pg_policy where polname='owner_revenue_ideas_owner_read'
      and polrelid='public.owner_revenue_ideas'::regclass), ''))) > 0
  and position('is_owner_aal2()' in lower(coalesce((select pg_get_expr(polqual, polrelid)
    from pg_policy where polname='owner_revenue_ideas_owner_read'
      and polrelid='public.owner_revenue_ideas'::regclass), ''))) > 0
  and position('current_owner_account_id' in lower(coalesce((select pg_get_expr(polqual, polrelid)
    from pg_policy where polname='owner_agent_research_reports_owner_read'
      and polrelid='public.owner_agent_research_reports'::regclass), ''))) > 0
  and position('is_owner_aal2()' in lower(coalesce((select pg_get_expr(polqual, polrelid)
    from pg_policy where polname='owner_agent_research_reports_owner_read'
      and polrelid='public.owner_agent_research_reports'::regclass), ''))) > 0
  and position('current_owner_account_id' in lower(coalesce((select pg_get_expr(polwithcheck, polrelid)
    from pg_policy where polname='owner_revenue_ideas_owner_insert'
      and polrelid='public.owner_revenue_ideas'::regclass), ''))) > 0
  and position('is_owner_aal2()' in lower(coalesce((select pg_get_expr(polwithcheck, polrelid)
    from pg_policy where polname='owner_revenue_ideas_owner_insert'
      and polrelid='public.owner_revenue_ideas'::regclass), ''))) > 0,
  'research policies use canonical OWNER membership resolver and AAL2 helper'
);

select * from extensions.finish();

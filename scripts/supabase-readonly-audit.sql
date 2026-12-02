-- CASH ZONE read-only security and readiness inventory.
-- Safe to run with a read-only database role. No INSERT/UPDATE/DELETE/DDL.
-- Review output; do not copy credentials or personal user records into logs.

-- 1) Public tables: RLS and policy count.
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced,
  count(p.policyname)::int as policy_count
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policies p
  on p.schemaname = n.nspname and p.tablename = c.relname
where n.nspname = 'public' and c.relkind = 'r'
group by n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
order by c.relname;

-- 2) SECURITY DEFINER functions reachable by API roles.
-- Source markers are indicators for manual review, not proof of authorization.
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_execute,
  (pg_get_functiondef(p.oid) ilike '%set search_path%') as pins_search_path,
  (pg_get_functiondef(p.oid) ilike '%auth.uid()%') as checks_auth_uid,
  (pg_get_functiondef(p.oid) ilike '%is_owner()%') as references_owner_guard,
  (pg_get_functiondef(p.oid) ilike '%is_privileged()%') as references_privileged_guard
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef
order by p.proname;

-- 3) Tables with more than one permissive policy for the same command.
-- PostgreSQL combines permissive policies with OR; inspect each expression.
select
  schemaname,
  tablename,
  cmd,
  count(*)::int as policy_count,
  array_agg(policyname order by policyname) as policy_names
from pg_policies
where schemaname = 'public'
group by schemaname, tablename, cmd
having count(*) > 1
order by tablename, cmd;

-- 4) Public tables with RLS enabled but no policies.
-- This usually blocks direct API access; confirm that server-side-only access is intended.
select n.nspname as schema_name, c.relname as table_name
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relrowsecurity
  and not exists (
    select 1 from pg_policies p
    where p.schemaname = n.nspname and p.tablename = c.relname
  )
order by c.relname;

-- 5) Operational data counts only; no personal or financial row contents.
select 'missions' as table_name, count(*)::bigint as row_count from public.missions
union all select 'mission_completions', count(*)::bigint from public.mission_completions
union all select 'gift_cards', count(*)::bigint from public.gift_cards
union all select 'advertisements', count(*)::bigint from public.advertisements
union all select 'referrals', count(*)::bigint from public.referrals
union all select 'withdrawals', count(*)::bigint from public.withdrawals
order by table_name;

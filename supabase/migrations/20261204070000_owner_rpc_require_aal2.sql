-- Require a verified AAL2 session for sensitive OWNER RPCs.
-- This migration is prepared on an isolated audit branch; do not apply to production
-- until the owner has enrolled MFA and the positive/negative tests have passed.

create or replace function public.is_owner_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from public.profiles p
       where p.id = auth.uid()
         and p.role = 'OWNER'
     );
$$;

revoke all on function public.is_owner_aal2() from public, anon;
grant execute on function public.is_owner_aal2() to authenticated, service_role;

-- Only privileged RPCs are tightened here. Read-only RLS helpers are left alone
-- so ordinary OWNER navigation and profile access are not accidentally blocked.
do $$
declare
  r record;
  v_definition text;
  v_changed boolean;
  v_count integer := 0;
  v_targets text[] := array[
    'approve_mission',
    'configure_wheel',
    'owner_adjust_wallet',
    'owner_delete_gift_card',
    'owner_delete_mission',
    'owner_list_users',
    'owner_list_withdrawals',
    'owner_review_mission',
    'owner_review_withdrawal',
    'owner_save_gift_card',
    'owner_save_mission',
    'owner_set_catalog_active',
    'owner_set_user_role',
    'owner_set_user_suspended',
    'record_referral_commission',
    'set_user_jurisdiction'
  ];
begin
  for r in
    select p.oid, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = any(v_targets)
      and p.prosecdef
  loop
    v_definition := pg_get_functiondef(r.oid);
    v_changed := false;

    if position('public.is_owner()' in v_definition) > 0 then
      v_definition := replace(v_definition, 'public.is_owner()', 'public.is_owner_aal2()');
      v_changed := true;
    end if;
    if position('public.is_privileged()' in v_definition) > 0 then
      v_definition := replace(v_definition, 'public.is_privileged()', 'public.is_owner_aal2()');
      v_changed := true;
    end if;

    if not v_changed then
      raise exception 'Expected OWNER guard not found in public.%', r.proname;
    end if;

    execute v_definition;
    v_count := v_count + 1;
  end loop;

  if v_count <> cardinality(v_targets) then
    raise exception 'Expected % OWNER RPC definitions, found %',
      cardinality(v_targets), v_count;
  end if;
end;
$$;

comment on function public.is_owner_aal2() is
  'True only for the authenticated OWNER when the JWT assurance level is aal2.';

-- Require a verified AAL2 session for sensitive OWNER RPCs.
-- This migration must pass disposable local replay and positive/negative OWNER tests
-- before any production application. Preserve the live owner_account_members guard.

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
       from public.owner_account_members m
       join public.profiles p on p.id = m.member_user_id
       where m.member_user_id = auth.uid()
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

-- Referral commission is a backend-only accounting operation, not a user OWNER RPC.
-- service_role calls have no authenticated user AAL2 context; enforce the service role
-- here and keep EXECUTE unavailable to anon/authenticated.
create or replace function public.record_referral_commission(
  p_referrer uuid,
  p_referred uuid,
  p_gross numeric,
  p_rate numeric,
  p_reference text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_commission numeric(20,6);
  v_wallet public.wallets%rowtype;
begin
  if coalesce(auth.jwt() ->> 'role', '') is distinct from 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_gross < 0 or p_rate < 0 or p_rate > 100 then
    raise exception 'Valeurs de commission invalides';
  end if;
  if exists(select 1 from public.referral_commissions where reference=p_reference) then
    return;
  end if;
  v_commission := p_gross * p_rate / 100;
  insert into public.referral_commissions(referrer_id,referred_id,gross_revenue,commission,reference)
  values(p_referrer,p_referred,p_gross,v_commission,p_reference);
  select * into v_wallet from public.wallets
    where user_id=p_referrer and wallet_type='REWARD' for update;
  update public.wallets set balance=balance+v_commission,updated_at=now() where id=v_wallet.id;
  insert into public.transactions(user_id,wallet_type,kind,amount,balance_after,reference)
  values(p_referrer,'REWARD','REFERRAL_COMMISSION',v_commission,v_wallet.balance+v_commission,p_reference);
end
$function$;

revoke all on function public.record_referral_commission(uuid,uuid,numeric,numeric,text)
  from public, anon, authenticated;
grant execute on function public.record_referral_commission(uuid,uuid,numeric,numeric,text)
  to service_role;

-- Enforce AAL2 on every existing RLS policy that grants OWNER/privileged access.
-- Preserve the rest of each predicate (for example, own-row access) unchanged.
do $$
declare
  r record;
  v_using text;
  v_check text;
  v_sql text;
begin
  for r in
    select pol.polname,
           n.nspname as schema_name,
           c.relname as table_name,
           pol.polcmd,
           pg_get_expr(pol.polqual, pol.polrelid) as using_expr,
           pg_get_expr(pol.polwithcheck, pol.polrelid) as check_expr
    from pg_policy pol
    join pg_class c on c.oid = pol.polrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and (
        coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%is_owner()%'
        or coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') like '%is_privileged()%'
        or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%is_owner()%'
        or coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') like '%is_privileged()%'
      )
  loop
    v_using := replace(replace(r.using_expr, 'is_owner()', 'public.is_owner_aal2()'),
                       'is_privileged()', 'public.is_owner_aal2()');
    v_check := replace(replace(r.check_expr, 'is_owner()', 'public.is_owner_aal2()'),
                       'is_privileged()', 'public.is_owner_aal2()');

    v_sql := format('ALTER POLICY %I ON %I.%I', r.polname, r.schema_name, r.table_name);
    if r.polcmd in ('*', 'r', 'w', 'd') and v_using is not null then
      v_sql := v_sql || format(' USING (%s)', v_using);
    end if;
    if r.polcmd in ('*', 'a', 'w') then
      -- PostgreSQL defaults WITH CHECK to USING for ALL/UPDATE policies.
      -- Preserve that behavior when pg_policy.polwithcheck is NULL.
      v_check := coalesce(v_check, v_using);
      if v_check is not null then
        v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
      end if;
    end if;
    execute v_sql;
  end loop;
end;
$$;

comment on function public.is_owner_aal2() is
  'True only for a member of the OWNER account with a JWT assurance level of aal2.';

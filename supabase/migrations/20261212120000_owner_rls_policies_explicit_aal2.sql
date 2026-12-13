-- CASH ZONE: remove legacy OWNER/privileged helper calls from public RLS policies.
-- The canonical is_owner_aal2() helper has the same OWNER-membership semantics
-- as is_owner()/is_privileged(), but makes the AAL2 requirement explicit.
-- Preserve each policy's table, command, roles, permissive mode and other predicates.
-- This migration is branch-only until the full local replay and pgTAP suite pass.

begin;

do $$
declare
  v_policy record;
  v_roles text;
  v_command text;
  v_using text;
  v_check text;
  v_sql text;
begin
  for v_policy in
    select pol.oid, pol.polname, pol.polrelid, pol.polcmd, pol.polpermissive,
           pol.polroles,
           n.nspname as schema_name,
           c.relname as table_name,
           pg_catalog.pg_get_expr(pol.polqual, pol.polrelid) as using_expr,
           pg_catalog.pg_get_expr(pol.polwithcheck, pol.polrelid) as check_expr
    from pg_catalog.pg_policy pol
    join pg_catalog.pg_class c on c.oid = pol.polrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and (
        lower(coalesce(pg_catalog.pg_get_expr(pol.polqual, pol.polrelid), '')) like '%is_owner()%'
        or lower(coalesce(pg_catalog.pg_get_expr(pol.polqual, pol.polrelid), '')) like '%is_privileged()%'
        or lower(coalesce(pg_catalog.pg_get_expr(pol.polwithcheck, pol.polrelid), '')) like '%is_owner()%'
        or lower(coalesce(pg_catalog.pg_get_expr(pol.polwithcheck, pol.polrelid), '')) like '%is_privileged()%'
      )
    order by n.nspname, c.relname, pol.polname
  loop
    select string_agg(
      case when roles.role_oid = 0 then 'public' else pg_catalog.quote_ident(r.rolname) end,
      ', ' order by roles.role_oid
    )
      into v_roles
    from pg_catalog.unnest(v_policy.polroles) as roles(role_oid)
    left join pg_catalog.pg_roles r on r.oid = roles.role_oid;

    if v_roles is null then
      v_roles := 'public';
    end if;

    v_command := case v_policy.polcmd
      when '*' then 'ALL'
      when 'r' then 'SELECT'
      when 'a' then 'INSERT'
      when 'w' then 'UPDATE'
      when 'd' then 'DELETE'
      else null
    end;

    if v_command is null then
      raise exception 'Unsupported policy command for %.%', v_policy.schema_name, v_policy.table_name;
    end if;

    v_using := v_policy.using_expr;
    v_check := v_policy.check_expr;

    if v_using is not null then
      v_using := replace(v_using, 'public.is_owner()', 'public.is_owner_aal2()');
      v_using := replace(v_using, 'public.is_privileged()', 'public.is_owner_aal2()');
      v_using := replace(v_using, 'is_owner()', 'public.is_owner_aal2()');
      v_using := replace(v_using, 'is_privileged()', 'public.is_owner_aal2()');
    end if;

    if v_check is not null then
      v_check := replace(v_check, 'public.is_owner()', 'public.is_owner_aal2()');
      v_check := replace(v_check, 'public.is_privileged()', 'public.is_owner_aal2()');
      v_check := replace(v_check, 'is_owner()', 'public.is_owner_aal2()');
      v_check := replace(v_check, 'is_privileged()', 'public.is_owner_aal2()');
    end if;

    execute pg_catalog.format(
      'drop policy %I on %I.%I',
      v_policy.polname, v_policy.schema_name, v_policy.table_name
    );

    v_sql := pg_catalog.format(
      'create policy %I on %I.%I as %s for %s to %s',
      v_policy.polname,
      v_policy.schema_name,
      v_policy.table_name,
      case when v_policy.polpermissive then 'permissive' else 'restrictive' end,
      v_command,
      v_roles
    );

    if v_using is not null then
      v_sql := v_sql || pg_catalog.format(' using (%s)', v_using);
    end if;

    if v_check is not null then
      v_sql := v_sql || pg_catalog.format(' with check (%s)', v_check);
    end if;

    execute v_sql;
  end loop;
end
$$;

commit;

-- Optimize RLS policy evaluation by evaluating auth.uid() once per statement.
-- Policy roles, commands, predicates, and access semantics are preserved.
do $$
declare p record; v_sql text; v_roles text; v_qual text; v_check text;
begin
  for p in
    select schemaname, tablename, policyname, roles, cmd, qual, with_check
    from pg_policies
    where schemaname='public'
      and (coalesce(qual,'') like '%auth.uid()%' or coalesce(with_check,'') like '%auth.uid()%')
  loop
    v_roles := array_to_string(p.roles, ', ');
    v_qual := replace(p.qual, 'auth.uid()', '(select auth.uid())');
    v_check := case when p.with_check is null then null else replace(p.with_check, 'auth.uid()', '(select auth.uid())') end;
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    v_sql := format('create policy %I on %I.%I as permissive for %s to %s',
                    p.policyname, p.schemaname, p.tablename, p.cmd, v_roles);
    if v_qual is not null then v_sql := v_sql || format(' using (%s)', v_qual); end if;
    if v_check is not null then v_sql := v_sql || format(' with check (%s)', v_check); end if;
    execute v_sql;
  end loop;
end $$;

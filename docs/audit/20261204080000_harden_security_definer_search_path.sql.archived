-- Harden every public SECURITY DEFINER function against search_path shadowing.
-- Keep pg_temp explicitly last; client roles cannot CREATE in public.
set local search_path = pg_catalog;

do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and p.proname <> 'is_owner_aal2' -- preserve the helper's required empty search_path
  loop
    execute format(
      'alter function %s set search_path to pg_catalog, public, auth, pg_temp',
      r.signature
    );
  end loop;
end;
$$;

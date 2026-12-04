-- Harden every public SECURITY DEFINER function against search_path shadowing.
-- Keep pg_temp explicitly last; client roles cannot CREATE in public.
-- The AAL2 helper qualifies every relation/function reference, so it remains
-- safe with the same fixed path as the other public SECURITY DEFINER routines.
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
  loop
    execute format(
      'alter function %s set search_path to pg_catalog, public, auth, pg_temp',
      r.signature
    );
  end loop;
end;
$$;

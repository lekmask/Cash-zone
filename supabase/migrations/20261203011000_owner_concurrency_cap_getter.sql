-- Read-only getter for the authenticated OWNER's own concurrency cap.
create or replace function public.owner_agent_get_concurrency_cap()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_owner_id uuid;
  v_cap integer;
begin
  if coalesce(auth.role(), '') = 'service_role' then
    raise exception 'Use the service-side settings query for administrative access';
  end if;
  v_owner_id := auth.uid();
  if v_owner_id is null or not exists (
    select 1 from public.profiles where id = v_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER account required';
  end if;
  select max_concurrent_tasks into v_cap
  from public.owner_agent_concurrency_settings
  where owner_id = v_owner_id;
  return coalesce(v_cap, 2);
end
$function$;

revoke all on function public.owner_agent_get_concurrency_cap() from public, anon;
grant execute on function public.owner_agent_get_concurrency_cap() to authenticated;
comment on function public.owner_agent_get_concurrency_cap() is
  'Returns only the current authenticated OWNER own concurrency cap; defaults to 2.';

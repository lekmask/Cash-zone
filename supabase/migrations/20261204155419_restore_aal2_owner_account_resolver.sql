-- CASH ZONE production parity repair.
-- The deployed frontend calls current_owner_account_id(), but that RPC was
-- absent from the production schema. Keep Telegram and email linked to the
-- same Supabase Auth user; do not merge identities, wallets, or balances.
-- OWNER-only actions require a verified AAL2 session.

begin;

create or replace function public.is_owner_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select auth.uid() is not null
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from public.profiles p
       where p.id = auth.uid()
         and p.role = 'OWNER'
     );
$function$;

revoke all on function public.is_owner_aal2() from public, anon;
grant execute on function public.is_owner_aal2() to authenticated, service_role;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select public.is_owner_aal2();
$function$;

revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated, service_role;

create or replace function public.current_owner_account_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select p.id
  from public.profiles p
  where p.id = auth.uid()
    and p.role = 'OWNER'
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
  limit 1;
$function$;

revoke all on function public.current_owner_account_id() from public, anon;
grant execute on function public.current_owner_account_id() to authenticated, service_role;

comment on function public.current_owner_account_id() is
  'Returns the authenticated OWNER user UUID only for an AAL2 session. Telegram identity must be linked to this same Auth user; never merges user or wallet records.';

commit;

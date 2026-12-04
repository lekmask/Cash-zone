-- CASH ZONE: shared owner identity for Lek + Jenny Wap.
-- Canonical owner data remains under Lek's existing owner_id. Both Auth identities
-- stay separate; wallets, balances, transactions, and profile IDs are not merged.
-- Every client-facing privileged path requires an AAL2 JWT.

begin;

create table if not exists public.owner_account_members (
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint owner_account_members_owner_member_check check (owner_id <> '00000000-0000-0000-0000-000000000000')
);

alter table public.owner_account_members enable row level security;
revoke all on table public.owner_account_members from public, anon, authenticated;
grant all on table public.owner_account_members to service_role;

-- The OWNER account is shared at the authorization layer only. Do not copy
-- or consolidate any user financial or activity records.
update public.profiles
set role = 'OWNER'
where id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
  and role in ('USER', 'OWNER');

do $$
begin
  if not exists (
    select 1 from public.profiles
    where id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
      and role = 'OWNER'
  ) then
    raise exception 'Lek profile is missing or cannot be promoted to OWNER';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = '4e620104-e386-4f47-986e-7d063bbf0985'
      and role = 'OWNER'
  ) then
    raise exception 'Jenny Wap profile is missing or is not OWNER';
  end if;
end
$$;

insert into public.owner_account_members(owner_id, member_user_id)
values
  ('217fdcca-fdda-4231-ab64-9e6f6b6a2392', '217fdcca-fdda-4231-ab64-9e6f6b6a2392'),
  ('217fdcca-fdda-4231-ab64-9e6f6b6a2392', '4e620104-e386-4f47-986e-7d063bbf0985')
on conflict (member_user_id) do nothing;

do $$
begin
  if exists (
    select 1
    from public.owner_account_members
    where member_user_id in (
      '217fdcca-fdda-4231-ab64-9e6f6b6a2392',
      '4e620104-e386-4f47-986e-7d063bbf0985'
    )
    group by member_user_id
    having count(*) <> 1
  ) or (
    select count(*) from public.owner_account_members
    where owner_id = '217fdcca-fdda-4231-ab64-9e6f6b6a2392'
      and member_user_id in (
        '217fdcca-fdda-4231-ab64-9e6f6b6a2392',
        '4e620104-e386-4f47-986e-7d063bbf0985'
      )
  ) <> 2 then
    raise exception 'Owner account membership conflicts with the expected two identities';
  end if;
end
$$;

-- is_owner() now requires a verified AAL2 session. This protects existing
-- SECURITY DEFINER RPCs that already rely on this helper.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'OWNER'
      and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  );
$function$;

create or replace function public.current_owner_account_id()
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
  select m.owner_id
  from public.owner_account_members m
  join public.profiles p on p.id = m.member_user_id
  where m.member_user_id = (select auth.uid())
    and p.role = 'OWNER'
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
  limit 1;
$function$;

revoke all on function public.current_owner_account_id() from public, anon;
grant execute on function public.current_owner_account_id() to authenticated, service_role;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated, service_role;

-- All OWNER-owned records stay under the canonical Lek UUID. Both authenticated
-- accounts see/manage that same owner workspace only after AAL2.
drop policy if exists "owner manage agent tasks" on public.owner_agent_tasks;
create policy "owner manage agent tasks" on public.owner_agent_tasks
for all to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner read foreman messages" on public.owner_agent_messages;
create policy "owner read foreman messages" on public.owner_agent_messages
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner send foreman messages" on public.owner_agent_messages;
create policy "owner send foreman messages" on public.owner_agent_messages
for insert to authenticated
with check (
  public.is_owner()
  and owner_id = public.current_owner_account_id()
  and sender_key = 'owner'
  and recipient_key = 'owner-control-agent'
);

drop policy if exists "owner update foreman messages" on public.owner_agent_messages;
create policy "owner update foreman messages" on public.owner_agent_messages
for update to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_read on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_read
on public.owner_agent_runtime_settings
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_insert on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_insert
on public.owner_agent_runtime_settings
for insert to authenticated
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists owner_agent_runtime_settings_owner_update on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_update
on public.owner_agent_runtime_settings
for update to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner only bonuses" on public.owner_bonuses;
create policy "owner only bonuses" on public.owner_bonuses
for all to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id())
with check (public.is_owner() and owner_id = public.current_owner_account_id());

drop policy if exists "owner own bonuses" on public.owner_bonuses;
create policy "owner own bonuses" on public.owner_bonuses
for select to authenticated
using (public.is_owner() and owner_id = public.current_owner_account_id());

comment on table public.owner_account_members is
  'Maps distinct authenticated identities to one canonical CASH ZONE OWNER workspace; does not merge wallets or financial histories.';

commit;

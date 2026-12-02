create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.profiles
    where id=auth.uid() and role='OWNER'
  );
$$;

drop policy if exists "privileged owner bonuses" on public.owner_bonuses;
create policy "owner only bonuses" on public.owner_bonuses
for all using (public.is_owner() and owner_id=auth.uid())
with check (public.is_owner() and owner_id=auth.uid());

drop policy if exists "own owner bonuses" on public.owner_bonuses;
create policy "owner own bonuses" on public.owner_bonuses
for select using (public.is_owner() and owner_id=auth.uid());

drop policy if exists "privileged partner revenue" on public.partner_revenues;
create policy "owner partner revenue" on public.partner_revenues
for all using (public.is_owner())
with check (public.is_owner());

drop policy if exists "privileged admin logs" on public.admin_logs;
create policy "owner admin logs" on public.admin_logs
for all using (public.is_owner())
with check (public.is_owner());

drop policy if exists "privileged read poker provider" on public.poker_provider_settings;
create policy "owner read poker provider" on public.poker_provider_settings
for select using (public.is_owner());

drop policy if exists "privileged manage poker provider" on public.poker_provider_settings;
create policy "owner manage poker provider" on public.poker_provider_settings
for all using (public.is_owner())
with check (public.is_owner());

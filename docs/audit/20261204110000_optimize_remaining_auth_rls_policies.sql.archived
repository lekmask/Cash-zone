-- Reduce per-row evaluation of auth helpers in the five policies reported by Supabase Advisor.
-- Predicate semantics and access boundaries remain unchanged.
begin;

drop policy if exists "cashzone mailbox visible to authenticated"
  on public.cashzone_mailboxes;
create policy "cashzone mailbox visible to authenticated"
  on public.cashzone_mailboxes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "cashzone messages participants can read"
  on public.cashzone_messages;
create policy "cashzone messages participants can read"
  on public.cashzone_messages
  for select
  to authenticated
  using (
    (select auth.uid()) = sender_id
    or (select auth.uid()) = recipient_id
  );

drop policy if exists "cashzone recipients update own message flags"
  on public.cashzone_messages;
create policy "cashzone recipients update own message flags"
  on public.cashzone_messages
  for update
  to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

drop policy if exists owner_agent_runtime_settings_owner_insert
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_insert
  on public.owner_agent_runtime_settings
  for insert
  to authenticated
  with check (
    (select auth.uid()) = owner_id
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'OWNER'
    )
  );

drop policy if exists owner_agent_runtime_settings_owner_update
  on public.owner_agent_runtime_settings;
create policy owner_agent_runtime_settings_owner_update
  on public.owner_agent_runtime_settings
  for update
  to authenticated
  using (
    (select auth.uid()) = owner_id
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'OWNER'
    )
  )
  with check (
    (select auth.uid()) = owner_id
    and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'OWNER'
    )
  );

commit;

-- Shared OWNER activity feed and permission-gated agent contributions.
-- Append-only ledger remains writable only by service_role; OWNER receives SELECT only.
alter table public.owner_agent_task_events
  drop constraint if exists owner_agent_task_events_event_type_check;

alter table public.owner_agent_task_events
  add constraint owner_agent_task_events_event_type_check
  check (event_type in (
    'ORDER_RECEIVED', 'ORDER_DEDUPLICATED', 'TASK_CLAIMED',
    'AGENT_SELECTED', 'AGENT_BLOCKED', 'EXECUTION_STARTED',
    'AGENT_EXECUTION_COMPLETED', 'AGENT_CONTRIBUTION',
    'EXECUTION_RETRIED', 'TASK_COMPLETED', 'TASK_FAILED',
    'TASK_CANCELLED', 'TASK_REQUEUED', 'RESULT_DELIVERED'
  ));

grant select on table public.owner_agent_task_events to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'owner_agent_task_events'
      and policyname = 'owner_agent_task_events_owner_read'
  ) then
    execute $policy$
      create policy owner_agent_task_events_owner_read
        on public.owner_agent_task_events
        for select to authenticated
        using (
          owner_id = public.current_owner_account_id()
          and exists (
            select 1 from public.profiles p
            where p.id = auth.uid() and p.role = 'OWNER'
          )
        )
    $policy$;
  end if;

  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'owner_agent_task_events'
     ) then
    execute 'alter publication supabase_realtime add table public.owner_agent_task_events';
  end if;
end $$;

comment on table public.owner_agent_task_events is
  'Append-only OWNER collaboration timeline. Authenticated OWNER sessions may read only their own rows; only service_role may append events.';

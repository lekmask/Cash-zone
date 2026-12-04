create table if not exists public.owner_agent_messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  channel_key text not null default 'foreman',
  sender_key text not null,
  recipient_key text not null default 'owner-control-agent',
  message_type text not null default 'MESSAGE'
    check (message_type in ('MESSAGE','TASK','ACK','STATUS','RESULT','ERROR')),
  body text not null check (length(btrim(body)) between 1 and 12000),
  status text not null default 'SENT'
    check (status in ('SENT','QUEUED','DELIVERED','PROCESSING','COMPLETED','FAILED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists owner_agent_messages_owner_channel_created_idx
  on public.owner_agent_messages (owner_id, channel_key, created_at desc);
create index if not exists owner_agent_messages_task_id_idx
  on public.owner_agent_messages (task_id) where task_id is not null;

alter table public.owner_agent_messages enable row level security;
alter table public.owner_agent_messages force row level security;

drop policy if exists "owner read foreman messages" on public.owner_agent_messages;
create policy "owner read foreman messages"
  on public.owner_agent_messages for select to authenticated
  using (public.is_owner() and owner_id = (select auth.uid()));

drop policy if exists "owner send foreman messages" on public.owner_agent_messages;
create policy "owner send foreman messages"
  on public.owner_agent_messages for insert to authenticated
  with check (
    public.is_owner()
    and owner_id = (select auth.uid())
    and sender_key = 'owner'
    and recipient_key = 'owner-control-agent'
  );

drop policy if exists "owner update foreman messages" on public.owner_agent_messages;
create policy "owner update foreman messages"
  on public.owner_agent_messages for update to authenticated
  using (public.is_owner() and owner_id = (select auth.uid()))
  with check (public.is_owner() and owner_id = (select auth.uid()));

grant select, insert, update on public.owner_agent_messages to authenticated;
revoke all on public.owner_agent_messages from anon;

alter table public.owner_agent_messages replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'owner_agent_messages'
  ) then
    alter publication supabase_realtime add table public.owner_agent_messages;
  end if;
end $$;

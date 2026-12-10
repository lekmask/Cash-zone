-- OCTOPUS shared identity and conversation store.
-- Additive, isolated tables. This migration is prepared only; never applied by this change.
create table if not exists public.octopus_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_account_id uuid not null,
  identity_key text not null default 'octopus_owner'
    check (identity_key = 'octopus_owner'),
  title text not null default 'OCTOPUS',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_user_id, identity_key),
  unique (id, owner_user_id)
);

create table if not exists public.octopus_events (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  conversation_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  surface text not null check (surface in ('cash_zone', 'owner_workspace')),
  event_type text not null check (event_type in ('USER_MESSAGE', 'ASSISTANT_MESSAGE', 'AGENT_REPORT', 'SYSTEM_EVENT')),
  actor_id text not null,
  source text not null default 'octopus_ui',
  content text not null check (length(content) between 1 and 12000),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint octopus_events_conversation_owner_fk
    foreign key (conversation_id, owner_user_id)
    references public.octopus_conversations(id, owner_user_id) on delete cascade,
  unique (owner_user_id, event_id)
);

create index if not exists octopus_events_conversation_created_idx
  on public.octopus_events(conversation_id, created_at asc, id asc);
create index if not exists octopus_events_owner_created_idx
  on public.octopus_events(owner_user_id, created_at desc);

alter table public.octopus_conversations enable row level security;
alter table public.octopus_events enable row level security;

drop policy if exists octopus_conversations_owner_read on public.octopus_conversations;
create policy octopus_conversations_owner_read
  on public.octopus_conversations for select to authenticated
  using (owner_user_id = (select auth.uid()));

drop policy if exists octopus_events_owner_read on public.octopus_events;
create policy octopus_events_owner_read
  on public.octopus_events for select to authenticated
  using (owner_user_id = (select auth.uid()));

revoke all on table public.octopus_conversations from public, anon, authenticated;
revoke all on table public.octopus_events from public, anon, authenticated;
grant select on table public.octopus_conversations to authenticated;
grant select on table public.octopus_events to authenticated;
grant all on table public.octopus_conversations to service_role;
grant all on table public.octopus_events to service_role;

comment on table public.octopus_conversations is
  'OCTOPUS canonical conversation identity shared by CASH ZONE and Owner Workspace. Service role writes; owner reads own row.';
comment on table public.octopus_events is
  'OCTOPUS append-only conversation event stream. Service role writes; owner reads own events. No direct client writes.';


-- Per-owner widget layout shared between the two OCTOPUS surfaces and devices.
create table if not exists public.octopus_widget_layouts (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  layout jsonb not null default
    '{"order":["status","memory","agents"],"visible":{"status":true,"memory":true,"agents":true}}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.octopus_widget_layouts enable row level security;
drop policy if exists octopus_widget_layouts_owner_read on public.octopus_widget_layouts;
create policy octopus_widget_layouts_owner_read
  on public.octopus_widget_layouts for select to authenticated
  using (owner_user_id = (select auth.uid()));

revoke all on table public.octopus_widget_layouts from public, anon, authenticated;
grant select on table public.octopus_widget_layouts to authenticated;
grant all on table public.octopus_widget_layouts to service_role;

comment on table public.octopus_widget_layouts is
  'Owner-scoped OCTOPUS widget order and visibility shared across the two UI surfaces. Service role writes; owner reads own layout.';

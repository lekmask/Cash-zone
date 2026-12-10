-- Persist CASH ZONE assistant conversations for the same authenticated account across devices.
-- OWNER conversations require an AAL2 session. User conversations remain isolated by auth.uid().
-- This migration does not touch wallets, balances, transactions, missions, or withdrawals.

create table if not exists public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assistant_scope text not null check (assistant_scope in ('user','owner')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, assistant_scope)
);

create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (length(btrim(content)) between 1 and 12000),
  created_at timestamptz not null default now(),
  unique (conversation_id, request_id, role)
);

create index if not exists assistant_messages_conversation_created_idx
  on public.assistant_messages (conversation_id, created_at, id);

alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages enable row level security;

revoke all on table public.assistant_conversations from public, anon, authenticated;
revoke all on table public.assistant_messages from public, anon, authenticated;
grant select on table public.assistant_conversations to authenticated;
grant select on table public.assistant_messages to authenticated;

drop policy if exists assistant_conversations_read_own on public.assistant_conversations;
create policy assistant_conversations_read_own
on public.assistant_conversations for select to authenticated
using (
  user_id = (select auth.uid())
  and (assistant_scope = 'user' or public.is_owner_aal2())
);

drop policy if exists assistant_messages_read_own on public.assistant_messages;
create policy assistant_messages_read_own
on public.assistant_messages for select to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.assistant_conversations c
    where c.id = assistant_messages.conversation_id
      and c.user_id = (select auth.uid())
      and (c.assistant_scope = 'user' or public.is_owner_aal2())
  )
);

create or replace function public.get_or_create_assistant_conversation(p_scope text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentification requise';
  end if;

  if p_scope = 'owner' then
    if not public.is_owner_aal2() then
      raise exception 'Session OWNER AAL2 requise';
    end if;
  elsif p_scope = 'user' then
    select p.role::text into v_role
    from public.profiles p
    where p.id = v_user_id;
    if v_role is distinct from 'USER' then
      raise exception 'Accès réservé au compte utilisateur';
    end if;
  else
    raise exception 'Type de conversation invalide';
  end if;

  insert into public.assistant_conversations (user_id, assistant_scope)
  values (v_user_id, p_scope)
  on conflict (user_id, assistant_scope)
  do update set updated_at = now()
  returning id into v_conversation_id;

  return v_conversation_id;
end;
$$;

create or replace function public.append_assistant_messages(
  p_conversation_id uuid,
  p_request_id uuid,
  p_user_content text,
  p_assistant_content text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_scope text;
  v_role text;
begin
  if v_user_id is null then
    raise exception 'Authentification requise';
  end if;
  if p_request_id is null
    or length(btrim(coalesce(p_user_content, ''))) not between 1 and 1600
    or length(btrim(coalesce(p_assistant_content, ''))) not between 1 and 12000 then
    raise exception 'Messages invalides';
  end if;

  select c.assistant_scope into v_scope
  from public.assistant_conversations c
  where c.id = p_conversation_id and c.user_id = v_user_id;

  if not found then
    raise exception 'Conversation introuvable';
  end if;

  if v_scope = 'owner' then
    if not public.is_owner_aal2() then
      raise exception 'Session OWNER AAL2 requise';
    end if;
  else
    select p.role::text into v_role
    from public.profiles p
    where p.id = v_user_id;
    if v_role is distinct from 'USER' then
      raise exception 'Accès réservé au compte utilisateur';
    end if;
  end if;

  insert into public.assistant_messages (conversation_id, user_id, request_id, role, content)
  values
    (p_conversation_id, v_user_id, p_request_id, 'user', btrim(p_user_content)),
    (p_conversation_id, v_user_id, p_request_id, 'assistant', btrim(p_assistant_content))
  on conflict (conversation_id, request_id, role) do nothing;

  update public.assistant_conversations
  set updated_at = now()
  where id = p_conversation_id and user_id = v_user_id;

  return true;
end;
$$;

revoke all on function public.get_or_create_assistant_conversation(text) from public, anon;
revoke all on function public.append_assistant_messages(uuid, uuid, text, text) from public, anon;
grant execute on function public.get_or_create_assistant_conversation(text) to authenticated;
grant execute on function public.append_assistant_messages(uuid, uuid, text, text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'assistant_messages'
  ) then
    alter publication supabase_realtime add table public.assistant_messages;
  end if;
end;
$$;

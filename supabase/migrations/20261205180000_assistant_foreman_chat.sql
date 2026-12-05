-- Add the dedicated OWNER foreman conversation to the same secure, device-synced history.
-- Existing user and OWNER private assistant scopes remain unchanged.

alter table public.assistant_conversations
  drop constraint if exists assistant_conversations_assistant_scope_check;
alter table public.assistant_conversations
  add constraint assistant_conversations_assistant_scope_check
  check (assistant_scope in ('user','owner','foreman'));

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
  if v_user_id is null then raise exception 'Authentification requise'; end if;

  if p_scope in ('owner','foreman') then
    if not public.is_owner_aal2() then raise exception 'Session OWNER AAL2 requise'; end if;
  elsif p_scope = 'user' then
    select p.role::text into v_role from public.profiles p where p.id = v_user_id;
    if v_role is distinct from 'USER' then raise exception 'Accès réservé au compte utilisateur'; end if;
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
  if v_user_id is null then raise exception 'Authentification requise'; end if;
  if p_request_id is null
    or length(btrim(coalesce(p_user_content, ''))) not between 1 and 5000
    or length(btrim(coalesce(p_assistant_content, ''))) not between 1 and 12000 then
    raise exception 'Messages invalides';
  end if;

  select c.assistant_scope into v_scope
  from public.assistant_conversations c
  where c.id = p_conversation_id and c.user_id = v_user_id;
  if not found then raise exception 'Conversation introuvable'; end if;

  if v_scope in ('owner','foreman') then
    if not public.is_owner_aal2() then raise exception 'Session OWNER AAL2 requise'; end if;
  else
    select p.role::text into v_role from public.profiles p where p.id = v_user_id;
    if v_role is distinct from 'USER' then raise exception 'Accès réservé au compte utilisateur'; end if;
  end if;

  insert into public.assistant_messages (conversation_id, user_id, request_id, role, content)
  values
    (p_conversation_id, v_user_id, p_request_id, 'user', btrim(p_user_content)),
    (p_conversation_id, v_user_id, p_request_id, 'assistant', btrim(p_assistant_content))
  on conflict (conversation_id, request_id, role) do nothing;

  update public.assistant_conversations set updated_at = now()
  where id = p_conversation_id and user_id = v_user_id;
  return true;
end;
$$;

revoke all on function public.get_or_create_assistant_conversation(text) from public, anon;
revoke all on function public.append_assistant_messages(uuid, uuid, text, text) from public, anon;
grant execute on function public.get_or_create_assistant_conversation(text) to authenticated;
grant execute on function public.append_assistant_messages(uuid, uuid, text, text) to authenticated;

-- CASH ZONE MAIL: private internal mailbox + guarded external-mail readiness.
-- @cashzone handles are internal aliases, not internet-routable email addresses.
-- External SMTP/MX delivery stays disabled until a verified domain and provider exist.

create table if not exists public.cashzone_mailboxes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique
    check (handle ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.cashzone_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete restrict,
  recipient_id uuid not null references auth.users(id) on delete restrict,
  subject text not null check (char_length(subject) between 1 and 160),
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  archived_at timestamptz,
  constraint cashzone_messages_no_self_message check (sender_id <> recipient_id)
);

create index if not exists cashzone_messages_recipient_created_idx
  on public.cashzone_messages (recipient_id, created_at desc);
create index if not exists cashzone_messages_sender_created_idx
  on public.cashzone_messages (sender_id, created_at desc);

alter table public.cashzone_mailboxes enable row level security;
alter table public.cashzone_messages enable row level security;

revoke all on public.cashzone_mailboxes from anon, authenticated;
revoke all on public.cashzone_messages from anon, authenticated;
grant select on public.cashzone_mailboxes to authenticated;
grant select on public.cashzone_messages to authenticated;
grant update (read_at, archived_at) on public.cashzone_messages to authenticated;

drop policy if exists "cashzone mailbox visible to authenticated" on public.cashzone_mailboxes;
create policy "cashzone mailbox visible to authenticated"
  on public.cashzone_mailboxes for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "cashzone messages participants can read" on public.cashzone_messages;
create policy "cashzone messages participants can read"
  on public.cashzone_messages for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "cashzone recipients update own message flags" on public.cashzone_messages;
create policy "cashzone recipients update own message flags"
  on public.cashzone_messages for update to authenticated
  using (auth.uid() = recipient_id)
  with check (auth.uid() = recipient_id);

create or replace function public.cashzone_ensure_mailbox()
returns table (handle text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_base text;
  v_handle text;
  v_suffix integer := 0;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select b.handle into v_handle
  from public.cashzone_mailboxes b where b.user_id = v_user;
  if v_handle is not null then
    return query select v_handle;
    return;
  end if;

  select coalesce(
    nullif(regexp_replace(lower(coalesce(p.display_name, split_part(u.email, '@', 1), 'membre')),
      '[^a-z0-9._-]+', '', 'g'), ''),
    'membre'
  ) into v_base
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.id = v_user;

  v_base := left(v_base, 24);
  if char_length(v_base) < 3 then
    v_base := v_base || '_cz';
  end if;
  v_handle := v_base;
  loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_handle, 0));
    exit when not exists (
      select 1 from public.cashzone_mailboxes b where b.handle = v_handle
    );
    v_suffix := v_suffix + 1;
    v_handle := left(v_base, 24) || v_suffix::text;
  end loop;

  insert into public.cashzone_mailboxes (user_id, handle)
  values (v_user, v_handle)
  on conflict (user_id) do nothing;

  select b.handle into v_handle
  from public.cashzone_mailboxes b where b.user_id = v_user;
  return query select v_handle;
end;
$$;

create or replace function public.cashzone_send_message(
  p_recipient_handle text,
  p_subject text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender uuid := auth.uid();
  v_recipient uuid;
  v_message uuid;
begin
  if v_sender is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if char_length(trim(coalesce(p_subject, ''))) not between 1 and 160
     or char_length(trim(coalesce(p_body, ''))) not between 1 and 10000 then
    raise exception 'Invalid subject or message length' using errcode = '22023';
  end if;
  select b.user_id into v_recipient
  from public.cashzone_mailboxes b
  where b.handle = lower(trim(p_recipient_handle));
  if v_recipient is null then
    raise exception 'Mailbox not found' using errcode = 'P0002';
  end if;
  if v_recipient = v_sender then
    raise exception 'Cannot send a message to yourself' using errcode = '22023';
  end if;

  insert into public.cashzone_messages (sender_id, recipient_id, subject, body)
  values (v_sender, v_recipient, trim(p_subject), trim(p_body))
  returning id into v_message;
  return v_message;
end;
$$;

create or replace function public.cashzone_mark_message_read(p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  update public.cashzone_messages
  set read_at = coalesce(read_at, now())
  where id = p_message_id and recipient_id = auth.uid();
  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.cashzone_ensure_mailbox() from public, anon;
revoke all on function public.cashzone_send_message(text, text, text) from public, anon;
revoke all on function public.cashzone_mark_message_read(uuid) from public, anon;
grant execute on function public.cashzone_ensure_mailbox() to authenticated;
grant execute on function public.cashzone_send_message(text, text, text) to authenticated;
grant execute on function public.cashzone_mark_message_read(uuid) to authenticated;

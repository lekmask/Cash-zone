-- Distributed Blomp object leases and deletion tombstones.
-- The database fences metadata transitions; S3 DELETE itself is idempotent and
-- does not natively enforce a fencing token. Never claim provider-side fencing.
begin;

create table if not exists public.blomp_object_leases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  storage_account_id uuid not null,
  object_key text not null check (char_length(object_key) between 1 and 1024),
  holder_id uuid,
  fencing_token bigint not null default 0 check (fencing_token >= 0),
  expires_at timestamptz not null default '-infinity'::timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blomp_object_leases_owner_account_fkey
    foreign key (owner_id, storage_account_id)
    references public.memory_storage_accounts(owner_id, id) on delete restrict,
  constraint blomp_object_leases_resource_unique unique (storage_account_id, object_key)
);

create index if not exists blomp_object_leases_expiry_idx
  on public.blomp_object_leases(expires_at);

alter table public.blomp_object_leases enable row level security;
revoke all on table public.blomp_object_leases from public, anon, authenticated;
grant all on table public.blomp_object_leases to service_role;

alter table public.ai_memory_records
  add column if not exists deletion_state text not null default 'ACTIVE',
  add column if not exists delete_fencing_token bigint;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.ai_memory_records'::regclass
      and conname='ai_memory_records_deletion_state_check'
  ) then
    alter table public.ai_memory_records
      add constraint ai_memory_records_deletion_state_check
      check (deletion_state in ('ACTIVE','DELETING'));
  end if;
end
$$;
create index if not exists ai_memory_records_active_owner_agent_idx
  on public.ai_memory_records(owner_id, agent_key, updated_at desc)
  where deletion_state='ACTIVE';

create or replace function public.blomp_acquire_object_lease(
  p_owner_id uuid,
  p_storage_account_id uuid,
  p_object_key text,
  p_holder_id uuid,
  p_lease_seconds integer default 120
)
returns table(acquired boolean, fencing_token bigint, expires_at timestamptz)
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
declare
  v_token bigint;
  v_expires timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_storage_account_id is null or p_holder_id is null
     or p_object_key is null or char_length(p_object_key) not between 1 and 1024
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid Blomp object lease parameters';
  end if;
  if not exists (
    select 1 from public.memory_storage_accounts a
    where a.id=p_storage_account_id and a.owner_id=p_owner_id
  ) then
    raise exception 'Blomp storage account ownership mismatch';
  end if;

  insert into public.blomp_object_leases
    (owner_id,storage_account_id,object_key,holder_id,fencing_token,expires_at)
  values
    (p_owner_id,p_storage_account_id,p_object_key,p_holder_id,1,
     clock_timestamp()+make_interval(secs=>p_lease_seconds))
  on conflict (storage_account_id,object_key) do update
    set holder_id=excluded.holder_id,
        fencing_token=public.blomp_object_leases.fencing_token +
          case when public.blomp_object_leases.expires_at <= clock_timestamp()
               and public.blomp_object_leases.holder_id is not null then 1
               when public.blomp_object_leases.holder_id is null then 1
               else 0 end,
        expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),
        updated_at=clock_timestamp()
    where public.blomp_object_leases.owner_id=excluded.owner_id
      and (public.blomp_object_leases.expires_at <= clock_timestamp()
           or public.blomp_object_leases.holder_id is null
           or public.blomp_object_leases.holder_id=excluded.holder_id)
  returning public.blomp_object_leases.fencing_token,
            public.blomp_object_leases.expires_at
       into v_token,v_expires;

  if v_token is null then
    return query select false,null::bigint,null::timestamptz;
  else
    return query select true,v_token,v_expires;
  end if;
end
$function$;

create or replace function public.blomp_renew_object_lease(
  p_storage_account_id uuid,p_object_key text,p_holder_id uuid,
  p_fencing_token bigint,p_lease_seconds integer default 120
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_storage_account_id is null or p_holder_id is null or p_fencing_token is null
     or p_object_key is null or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid Blomp lease renewal parameters';
  end if;
  update public.blomp_object_leases
     set expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),
         updated_at=clock_timestamp()
   where storage_account_id=p_storage_account_id and object_key=p_object_key
     and holder_id=p_holder_id and fencing_token=p_fencing_token
     and expires_at>clock_timestamp();
  return found;
end
$function$;

create or replace function public.blomp_release_object_lease(
  p_storage_account_id uuid,p_object_key text,p_holder_id uuid,p_fencing_token bigint
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_storage_account_id is null or p_holder_id is null or p_fencing_token is null or p_object_key is null then
    raise exception 'Invalid Blomp lease release parameters';
  end if;
  update public.blomp_object_leases
     set holder_id=null,expires_at=clock_timestamp(),updated_at=clock_timestamp()
   where storage_account_id=p_storage_account_id and object_key=p_object_key
     and holder_id=p_holder_id and fencing_token=p_fencing_token;
  return found;
end
$function$;

create or replace function public.blomp_begin_ai_memory_delete(
  p_memory_id uuid,p_owner_id uuid,p_agent_key text,p_storage_account_id uuid,
  p_object_key text,p_holder_id uuid,p_fencing_token bigint
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_memory_id is null or p_owner_id is null or p_agent_key is null
     or p_storage_account_id is null or p_object_key is null
     or p_holder_id is null or p_fencing_token is null then
    raise exception 'Invalid AI memory deletion parameters';
  end if;
  update public.ai_memory_records m
     set deletion_state='DELETING',delete_fencing_token=p_fencing_token,updated_at=clock_timestamp()
   where m.id=p_memory_id and m.owner_id=p_owner_id and m.agent_key=p_agent_key
     and m.storage_account_id=p_storage_account_id and m.object_key=p_object_key
     and m.deletion_state in ('ACTIVE','DELETING')
     and coalesce(m.delete_fencing_token,0)<=p_fencing_token
     and exists (
       select 1 from public.blomp_object_leases l
       where l.storage_account_id=p_storage_account_id and l.object_key=p_object_key
         and l.owner_id=p_owner_id and l.holder_id=p_holder_id
         and l.fencing_token=p_fencing_token and l.expires_at>clock_timestamp()
     );
  return found;
end
$function$;

create or replace function public.blomp_finalize_ai_memory_delete(
  p_memory_id uuid,p_owner_id uuid,p_storage_account_id uuid,p_object_key text,
  p_holder_id uuid,p_fencing_token bigint
)
returns boolean
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'auth', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_memory_id is null or p_owner_id is null or p_storage_account_id is null
     or p_object_key is null or p_holder_id is null or p_fencing_token is null then
    raise exception 'Invalid AI memory finalization parameters';
  end if;
  delete from public.ai_memory_records m
   where m.id=p_memory_id and m.owner_id=p_owner_id
     and m.storage_account_id=p_storage_account_id and m.object_key=p_object_key
     and m.deletion_state='DELETING' and m.delete_fencing_token=p_fencing_token
     and exists (
       select 1 from public.blomp_object_leases l
       where l.storage_account_id=p_storage_account_id and l.object_key=p_object_key
         and l.owner_id=p_owner_id and l.holder_id=p_holder_id
         and l.fencing_token=p_fencing_token and l.expires_at>clock_timestamp()
     );
  return found;
end
$function$;

revoke all on function public.blomp_acquire_object_lease(uuid,uuid,text,uuid,integer) from public,anon,authenticated;
revoke all on function public.blomp_renew_object_lease(uuid,text,uuid,bigint,integer) from public,anon,authenticated;
revoke all on function public.blomp_release_object_lease(uuid,text,uuid,bigint) from public,anon,authenticated;
revoke all on function public.blomp_begin_ai_memory_delete(uuid,uuid,text,uuid,text,uuid,bigint) from public,anon,authenticated;
revoke all on function public.blomp_finalize_ai_memory_delete(uuid,uuid,uuid,text,uuid,bigint) from public,anon,authenticated;
grant execute on function public.blomp_acquire_object_lease(uuid,uuid,text,uuid,integer) to service_role;
grant execute on function public.blomp_renew_object_lease(uuid,text,uuid,bigint,integer) to service_role;
grant execute on function public.blomp_release_object_lease(uuid,text,uuid,bigint) to service_role;
grant execute on function public.blomp_begin_ai_memory_delete(uuid,uuid,text,uuid,text,uuid,bigint) to service_role;
grant execute on function public.blomp_finalize_ai_memory_delete(uuid,uuid,uuid,text,uuid,bigint) to service_role;

commit;

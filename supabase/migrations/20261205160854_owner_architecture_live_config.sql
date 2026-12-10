-- CASH ZONE Architecture Live: persistent OWNER-only configuration and revision history.
-- This stores infrastructure metadata only. Secrets and credentials are explicitly excluded.
begin;

create table if not exists public.owner_architecture_configs (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  config jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint owner_architecture_configs_shape_check
    check (
      jsonb_typeof(config) = 'object'
      and jsonb_typeof(config->'categories') = 'array'
      and jsonb_array_length(config->'categories') <= 20
    ),
  constraint owner_architecture_configs_size_check
    check (octet_length(config::text) <= 524288)
);

create table if not exists public.owner_architecture_config_revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  actor_user_id uuid not null references auth.users(id),
  action text not null default 'SAVE' check (action in ('SAVE','RESTORE')),
  config jsonb not null,
  created_at timestamptz not null default now(),
  unique(owner_id, revision),
  constraint owner_architecture_config_revisions_size_check
    check (octet_length(config::text) <= 524288)
);

create index if not exists owner_architecture_config_revisions_owner_revision_idx
  on public.owner_architecture_config_revisions(owner_id, revision desc);

alter table public.owner_architecture_configs enable row level security;
alter table public.owner_architecture_config_revisions enable row level security;

-- Only the authenticated, AAL2-checking Edge Function may read or write via service_role.
revoke all on public.owner_architecture_configs from public, anon, authenticated;
revoke all on public.owner_architecture_config_revisions from public, anon, authenticated;
grant all on public.owner_architecture_configs to service_role;
grant all on public.owner_architecture_config_revisions to service_role;

create or replace function public.owner_save_architecture_config(
  p_owner_id uuid,
  p_actor_user_id uuid,
  p_expected_revision bigint,
  p_config jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_current_revision bigint;
  v_next_revision bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null
     or p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'Invalid architecture revision parameters' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.owner_account_members m
    join public.profiles p on p.id = m.member_user_id
    where m.owner_id = p_owner_id
      and m.member_user_id = p_actor_user_id
      and p.role = 'OWNER'
  ) then
    raise exception 'OWNER account membership required' using errcode = '42501';
  end if;
  if p_config is null
     or jsonb_typeof(p_config) <> 'object'
     or jsonb_typeof(p_config->'categories') <> 'array'
     or jsonb_array_length(p_config->'categories') > 20
     or octet_length(p_config::text) > 524288 then
    raise exception 'Invalid or oversized architecture configuration' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));

  select revision into v_current_revision
  from public.owner_architecture_configs
  where owner_id = p_owner_id
  for update;

  if not found then
    if p_expected_revision <> 0 then
      return jsonb_build_object('ok', false, 'conflict', true, 'revision', 0);
    end if;
    v_next_revision := 1;
    insert into public.owner_architecture_configs
      (owner_id, config, revision, updated_by)
    values (p_owner_id, p_config, v_next_revision, p_actor_user_id);
  else
    if v_current_revision <> p_expected_revision then
      return jsonb_build_object('ok', false, 'conflict', true, 'revision', v_current_revision);
    end if;
    v_next_revision := v_current_revision + 1;
    update public.owner_architecture_configs
    set config = p_config,
        revision = v_next_revision,
        updated_by = p_actor_user_id,
        updated_at = now()
    where owner_id = p_owner_id;
  end if;

  insert into public.owner_architecture_config_revisions
    (owner_id, revision, actor_user_id, action, config)
  values (p_owner_id, v_next_revision, p_actor_user_id, 'SAVE', p_config);

  delete from public.owner_architecture_config_revisions
  where owner_id = p_owner_id
    and revision not in (
      select revision
      from public.owner_architecture_config_revisions
      where owner_id = p_owner_id
      order by revision desc
      limit 50
    );

  return jsonb_build_object('ok', true, 'conflict', false, 'revision', v_next_revision);
end;
$function$;

revoke all on function public.owner_save_architecture_config(uuid,uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.owner_save_architecture_config(uuid,uuid,bigint,jsonb) to service_role;

commit;

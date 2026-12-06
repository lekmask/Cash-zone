-- CASH ZONE OWNER device gateway v2.
-- Additive, isolated implementation. Never apply to the hosted project without explicit approval.
begin;

alter table public.owner_agent_tasks
  drop constraint if exists owner_agent_tasks_status_check;
alter table public.owner_agent_tasks
  add constraint owner_agent_tasks_status_check
  check (status in ('REQUESTED','PILOTAGE_REVIEW','PROCESSING','COMPLETED','CANCELLED','FAILED'));

-- Phones are consoles: authenticated sessions may read owner-scoped tasks, but
-- all task creation and state changes must go through service-role RPCs.
revoke insert, update, delete on table public.owner_agent_tasks from public, anon, authenticated;
grant select on table public.owner_agent_tasks to authenticated;
grant select, insert, update, delete on table public.owner_agent_tasks to service_role;

create table if not exists public.owner_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  canonical_label text not null check (canonical_label in ('iphone-se','iphone-13')),
  enrolled_by uuid not null references auth.users(id) on delete restrict,
  public_key_jwk jsonb not null check (
    jsonb_typeof(public_key_jwk) = 'object'
    and public_key_jwk->>'kty' = 'EC'
    and public_key_jwk->>'crv' = 'P-256'
    and public_key_jwk ? 'x'
    and public_key_jwk ? 'y'
  ),
  enrolled_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  unique (owner_id, device_id)
);
create unique index if not exists owner_devices_active_label_uidx
  on public.owner_devices(owner_id, canonical_label) where revoked_at is null;
create index if not exists owner_devices_owner_idx on public.owner_devices(owner_id, enrolled_at desc);
alter table public.owner_devices enable row level security;
alter table public.owner_devices force row level security;
revoke all on public.owner_devices from public, anon, authenticated, service_role;
grant select, insert, update on public.owner_devices to service_role;

create table if not exists public.owner_device_commands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  device_id uuid not null,
  request_id uuid not null,
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  command_text text not null check (length(btrim(command_text)) between 5 and 5000),
  status text not null default 'PILOTAGE_REVIEW'
    check (status in ('PILOTAGE_REVIEW','APPROVED','REJECTED','COMPLETED','FAILED','CANCELLED')),
  task_id uuid references public.owner_agent_tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint owner_device_commands_owner_request_uidx unique(owner_id, request_id),
  constraint owner_device_commands_device_fk foreign key(owner_id, device_id)
    references public.owner_devices(owner_id, device_id) on delete restrict
);
create index if not exists owner_device_commands_owner_created_idx
  on public.owner_device_commands(owner_id, created_at desc);
create index if not exists owner_device_commands_status_idx
  on public.owner_device_commands(owner_id, status, created_at asc);
alter table public.owner_device_commands enable row level security;
alter table public.owner_device_commands force row level security;
revoke all on public.owner_device_commands from public, anon, authenticated, service_role;
grant select on public.owner_device_commands to service_role;

create table if not exists public.owner_device_approvals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  command_id uuid not null references public.owner_device_commands(id) on delete cascade,
  approval_stage text not null check (approval_stage = 'PILOTAGE'),
  approver_user_id uuid not null references auth.users(id) on delete restrict,
  approver_device_id uuid not null,
  decision text not null check (decision in ('APPROVED','REJECTED')),
  created_at timestamptz not null default now(),
  unique(command_id, approval_stage),
  foreign key(owner_id, approver_device_id)
    references public.owner_devices(owner_id, device_id) on delete restrict
);
alter table public.owner_device_approvals enable row level security;
alter table public.owner_device_approvals force row level security;
revoke all on public.owner_device_approvals from public, anon, authenticated, service_role;

create table if not exists public.owner_device_command_events (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  command_id uuid not null references public.owner_device_commands(id) on delete cascade,
  request_id uuid not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_device_id uuid,
  event_type text not null check (event_type in (
    'COMMAND_RECEIVED','COMMAND_DEDUPLICATED','PILOTAGE_APPROVED',
    'PILOTAGE_REJECTED','DEVICE_REVOKED','COMMAND_COMPLETED','COMMAND_FAILED'
  )),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists owner_device_command_events_owner_created_idx
  on public.owner_device_command_events(owner_id, created_at desc);
create index if not exists owner_device_command_events_command_idx
  on public.owner_device_command_events(command_id, id);
alter table public.owner_device_command_events enable row level security;
alter table public.owner_device_command_events force row level security;
revoke all on public.owner_device_command_events from public, anon, authenticated, service_role;
grant select on public.owner_device_command_events to service_role;

create or replace function public.owner_device_reject_event_mutation()
returns trigger language plpgsql
set search_path = pg_catalog, public
as $function$
begin
  raise exception 'OWNER device command events are append-only' using errcode = '42501';
end
$function$;
revoke all on function public.owner_device_reject_event_mutation() from public, anon, authenticated;
create trigger owner_device_command_events_immutable
before update or delete on public.owner_device_command_events
for each row execute function public.owner_device_reject_event_mutation();

create or replace function public.owner_device_submit_command(
  p_owner_id uuid, p_actor_user_id uuid, p_device_id uuid,
  p_request_id uuid, p_command_text text, p_payload_hash text
)
returns table(command_id uuid, task_id uuid, command_status text, deduplicated boolean)
language plpgsql security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_command public.owner_device_commands%rowtype;
  v_task public.owner_agent_tasks%rowtype;
  v_duplicate boolean := false;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_device_id is null
     or p_request_id is null or p_command_text is null
     or length(btrim(p_command_text)) not between 5 and 5000
     or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid command payload' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.owner_devices d
    where d.owner_id=p_owner_id and d.device_id=p_device_id and d.revoked_at is null
  ) then raise exception 'Device is not enrolled' using errcode='42501'; end if;

  insert into public.owner_device_commands(
    owner_id, actor_user_id, device_id, request_id, payload_hash, command_text
  ) values (
    p_owner_id, p_actor_user_id, p_device_id, p_request_id, p_payload_hash, btrim(p_command_text)
  )
  on conflict(owner_id, request_id) do nothing
  returning * into v_command;

  if not found then
    select * into v_command from public.owner_device_commands
    where owner_id=p_owner_id and request_id=p_request_id for update;
    if not found then raise exception 'Idempotency record unavailable' using errcode='40001'; end if;
    if v_command.payload_hash is distinct from p_payload_hash then
      raise exception 'Idempotency key reused with different payload' using errcode='22023';
    end if;
    v_duplicate := true;
    insert into public.owner_device_command_events(
      owner_id, command_id, request_id, actor_user_id, actor_device_id, event_type, details
    ) values (
      p_owner_id, v_command.id, p_request_id, p_actor_user_id, p_device_id,
      'COMMAND_DEDUPLICATED', jsonb_build_object('payload_hash',p_payload_hash)
    );
    return query select v_command.id, v_command.task_id, v_command.status, v_duplicate;
    return;
  end if;

  insert into public.owner_agent_tasks(
    owner_id, task_key, title, prompt, category, agent_id, source_device,
    requested_by, status, priority, resource_keys
  ) values (
    p_owner_id, p_request_id::text, left(btrim(p_command_text),160), btrim(p_command_text),
    'GENERAL', 'owner-control-agent',
    (select case canonical_label when 'iphone-se' then 'iphone-se' else 'iphone-13' end
     from public.owner_devices where owner_id=p_owner_id and device_id=p_device_id),
    p_actor_user_id, 'PILOTAGE_REVIEW', 100, array['owner-command:owner-control-agent']
  ) returning * into v_task;

  update public.owner_device_commands set task_id=v_task.id, updated_at=now()
  where id=v_command.id returning * into v_command;

  insert into public.owner_device_command_events(
    owner_id, command_id, request_id, actor_user_id, actor_device_id, event_type, details
  ) values (
    p_owner_id, v_command.id, p_request_id, p_actor_user_id, p_device_id,
    'COMMAND_RECEIVED', jsonb_build_object('task_id',v_task.id,'payload_hash',p_payload_hash)
  );
  return query select v_command.id, v_task.id, v_command.status, false;
end
$function$;

create or replace function public.owner_device_pilotage_decision(
  p_owner_id uuid, p_approver_user_id uuid, p_approver_device_id uuid,
  p_command_id uuid, p_decision text
)
returns table(command_id uuid, task_id uuid, command_status text)
language plpgsql security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_command public.owner_device_commands%rowtype;
  v_task public.owner_agent_tasks%rowtype;
  v_event text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_owner_id is null or p_approver_user_id is null or p_approver_device_id is null
     or p_command_id is null or p_decision is null or p_decision not in ('APPROVED','REJECTED') then
    raise exception 'Invalid pilotage decision' using errcode='22023';
  end if;
  select * into v_command from public.owner_device_commands
  where id=p_command_id and owner_id=p_owner_id for update;
  if not found then raise exception 'Command not found' using errcode='P0002'; end if;
  if v_command.status <> 'PILOTAGE_REVIEW' then
    raise exception 'Command is not awaiting pilotage' using errcode='40001';
  end if;
  if v_command.device_id = p_approver_device_id then
    raise exception 'Pilotage approver must use the other enrolled device' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.owner_devices
    where owner_id=p_owner_id and device_id=v_command.device_id and revoked_at is null
  ) then raise exception 'Requesting device has been revoked' using errcode='42501'; end if;
  if not exists (
    select 1 from public.owner_devices d
    where d.owner_id=p_owner_id and d.device_id=p_approver_device_id and d.revoked_at is null
  ) then raise exception 'Approver device is not enrolled' using errcode='42501'; end if;

  select * into v_task from public.owner_agent_tasks
  where id=v_command.task_id and owner_id=p_owner_id for update;
  if not found or v_task.status <> 'PILOTAGE_REVIEW' then
    raise exception 'Task is not awaiting pilotage' using errcode='40001';
  end if;

  insert into public.owner_device_approvals(
    owner_id, command_id, approval_stage, approver_user_id, approver_device_id, decision
  ) values (p_owner_id,p_command_id,'PILOTAGE',p_approver_user_id,p_approver_device_id,p_decision);

  update public.owner_agent_tasks set
    status=case when p_decision='APPROVED' then 'REQUESTED' else 'CANCELLED' end,
    updated_at=now(),
    completed_at=case when p_decision='REJECTED' then now() else null end
  where id=v_task.id returning * into v_task;

  update public.owner_device_commands set
    status=case when p_decision='APPROVED' then 'APPROVED' else 'REJECTED' end,
    updated_at=now()
  where id=v_command.id returning * into v_command;

  v_event := case when p_decision='APPROVED' then 'PILOTAGE_APPROVED' else 'PILOTAGE_REJECTED' end;
  insert into public.owner_device_command_events(
    owner_id,command_id,request_id,actor_user_id,actor_device_id,event_type,details
  ) values (
    p_owner_id,p_command_id,v_command.request_id,p_approver_user_id,p_approver_device_id,
    v_event,jsonb_build_object('decision',p_decision,'task_id',v_task.id)
  );
  return query select v_command.id,v_task.id,v_command.status;
end
$function$;

revoke all on function public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
revoke all on function public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text) to service_role;
grant execute on function public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text) to service_role;

-- Only commands explicitly approved by the separate pilotage stage may enter the worker queue.
-- Legacy REQUESTED tasks without an approved paired-device command are left untouched and unclaimable.
create or replace function public.owner_agent_claim_task(
  p_owner_id uuid,
  p_worker_id text,
  p_lease_seconds integer default 90
)
returns public.owner_agent_tasks
language plpgsql
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_task public.owner_agent_tasks%rowtype;
  v_resource_key text;
  v_lock_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or p_worker_id is null
     or length(btrim(p_worker_id)) not between 1 and 120
     or p_lease_seconds is null or p_lease_seconds not between 15 and 300 then
    raise exception 'Invalid task claim parameters';
  end if;
  if not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));
  if (
    select count(*) from public.owner_agent_tasks
    where owner_id = p_owner_id and status = 'PROCESSING' and lock_expires_at > now()
  ) >= 2 then return v_task; end if;

  update public.owner_agent_tasks
  set status = 'FAILED',
      error_code = coalesce(error_code, 'MAX_ATTEMPTS_EXCEEDED'),
      completed_at = coalesce(completed_at, now()),
      locked_by = null, lock_expires_at = null, updated_at = now()
  where owner_id = p_owner_id and status = 'PROCESSING'
    and (lock_expires_at is null or lock_expires_at <= now())
    and attempt_count >= max_attempts
    and exists (
      select 1 from public.owner_device_commands c
      where c.owner_id=owner_agent_tasks.owner_id
        and c.task_id=owner_agent_tasks.id and c.status='APPROVED'
    );

  with candidate as (
    select task.id
    from public.owner_agent_tasks as task
    where task.owner_id = p_owner_id
      and task.attempt_count < task.max_attempts
      and (
        task.status = 'REQUESTED'
        or (task.status = 'PROCESSING' and (task.lock_expires_at is null or task.lock_expires_at <= now()))
      )
      and exists (
        select 1 from public.owner_device_commands c
        where c.owner_id=task.owner_id and c.task_id=task.id and c.status='APPROVED'
      )
      and not exists (
        select 1
        from unnest(coalesce(task.resource_keys, '{}'::text[])) as requested(resource_key)
        join public.owner_agent_resource_locks held
          on held.owner_id = task.owner_id
         and held.resource_key = requested.resource_key
         and held.expires_at > now()
      )
      and not exists (
        select 1
        from unnest(task.depends_on) as dependency_ref(dependency_id)
        left join public.owner_agent_tasks as dependency
          on dependency.id = dependency_ref.dependency_id and dependency.owner_id = task.owner_id
        where dependency.id is null or dependency.status <> 'COMPLETED' or dependency.checkpoint is null
      )
    order by task.priority desc, task.created_at asc, task.id asc
    limit 1 for update skip locked
  )
  update public.owner_agent_tasks as task
  set status = 'PROCESSING',
      locked_by = p_worker_id,
      lock_expires_at = now() + make_interval(secs => p_lease_seconds),
      started_at = coalesce(started_at, now()),
      attempt_count = attempt_count + 1,
      updated_at = now()
  from candidate
  where task.id = candidate.id
  returning task.* into v_task;

  if exists (
    select 1 from unnest(coalesce(v_task.resource_keys, '{}'::text[])) as keys(resource_key)
    where length(btrim(resource_key)) not between 1 and 500
  ) then raise exception 'Invalid task resource key'; end if;

  for v_resource_key in
    select distinct btrim(resource_key)
    from unnest(coalesce(v_task.resource_keys, '{}'::text[])) as keys(resource_key)
    where length(btrim(resource_key)) between 1 and 500
    order by btrim(resource_key)
  loop
    insert into public.owner_agent_resource_locks(owner_id, resource_key, task_id, locked_by, expires_at)
    values (p_owner_id, v_resource_key, v_task.id, p_worker_id,
      now() + make_interval(secs => p_lease_seconds))
    on conflict (owner_id, resource_key) do update
      set task_id=excluded.task_id, locked_by=excluded.locked_by, expires_at=excluded.expires_at
      where public.owner_agent_resource_locks.expires_at <= now()
         or (public.owner_agent_resource_locks.task_id=excluded.task_id
             and public.owner_agent_resource_locks.locked_by=excluded.locked_by)
    returning id into v_lock_id;
    if v_lock_id is null then raise exception 'Resource lease conflict: %', v_resource_key; end if;
  end loop;

  return v_task;
end
$function$;
revoke all on function public.owner_agent_claim_task(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.owner_agent_claim_task(uuid,text,integer) to service_role;


-- Device revocation is also a journalled server transaction.
alter table public.owner_device_command_events
  alter column command_id drop not null,
  alter column request_id drop not null;

create or replace function public.owner_device_revoke_device(
  p_owner_id uuid, p_actor_user_id uuid, p_actor_device_id uuid, p_target_device_id uuid
)
returns boolean
language plpgsql security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_command public.owner_device_commands%rowtype;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_owner_id is null or p_actor_user_id is null or p_actor_device_id is null
     or p_target_device_id is null then
    raise exception 'Invalid device revocation request' using errcode='22023';
  end if;
  if not exists (
    select 1 from public.owner_devices
    where owner_id=p_owner_id and device_id=p_actor_device_id and revoked_at is null
  ) then raise exception 'Revoking device is not active' using errcode='42501'; end if;

  update public.owner_devices
  set revoked_at=now()
  where owner_id=p_owner_id and device_id=p_target_device_id and revoked_at is null;
  if not found then return false; end if;

  for v_command in
    select * from public.owner_device_commands
    where owner_id=p_owner_id and device_id=p_target_device_id and status='PILOTAGE_REVIEW'
    for update
  loop
    update public.owner_device_commands
    set status='CANCELLED', updated_at=now()
    where id=v_command.id;
    update public.owner_agent_tasks
    set status='CANCELLED', completed_at=now(), updated_at=now()
    where id=v_command.task_id and owner_id=p_owner_id and status='PILOTAGE_REVIEW';
    insert into public.owner_device_command_events(
      owner_id, command_id, request_id, actor_user_id, actor_device_id, event_type, details
    ) values (
      p_owner_id, v_command.id, v_command.request_id, p_actor_user_id, p_actor_device_id,
      'COMMAND_CANCELLED', jsonb_build_object('reason','REQUESTING_DEVICE_REVOKED','task_id',v_command.task_id)
    );
  end loop;

  insert into public.owner_device_command_events(
    owner_id, command_id, request_id, actor_user_id, actor_device_id, event_type, details
  ) values (
    p_owner_id, null, null, p_actor_user_id, p_actor_device_id, 'DEVICE_REVOKED',
    jsonb_build_object('target_device_id',p_target_device_id)
  );
  return true;
end
$function$;
revoke all on function public.owner_device_revoke_device(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.owner_device_revoke_device(uuid,uuid,uuid,uuid) to service_role;


-- Keep command status and journal synchronized with the worker's terminal task state.
alter table public.owner_device_command_events
  drop constraint if exists owner_device_command_events_event_type_check;
alter table public.owner_device_command_events
  add constraint owner_device_command_events_event_type_check
  check (event_type in (
    'COMMAND_RECEIVED','COMMAND_DEDUPLICATED','PILOTAGE_APPROVED',
    'PILOTAGE_REJECTED','DEVICE_REVOKED','COMMAND_COMPLETED',
    'COMMAND_FAILED','COMMAND_CANCELLED'
  ));

create or replace function public.owner_device_sync_task_terminal_state()
returns trigger
language plpgsql security definer
set search_path = pg_catalog, public, auth, pg_temp
as $function$
declare
  v_command public.owner_device_commands%rowtype;
  v_event text;
begin
  if new.status not in ('COMPLETED','FAILED','CANCELLED')
     or old.status is not distinct from new.status then
    return new;
  end if;

  v_event := case new.status
    when 'COMPLETED' then 'COMMAND_COMPLETED'
    when 'FAILED' then 'COMMAND_FAILED'
    else 'COMMAND_CANCELLED'
  end;

  update public.owner_device_commands
  set status=new.status, updated_at=now()
  where task_id=new.id and owner_id=new.owner_id and status='APPROVED'
  returning * into v_command;

  if found then
    insert into public.owner_device_command_events(
      owner_id,command_id,request_id,event_type,details
    ) values (
      v_command.owner_id,v_command.id,v_command.request_id,v_event,
      jsonb_build_object('task_id',new.id,'task_status',new.status,'error_code',new.error_code)
    );
  end if;
  return new;
end
$function$;
revoke all on function public.owner_device_sync_task_terminal_state() from public,anon,authenticated;
create trigger owner_device_sync_task_terminal_state
after update of status on public.owner_agent_tasks
for each row execute function public.owner_device_sync_task_terminal_state();

commit;

-- CASH ZONE: server-side architecture inspector and dynamic specialist registry.
-- Additive only. No user, wallet, transaction, withdrawal or game data is changed.

create table if not exists public.owner_agent_specialists (
  slug text primary key,
  name text not null,
  team_key text not null,
  instructions text not null,
  keywords text[] not null default '{}'::text[],
  source_ref text not null default 'owner-agent-domains.json',
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE','ARCHIVED')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint owner_agent_specialists_slug_check
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  constraint owner_agent_specialists_name_check
    check (length(btrim(name)) between 2 and 120),
  constraint owner_agent_specialists_instructions_check
    check (length(btrim(instructions)) between 10 and 4000),
  constraint owner_agent_specialists_keywords_check
    check (cardinality(keywords) <= 20)
);

create index if not exists owner_agent_specialists_active_team_idx
  on public.owner_agent_specialists(team_key, slug)
  where status = 'ACTIVE';

alter table public.owner_agent_specialists enable row level security;
revoke all on public.owner_agent_specialists from public, anon, authenticated;
grant select, insert, update on public.owner_agent_specialists to service_role;

create table if not exists public.owner_architecture_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  trigger_source text not null,
  commit_sha text,
  schema_fingerprint text not null,
  snapshot jsonb not null default '{}'::jsonb,
  specialist_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint owner_architecture_snapshots_source_check
    check (length(btrim(trigger_source)) between 2 and 80),
  constraint owner_architecture_snapshots_commit_check
    check (commit_sha is null or commit_sha ~ '^[0-9a-f]{7,64}$')
);

create index if not exists owner_architecture_snapshots_owner_created_idx
  on public.owner_architecture_snapshots(owner_id, created_at desc);

alter table public.owner_architecture_snapshots enable row level security;
revoke all on public.owner_architecture_snapshots from public, anon, authenticated;
grant select, insert on public.owner_architecture_snapshots to service_role;

create or replace function public.owner_architecture_inspect(
  p_owner_id uuid,
  p_trigger_source text,
  p_commit_sha text default null,
  p_source_metadata jsonb default '{}'::jsonb,
  p_specialists jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_snapshot jsonb;
  v_fingerprint text;
  v_active_count integer := 0;
  v_archived_count integer := 0;
  v_snapshot_id uuid;
  v_commit_sha text := p_commit_sha;
  v_queue record;
  v_queue_statuses jsonb;
  v_expired_lease_count bigint := 0;
  v_active_lease_count bigint := 0;
  v_lease_column text;
  v_queue_metrics jsonb := '[]'::jsonb;
  v_priority_expr text;
  v_item jsonb;
  v_slug text;
  v_now timestamptz := now();
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if p_owner_id is null or not exists (
    select 1 from public.profiles where id = p_owner_id and role = 'OWNER'
  ) then
    raise exception 'OWNER account required';
  end if;
  if p_trigger_source is null or length(btrim(p_trigger_source)) not between 2 and 80 then
    raise exception 'Invalid inspection trigger';
  end if;
  if p_commit_sha is not null and p_commit_sha !~ '^[0-9a-f]{7,64}$' then
    raise exception 'Invalid commit SHA';
  end if;
  if jsonb_typeof(coalesce(p_specialists, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_specialists, '[]'::jsonb)) > 100 then
    raise exception 'Invalid specialist manifest';
  end if;

  if p_commit_sha is null then
    select s.commit_sha into v_commit_sha
    from public.owner_architecture_snapshots s
    where s.owner_id = p_owner_id and s.commit_sha is not null
    order by s.created_at desc
    limit 1;
  end if;

  -- Sync only the manifest namespace. Missing métier are archived, never deleted.
  for v_item in select value from jsonb_array_elements(coalesce(p_specialists, '[]'::jsonb))
  loop
    v_slug := v_item->>'slug';
    if v_slug is null or v_slug !~ '^[a-z0-9][a-z0-9-]{1,59}$'
       or length(coalesce(v_item->>'name','')) not between 2 and 120
       or length(coalesce(v_item->>'instructions','')) not between 10 and 4000
       or length(coalesce(v_item->>'team','')) not between 2 and 80
       or jsonb_typeof(coalesce(v_item->'keywords','[]'::jsonb)) <> 'array'
       or jsonb_array_length(coalesce(v_item->'keywords','[]'::jsonb)) > 20
       or exists (
         select 1 from jsonb_array_elements(coalesce(v_item->'keywords','[]'::jsonb)) keyword(value)
         where jsonb_typeof(keyword.value) <> 'string'
            or length(keyword.value #>> '{}') not between 1 and 80
       ) then
      raise exception 'Invalid specialist manifest entry';
    end if;

    insert into public.owner_agent_specialists
      (slug, name, team_key, instructions, keywords, source_ref, status, version, updated_at, archived_at)
    values
      (v_slug, v_item->>'name', v_item->>'team', v_item->>'instructions',
       array(select jsonb_array_elements_text(coalesce(v_item->'keywords','[]'::jsonb))),
       coalesce(v_item->>'source_ref','owner-agent-domains.json'), 'ACTIVE', 1, v_now, null)
    on conflict (slug) do update
      set name = excluded.name,
          team_key = excluded.team_key,
          instructions = excluded.instructions,
          keywords = excluded.keywords,
          source_ref = excluded.source_ref,
          status = 'ACTIVE',
          version = case
            when public.owner_agent_specialists.name is distinct from excluded.name
              or public.owner_agent_specialists.team_key is distinct from excluded.team_key
              or public.owner_agent_specialists.instructions is distinct from excluded.instructions
              or public.owner_agent_specialists.keywords is distinct from excluded.keywords
            then public.owner_agent_specialists.version + 1
            else public.owner_agent_specialists.version
          end,
          updated_at = v_now,
          archived_at = null;
  end loop;

  update public.owner_agent_specialists
  set status = 'ARCHIVED', archived_at = v_now, updated_at = v_now
  where source_ref = 'owner-agent-domains.json'
    and status = 'ACTIVE'
    and not exists (
      select 1 from jsonb_array_elements(coalesce(p_specialists, '[]'::jsonb)) item
      where item->>'slug' = owner_agent_specialists.slug
    );

  select count(*) into v_active_count
  from public.owner_agent_specialists where status = 'ACTIVE';
  select count(*) into v_archived_count
  from public.owner_agent_specialists where status = 'ARCHIVED';

  -- Read queue metadata only: grouped statuses, priorities and lease health.
  -- Task prompts, results, payloads and user/financial rows are never selected.
  for v_queue in
    select n.nspname as schema_name, c.relname as table_name,
      exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='priority' and a.attnum>0 and not a.attisdropped) as has_priority,
      case
        when exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='lock_expires_at' and a.attnum>0 and not a.attisdropped) then 'lock_expires_at'
        when exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='expires_at' and a.attnum>0 and not a.attisdropped) then 'expires_at'
        else null
      end as lease_column,
      exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='status' and a.attnum>0 and not a.attisdropped) as has_status
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
    where c.relkind='r'
      and (c.relname ilike '%task%' or c.relname ilike '%queue%'
        or c.relname ilike '%job%' or c.relname ilike '%operation%'
        or c.relname ilike '%resource_lock%')
      and (
        exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='status' and a.attnum>0 and not a.attisdropped)
        or exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='lock_expires_at' and a.attnum>0 and not a.attisdropped)
        or exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname='expires_at' and a.attnum>0 and not a.attisdropped)
      )
      and n.nspname not in ('pg_catalog','information_schema')
      and n.nspname not like 'pg_toast%'
  loop
    v_priority_expr := case when v_queue.has_priority then 'array_agg(distinct priority::text)' else 'null::text[]' end;
    v_queue_statuses := '[]'::jsonb;
    if v_queue.has_status then
      execute format(
        'select coalesce(jsonb_agg(jsonb_build_object(''status'',q.status,''count'',q.row_count,''priority_values'',q.priority_values)),''[]''::jsonb) from (select status::text as status,count(*) as row_count,%s as priority_values from %I.%I group by status) q',
        v_priority_expr, v_queue.schema_name, v_queue.table_name
      ) into v_queue_statuses;
    end if;

    v_expired_lease_count := 0;
    v_active_lease_count := 0;
    v_lease_column := v_queue.lease_column;
    if v_lease_column is not null then
      execute format(
        'select count(*) filter (where %I < now()), count(*) filter (where %I >= now()) from %I.%I where %I is not null',
        v_lease_column, v_lease_column, v_queue.schema_name, v_queue.table_name, v_lease_column
      ) into v_expired_lease_count, v_active_lease_count;
    end if;

    v_queue_metrics := v_queue_metrics || jsonb_build_array(jsonb_build_object(
      'schema',v_queue.schema_name,
      'table',v_queue.table_name,
      'status_counts',coalesce(v_queue_statuses,'[]'::jsonb),
      'has_priority',v_queue.has_priority,
      'lease_column',v_lease_column,
      'active_lease_count',v_active_lease_count,
      'expired_lease_count',v_expired_lease_count
    ));
  end loop;


  select jsonb_build_object(
    'captured_at', v_now,
    'database', jsonb_build_object(
      'tables', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'table', c.relname,
          'rls_enabled', c.relrowsecurity,
          'rls_forced', c.relforcerowsecurity,
          'columns', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'name',a.attname,
              'type',format_type(a.atttypid,a.atttypmod),
              'nullable',not a.attnotnull,
              'generated',a.attgenerated,
              'identity',a.attidentity
            ) order by a.attnum),'[]'::jsonb)
            from pg_attribute a
            where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
          ),
          'estimated_rows', coalesce(st.n_live_tup,0)
        ) order by n.nspname,c.relname)
        from pg_class c
        join pg_namespace n on n.oid=c.relnamespace
        left join pg_stat_user_tables st on st.relid=c.oid
        where c.relkind='r' and n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'constraints', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',n.nspname,'table',r.relname,'name',con.conname,
          'type',con.contype,'definition',pg_get_constraintdef(con.oid)
        ) order by n.nspname,r.relname,con.conname)
        from pg_constraint con
        join pg_class r on r.oid=con.conrelid
        join pg_namespace n on n.oid=r.relnamespace
        where n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'indexes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',schemaname,'table',tablename,'name',indexname,'definition',indexdef
        ) order by schemaname,tablename,indexname)
        from pg_indexes where schemaname !~ '^pg_'
      ), '[]'::jsonb),
      'policies', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',schemaname,'table',tablename,'name',policyname,
          'roles',roles,'permissive',permissive,'command',cmd,'using',qual,'with_check',with_check
        ) order by schemaname,tablename,policyname)
        from pg_policies where schemaname not in ('pg_catalog','information_schema')
      ), '[]'::jsonb),
      'security_definer_functions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',n.nspname,'name',p.proname,
          'arguments',pg_get_function_identity_arguments(p.oid),
          'acl',coalesce(array_to_string(p.proacl,','),'default'),
          'authenticated_can_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'),
          'anon_can_execute',has_function_privilege('anon',p.oid,'EXECUTE')
        ) order by n.nspname,p.proname)
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where p.prosecdef and n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'rls_tables_without_policies', coalesce((
        select jsonb_agg(format('%I.%I',n.nspname,c.relname) order by n.nspname,c.relname)
        from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where c.relkind='r' and c.relrowsecurity
          and n.nspname !~ '^pg_'
          and not exists (
            select 1 from pg_policies pol
            where pol.schemaname=n.nspname and pol.tablename=c.relname
          )
      ), '[]'::jsonb),
      'unindexed_foreign_keys', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',n.nspname,'table',src.relname,'constraint',con.conname,
          'columns',(
            select jsonb_agg(att.attname order by keycol.ord)
            from unnest(con.conkey) with ordinality keycol(attnum,ord)
            join pg_attribute att on att.attrelid=con.conrelid and att.attnum=keycol.attnum
          )
        ) order by n.nspname,src.relname,con.conname)
        from pg_constraint con
        join pg_class src on src.oid=con.conrelid
        join pg_namespace n on n.oid=src.relnamespace
        where con.contype='f'
          and n.nspname !~ '^pg_'
          and not exists (
            select 1 from pg_index i
            where i.indrelid=con.conrelid and i.indisvalid and i.indisready
              and i.indpred is null
              and i.indnkeyatts >= cardinality(con.conkey)
              and (i.indkey::smallint[])[0:cardinality(con.conkey)-1] = con.conkey
          )
      ), '[]'::jsonb),
      'queues', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema',n.nspname,'table',c.relname,
          'columns',(
            select jsonb_agg(a.attname order by a.attnum)
            from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped
          ),
          'estimated_rows',coalesce(st.n_live_tup,0)
        ) order by n.nspname,c.relname)
        from pg_class c
        join pg_namespace n on n.oid=c.relnamespace
        left join pg_stat_user_tables st on st.relid=c.oid
        where c.relkind='r' and (
          c.relname ilike '%task%' or c.relname ilike '%queue%'
          or c.relname ilike '%job%' or c.relname ilike '%operation%'
        )
      ), '[]'::jsonb),
      'queue_priority_metrics', v_queue_metrics
    ),
    'source', jsonb_build_object(
      'trigger', p_trigger_source,
      'commit_sha', v_commit_sha,
      'metadata', coalesce(p_source_metadata,'{}'::jsonb)
    ),
    'specialists', jsonb_build_object(
      'active',v_active_count,'archived',v_archived_count
    )
  ) into v_snapshot;

  v_fingerprint := md5((v_snapshot->'database')::text);
  insert into public.owner_architecture_snapshots
    (owner_id,trigger_source,commit_sha,schema_fingerprint,snapshot,specialist_count)
  values
    (p_owner_id,p_trigger_source,v_commit_sha,v_fingerprint,v_snapshot,v_active_count)
  returning id into v_snapshot_id;

  return jsonb_build_object(
    'snapshot_id', v_snapshot_id,
    'schema_fingerprint',v_fingerprint,
    'snapshot',v_snapshot
  );
end
$function$;

revoke all on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)
  to service_role;

comment on table public.owner_agent_specialists is
  'Server-only registry of active domain specialist agents. Removed manifest domains are archived, never deleted.';
comment on table public.owner_architecture_snapshots is
  'Server-only, metadata-only architecture inspection history; contains no wallet or transaction row data.';
comment on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb) is
  'Service-role only. Synchronizes specialist manifest and snapshots schemas, constraints, indexes, RLS policies, SECURITY DEFINER grants, queues and unindexed foreign keys.';

-- Keep the architecture inspector available without allowing it to rewrite the specialist roster.
-- The function appends an audit snapshot only; the canonical and derived rosters remain locked.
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
set search_path to ''
as $function$
declare
  v_snapshot jsonb;
  v_fingerprint text;
  v_active_count integer := 0;
  v_archived_count integer := 0;
  v_manifest_count integer := 0;
  v_snapshot_id uuid;
  v_commit_sha text := p_commit_sha;
  v_now timestamptz := now();
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Service role required'; end if;
  if p_owner_id is null or not exists (select 1 from public.profiles where id = p_owner_id and role = 'OWNER') then
    raise exception 'OWNER account required';
  end if;
  if p_trigger_source is null or length(btrim(p_trigger_source)) not between 2 and 80 then
    raise exception 'Invalid inspection trigger';
  end if;
  if p_commit_sha is not null and p_commit_sha !~ '^[0-9a-f]{7,64}$' then
    raise exception 'Invalid commit SHA';
  end if;
  if jsonb_typeof(coalesce(p_source_metadata, '{}'::jsonb)) <> 'object'
     or octet_length(coalesce(p_source_metadata, '{}'::jsonb)::text) > 12000 then
    raise exception 'Invalid inspection metadata';
  end if;
  if jsonb_typeof(coalesce(p_specialists, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(coalesce(p_specialists, '[]'::jsonb)) > 100 then
    raise exception 'Invalid specialist manifest';
  end if;

  v_manifest_count := jsonb_array_length(coalesce(p_specialists, '[]'::jsonb));
  if p_commit_sha is null then
    select s.commit_sha into v_commit_sha
    from public.owner_architecture_snapshots s
    where s.owner_id = p_owner_id and s.commit_sha is not null
    order by s.created_at desc limit 1;
  end if;

  select count(*) filter (where s.status = 'ACTIVE')::integer,
         count(*) filter (where s.status = 'ARCHIVED')::integer
  into v_active_count, v_archived_count
  from public.owner_agent_specialists s;

  select jsonb_build_object(
    'captured_at', v_now,
    'database', jsonb_build_object(
      'tables', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'table', c.relname,
          'rls_enabled', c.relrowsecurity, 'rls_forced', c.relforcerowsecurity,
          'columns', (
            select coalesce(jsonb_agg(jsonb_build_object(
              'name', a.attname, 'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
              'nullable', not a.attnotnull, 'generated', a.attgenerated, 'identity', a.attidentity
            ) order by a.attnum), '[]'::jsonb)
            from pg_catalog.pg_attribute a
            where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
          ),
          'estimated_rows', coalesce(st.n_live_tup, 0)
        ) order by n.nspname, c.relname)
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        left join pg_catalog.pg_stat_user_tables st on st.relid = c.oid
        where c.relkind = 'r' and n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'constraints', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'table', r.relname, 'name', con.conname,
          'type', con.contype, 'definition', pg_catalog.pg_get_constraintdef(con.oid)
        ) order by n.nspname, r.relname, con.conname)
        from pg_catalog.pg_constraint con
        join pg_catalog.pg_class r on r.oid = con.conrelid
        join pg_catalog.pg_namespace n on n.oid = r.relnamespace
        where n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'indexes', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', i.schemaname, 'table', i.tablename, 'name', i.indexname, 'definition', i.indexdef
        ) order by i.schemaname, i.tablename, i.indexname)
        from pg_catalog.pg_indexes i where i.schemaname !~ '^pg_'
      ), '[]'::jsonb),
      'policies', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', p.schemaname, 'table', p.tablename, 'name', p.policyname,
          'roles', p.roles, 'permissive', p.permissive, 'command', p.cmd,
          'using', p.qual, 'with_check', p.with_check
        ) order by p.schemaname, p.tablename, p.policyname)
        from pg_catalog.pg_policies p
        where p.schemaname not in ('pg_catalog', 'information_schema')
      ), '[]'::jsonb),
      'security_definer_functions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'name', p.proname,
          'arguments', pg_catalog.pg_get_function_identity_arguments(p.oid),
          'acl', coalesce(array_to_string(p.proacl, ','), 'default'),
          'authenticated_can_execute', pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE'),
          'anon_can_execute', pg_catalog.has_function_privilege('anon', p.oid, 'EXECUTE')
        ) order by n.nspname, p.proname)
        from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
        where p.prosecdef and n.nspname !~ '^pg_'
      ), '[]'::jsonb),
      'rls_tables_without_policies', coalesce((
        select jsonb_agg(pg_catalog.format('%I.%I', n.nspname, c.relname) order by n.nspname, c.relname)
        from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where c.relkind = 'r' and c.relrowsecurity and n.nspname !~ '^pg_'
          and not exists (select 1 from pg_catalog.pg_policies pol where pol.schemaname = n.nspname and pol.tablename = c.relname)
      ), '[]'::jsonb),
      'unindexed_foreign_keys', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'table', src.relname, 'constraint', con.conname,
          'columns', (
            select jsonb_agg(att.attname order by keycol.ord)
            from unnest(con.conkey) with ordinality keycol(attnum, ord)
            join pg_catalog.pg_attribute att on att.attrelid = con.conrelid and att.attnum = keycol.attnum
          )
        ) order by n.nspname, src.relname, con.conname)
        from pg_catalog.pg_constraint con
        join pg_catalog.pg_class src on src.oid = con.conrelid
        join pg_catalog.pg_namespace n on n.oid = src.relnamespace
        where con.contype = 'f' and n.nspname !~ '^pg_'
          and not exists (
            select 1 from pg_catalog.pg_index i
            where i.indrelid = con.conrelid and i.indisvalid and i.indisready and i.indpred is null
              and i.indnkeyatts >= cardinality(con.conkey)
              and (i.indkey::smallint[])[0:cardinality(con.conkey)-1] = con.conkey
          )
      ), '[]'::jsonb),
      'queues', coalesce((
        select jsonb_agg(jsonb_build_object(
          'schema', n.nspname, 'table', c.relname,
          'columns', (
            select jsonb_agg(a.attname order by a.attnum)
            from pg_catalog.pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
          ),
          'estimated_rows', coalesce(st.n_live_tup, 0)
        ) order by n.nspname, c.relname)
        from pg_catalog.pg_class c
        join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        left join pg_catalog.pg_stat_user_tables st on st.relid = c.oid
        where c.relkind = 'r' and (
          c.relname ilike '%task%' or c.relname ilike '%queue%' or c.relname ilike '%job%'
          or c.relname ilike '%operation%' or c.relname ilike '%resource_lock%'
        )
      ), '[]'::jsonb),
      'queue_priority_metrics', '[]'::jsonb
    ),
    'source', jsonb_build_object('trigger', p_trigger_source, 'commit_sha', v_commit_sha,
      'metadata', coalesce(p_source_metadata, '{}'::jsonb)),
    'specialists', jsonb_build_object('active', v_active_count, 'archived', v_archived_count,
      'manifest_count', v_manifest_count, 'registry_write_enabled', false)
  ) into v_snapshot;

  v_fingerprint := md5((v_snapshot->'database')::text);
  insert into public.owner_architecture_snapshots
    (owner_id, trigger_source, commit_sha, schema_fingerprint, snapshot, specialist_count)
  values (p_owner_id, p_trigger_source, v_commit_sha, v_fingerprint, v_snapshot, v_active_count)
  returning id into v_snapshot_id;

  return jsonb_build_object('snapshot_id', v_snapshot_id, 'schema_fingerprint', v_fingerprint,
    'snapshot', v_snapshot, 'registry_mutated', false);
end
$function$;

revoke all on table public.owner_architecture_snapshots from public, anon, authenticated, service_role;
grant select on table public.owner_architecture_snapshots to service_role;

revoke all on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb) to service_role;

comment on function public.owner_architecture_inspect(uuid,text,text,jsonb,jsonb) is
  'READ-ONLY INSPECTOR: captures metadata into append-only audit snapshots; never inserts, updates or archives orchestration agent/specialist definitions.';

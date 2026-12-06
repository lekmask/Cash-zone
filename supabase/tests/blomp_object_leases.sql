begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(21);

insert into auth.users (
  id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) values (
  'a1000000-0000-4000-8000-000000000001','authenticated','authenticated',
  'blomp-lease-test@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now()
) on conflict (id) do nothing;

insert into public.memory_storage_accounts(owner_id,label,bucket,status)
values ('a1000000-0000-4000-8000-000000000001','Lease test account','cash-zone-lease-test','PENDING')
on conflict (owner_id,label) do nothing;

insert into public.ai_memory_records(
  id,owner_id,agent_key,scope,memory_type,title,summary,object_key,content_bytes,storage_account_id
)
select
  'a2000000-0000-4000-8000-000000000001',
  'a1000000-0000-4000-8000-000000000001',
  'owner-control-agent','PRIVATE','fact','Lease test','test',
  'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',1,a.id
from public.memory_storage_accounts a
where a.owner_id='a1000000-0000-4000-8000-000000000001'
  and a.label='Lease test account'
on conflict (id) do nothing;

select extensions.ok(
  (select relrowsecurity from pg_class where oid='public.blomp_object_leases'::regclass),
  'distributed object lease registry has RLS enabled'
);
select extensions.ok(
  not has_table_privilege('anon','public.blomp_object_leases','SELECT')
  and not has_table_privilege('authenticated','public.blomp_object_leases','SELECT')
  and not has_table_privilege('authenticated','public.blomp_object_leases','INSERT')
  and not has_table_privilege('authenticated','public.blomp_object_leases','UPDATE')
  and not has_table_privilege('authenticated','public.blomp_object_leases','DELETE'),
  'client roles cannot read or mutate distributed lease records'
);
select extensions.ok(
  has_table_privilege('service_role','public.blomp_object_leases','SELECT')
  and has_table_privilege('service_role','public.blomp_object_leases','INSERT')
  and has_table_privilege('service_role','public.blomp_object_leases','UPDATE'),
  'service role retains server-only lease registry access'
);
select extensions.ok(
  has_function_privilege('service_role','public.blomp_acquire_object_lease(uuid,uuid,text,uuid,integer)','EXECUTE')
  and has_function_privilege('service_role','public.blomp_renew_object_lease(uuid,text,uuid,bigint,integer)','EXECUTE')
  and has_function_privilege('service_role','public.blomp_release_object_lease(uuid,text,uuid,bigint)','EXECUTE')
  and has_function_privilege('service_role','public.blomp_begin_ai_memory_delete(uuid,uuid,text,uuid,text,uuid,bigint)','EXECUTE')
  and has_function_privilege('service_role','public.blomp_finalize_ai_memory_delete(uuid,uuid,uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('authenticated','public.blomp_acquire_object_lease(uuid,uuid,text,uuid,integer)','EXECUTE')
  and not has_function_privilege('anon','public.blomp_acquire_object_lease(uuid,uuid,text,uuid,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.blomp_renew_object_lease(uuid,text,uuid,bigint,integer)','EXECUTE')
  and not has_function_privilege('anon','public.blomp_renew_object_lease(uuid,text,uuid,bigint,integer)','EXECUTE')
  and not has_function_privilege('authenticated','public.blomp_release_object_lease(uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('anon','public.blomp_release_object_lease(uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('authenticated','public.blomp_begin_ai_memory_delete(uuid,uuid,text,uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('anon','public.blomp_begin_ai_memory_delete(uuid,uuid,text,uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('authenticated','public.blomp_finalize_ai_memory_delete(uuid,uuid,uuid,text,uuid,bigint)','EXECUTE')
  and not has_function_privilege('anon','public.blomp_finalize_ai_memory_delete(uuid,uuid,uuid,text,uuid,bigint)','EXECUTE'),
  'only service_role can execute lease and deletion transition RPCs'
);

select set_config('request.jwt.claim.role','service_role',true);

select extensions.throws_ok(
  $q$select * from public.blomp_acquire_object_lease(
    'a9999999-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/invalid-owner.json',
    'a3000000-0000-4000-8000-000000000009',120
  )$q$,
  'P0001',
  'Blomp storage account ownership mismatch',
  'a lease cannot be acquired under a different owner identity'
);

select extensions.ok(
  (select acquired from public.blomp_acquire_object_lease(
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',120
  )),
  'first holder acquires the lease'
);
select extensions.is(
  (select fencing_token from public.blomp_object_leases where object_key='owner/a1000000-0000-4000-8000-000000000001/lease-test.json'),
  1::bigint,
  'first acquisition receives fencing token one'
);
select extensions.ok(
  not (select acquired from public.blomp_acquire_object_lease(
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',120
  )),
  'a competing holder cannot acquire an unexpired lease'
);
select extensions.ok(
  public.blomp_renew_object_lease(
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',1,120
  ),
  'current holder can renew its live lease'
);

update public.blomp_object_leases
set expires_at=clock_timestamp()-interval '1 second'
where object_key='owner/a1000000-0000-4000-8000-000000000001/lease-test.json';
select extensions.ok(
  not public.blomp_renew_object_lease(
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',1,120
  ),
  'expired lease cannot be renewed by its previous holder'
);

select extensions.ok(
  (select acquired from public.blomp_acquire_object_lease(
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',120
  )),
  'expired lease can be taken over'
);
select extensions.is(
  (select fencing_token from public.blomp_object_leases where object_key='owner/a1000000-0000-4000-8000-000000000001/lease-test.json'),
  2::bigint,
  'takeover increments the fencing token monotonically'
);
select extensions.ok(
  not public.blomp_renew_object_lease(
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',1,120
  )
  and not public.blomp_release_object_lease(
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',1
  ),
  'stale holder cannot renew or release a successor lease'
);
select extensions.ok(
  public.blomp_begin_ai_memory_delete(
    'a2000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001','owner-control-agent',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',2
  ),
  'current fenced holder can mark the memory as deleting'
);
select extensions.is(
  (select deletion_state from public.ai_memory_records where id='a2000000-0000-4000-8000-000000000001'),
  'DELETING',
  'deleting tombstone is durable before remote delete'
);
select extensions.is(
  (select count(*)::integer from public.ai_memory_records
   where id='a2000000-0000-4000-8000-000000000001' and deletion_state='ACTIVE'),
  0,
  'tombstoned memory is excluded from active-memory queries'
);
select extensions.ok(
  not public.blomp_finalize_ai_memory_delete(
    'a2000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000001',1
  ),
  'stale holder cannot finalize a deletion'
);
select extensions.ok(
  public.blomp_finalize_ai_memory_delete(
    'a2000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',2
  ),
  'current holder can finalize deletion after remote delete'
);
select extensions.ok(
  not exists(select 1 from public.ai_memory_records where id='a2000000-0000-4000-8000-000000000001'),
  'finalized tombstone removes the memory index row'
);
select extensions.ok(
  not public.blomp_finalize_ai_memory_delete(
    'a2000000-0000-4000-8000-000000000001',
    'a1000000-0000-4000-8000-000000000001',
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',2
  ),
  'replaying a finalized deletion cannot report success twice'
);

select extensions.ok(
  public.blomp_release_object_lease(
    (select id from public.memory_storage_accounts where owner_id='a1000000-0000-4000-8000-000000000001' and label='Lease test account'),
    'owner/a1000000-0000-4000-8000-000000000001/lease-test.json',
    'a3000000-0000-4000-8000-000000000002',2
  ),
  'current holder can release its own lease'
);

select * from extensions.finish();
rollback;

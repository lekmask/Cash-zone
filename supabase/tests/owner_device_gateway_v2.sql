-- pgTAP security and contract tests for the OWNER paired-device gateway.
-- Runs only against a disposable local Supabase database.
create extension if not exists pgtap with schema extensions;
select extensions.plan(15);

select extensions.ok(
  exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_devices' and c.relrowsecurity and c.relforcerowsecurity)
  and exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_device_commands' and c.relrowsecurity and c.relforcerowsecurity)
  and exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_device_approvals' and c.relrowsecurity and c.relforcerowsecurity)
  and exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='owner_device_command_events' and c.relrowsecurity and c.relforcerowsecurity),
  'all device gateway tables enforce RLS'
);

select extensions.ok(
  not has_table_privilege('anon','public.owner_devices','SELECT')
  and not has_table_privilege('anon','public.owner_devices','INSERT')
  and not has_table_privilege('anon','public.owner_devices','UPDATE')
  and not has_table_privilege('anon','public.owner_devices','DELETE')
  and not has_table_privilege('authenticated','public.owner_devices','SELECT')
  and not has_table_privilege('authenticated','public.owner_devices','INSERT')
  and not has_table_privilege('authenticated','public.owner_devices','UPDATE')
  and not has_table_privilege('authenticated','public.owner_devices','DELETE')
  and not has_table_privilege('anon','public.owner_device_commands','SELECT')
  and not has_table_privilege('anon','public.owner_device_commands','INSERT')
  and not has_table_privilege('anon','public.owner_device_commands','UPDATE')
  and not has_table_privilege('anon','public.owner_device_commands','DELETE')
  and not has_table_privilege('authenticated','public.owner_device_commands','SELECT')
  and not has_table_privilege('authenticated','public.owner_device_commands','INSERT')
  and not has_table_privilege('authenticated','public.owner_device_commands','UPDATE')
  and not has_table_privilege('authenticated','public.owner_device_commands','DELETE')
  and not has_table_privilege('anon','public.owner_device_approvals','SELECT')
  and not has_table_privilege('anon','public.owner_device_approvals','INSERT')
  and not has_table_privilege('anon','public.owner_device_approvals','UPDATE')
  and not has_table_privilege('anon','public.owner_device_approvals','DELETE')
  and not has_table_privilege('authenticated','public.owner_device_approvals','SELECT')
  and not has_table_privilege('authenticated','public.owner_device_approvals','INSERT')
  and not has_table_privilege('authenticated','public.owner_device_approvals','UPDATE')
  and not has_table_privilege('authenticated','public.owner_device_approvals','DELETE')
  and not has_table_privilege('anon','public.owner_device_command_events','SELECT')
  and not has_table_privilege('anon','public.owner_device_command_events','INSERT')
  and not has_table_privilege('anon','public.owner_device_command_events','UPDATE')
  and not has_table_privilege('anon','public.owner_device_command_events','DELETE')
  and not has_table_privilege('authenticated','public.owner_device_command_events','SELECT')
  and not has_table_privilege('authenticated','public.owner_device_command_events','INSERT')
  and not has_table_privilege('authenticated','public.owner_device_command_events','UPDATE')
  and not has_table_privilege('authenticated','public.owner_device_command_events','DELETE')
  ,
  'anon and authenticated have no direct read or write access to server-owned device records'
);

select extensions.ok(
  not has_table_privilege('anon','public.owner_agent_tasks','INSERT')
  and not has_table_privilege('anon','public.owner_agent_tasks','UPDATE')
  and not has_table_privilege('anon','public.owner_agent_tasks','DELETE')
  and not has_table_privilege('authenticated','public.owner_agent_tasks','INSERT')
  and not has_table_privilege('authenticated','public.owner_agent_tasks','UPDATE')
  and not has_table_privilege('authenticated','public.owner_agent_tasks','DELETE')
  and has_table_privilege('authenticated','public.owner_agent_tasks','SELECT'),
  'OWNER clients can read scoped tasks but cannot write task rows directly'
);

select extensions.ok(
  has_table_privilege('service_role','public.owner_devices','SELECT')
  and has_table_privilege('service_role','public.owner_devices','INSERT')
  and has_table_privilege('service_role','public.owner_devices','UPDATE')
  and not has_table_privilege('service_role','public.owner_devices','DELETE')
  and has_table_privilege('service_role','public.owner_device_commands','SELECT')
  and not has_table_privilege('service_role','public.owner_device_commands','INSERT')
  and not has_table_privilege('service_role','public.owner_device_commands','UPDATE')
  and not has_table_privilege('service_role','public.owner_device_approvals','SELECT')
  and not has_table_privilege('service_role','public.owner_device_approvals','INSERT'),
  'Edge gateway has minimal table access; command/approval writes stay in definer RPCs'
);

select extensions.ok(
  has_table_privilege('service_role','public.owner_device_command_events','SELECT')
  and not has_table_privilege('service_role','public.owner_device_command_events','INSERT')
  and not has_table_privilege('service_role','public.owner_device_command_events','UPDATE')
  and not has_table_privilege('service_role','public.owner_device_command_events','DELETE'),
  'event journal has no update or delete grants'
);

select extensions.ok(
  not has_table_privilege('service_role','public.owner_device_command_events','UPDATE')
  and not has_table_privilege('service_role','public.owner_device_command_events','DELETE')
  and not has_table_privilege('service_role','public.owner_device_command_events','TRUNCATE')
  and not has_table_privilege('service_role','public.owner_device_command_events','TRIGGER')
  and not has_table_privilege('service_role','public.owner_devices','DELETE')
  and not has_table_privilege('service_role','public.owner_device_commands','DELETE')
  and not has_table_privilege('service_role','public.owner_device_approvals','UPDATE')
  and not has_table_privilege('service_role','public.owner_device_approvals','DELETE'),
  'server roles cannot delete devices, commands, approvals or truncate the append-only journal'
);

select extensions.ok(
  to_regprocedure('public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)') is not null
  and has_function_privilege('service_role','public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)','EXECUTE'),
  'command submission RPC is service-role only'
);

select extensions.ok(
  to_regprocedure('public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)') is not null
  and has_function_privilege('service_role','public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)','EXECUTE')
  and not has_function_privilege('anon','public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)','EXECUTE'),
  'pilotage decision RPC is service-role only'
);

select extensions.ok(
  position('payload_hash is distinct from p_payload_hash' in lower(pg_get_functiondef(
    'public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ))) > 0
  and position('on conflict(owner_id, request_id) do nothing' in lower(pg_get_functiondef(
    'public.owner_device_submit_command(uuid,uuid,uuid,uuid,text,text)'::regprocedure
  ))) > 0,
  'idempotency returns exact replay and rejects altered payload'
);

select extensions.ok(
  position('p_approver_device_id' in lower(pg_get_functiondef(
    'public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)'::regprocedure
  ))) > 0
  and position('v_command.device_id = p_approver_device_id' in lower(pg_get_functiondef(
    'public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)'::regprocedure
  ))) > 0
  and position('approver_user_id' in lower(pg_get_functiondef(
    'public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)'::regprocedure
  ))) > 0
  and position('v_command.actor_user_id = p_approver_user_id' in lower(pg_get_functiondef(
    'public.owner_device_pilotage_decision(uuid,uuid,uuid,uuid,text)'::regprocedure
  ))) = 0,
  'pilotage approval requires the other active enrolled device'
);

select extensions.ok(
  (select position('pilotage_review' in lower(pg_get_constraintdef(oid))) > 0
   from pg_constraint
   where conrelid='public.owner_agent_tasks'::regclass
     and conname='owner_agent_tasks_status_check'),
  'task status includes a non-claimable PILOTAGE_REVIEW state'
);

select extensions.ok(
  exists (select 1 from pg_trigger
    where tgname='owner_device_command_events_immutable' and not tgisinternal)
  and not has_function_privilege('authenticated','public.owner_device_reject_event_mutation()','EXECUTE'),
  'event journal mutation trigger is installed and not client-callable'
);

select extensions.ok(
  position('owner_device_commands' in lower(pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  ))) > 0
  and position('c.status=''approved''' in lower(pg_get_functiondef(
    'public.owner_agent_claim_task(uuid,text,integer)'::regprocedure
  ))) > 0,
  'worker claim RPC selects only tasks linked to an APPROVED device command'
);

select extensions.ok(
  to_regprocedure('public.owner_device_revoke_device(uuid,uuid,uuid,uuid)') is not null
  and has_function_privilege('service_role','public.owner_device_revoke_device(uuid,uuid,uuid,uuid)','EXECUTE')
  and not has_function_privilege('authenticated','public.owner_device_revoke_device(uuid,uuid,uuid,uuid)','EXECUTE')
  and position('DEVICE_REVOKED' in pg_get_functiondef(
    'public.owner_device_revoke_device(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  and position('REQUESTING_DEVICE_REVOKED' in pg_get_functiondef(
    'public.owner_device_revoke_device(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0
  and position('COMMAND_CANCELLED' in pg_get_functiondef(
    'public.owner_device_revoke_device(uuid,uuid,uuid,uuid)'::regprocedure
  )) > 0,
  'device revocation is journalled and cancels its pending orders atomically'
);

select extensions.ok(
  exists (select 1 from pg_trigger
    where tgname='owner_device_sync_task_terminal_state' and not tgisinternal)
  and position('COMMAND_COMPLETED' in pg_get_functiondef(
    'public.owner_device_sync_task_terminal_state()'::regprocedure
  )) > 0,
  'worker terminal states update the shared command and append a journal event'
);

select * from extensions.finish();

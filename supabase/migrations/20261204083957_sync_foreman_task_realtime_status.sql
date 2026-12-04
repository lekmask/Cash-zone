alter table public.owner_agent_messages
  add column if not exists result text,
  add column if not exists error_code text,
  add column if not exists processed_at timestamptz;

grant select, insert, update on public.owner_agent_messages to service_role;

create or replace function public.sync_foreman_task_to_message()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.owner_agent_messages
  set status = case new.status
      when 'REQUESTED' then 'QUEUED'
      when 'PROCESSING' then 'PROCESSING'
      when 'COMPLETED' then 'COMPLETED'
      when 'FAILED' then 'FAILED'
      when 'CANCELLED' then 'FAILED'
      else status
    end,
    result = new.result,
    error_code = new.error_code,
    processed_at = case when new.status in ('COMPLETED','FAILED','CANCELLED')
                        then coalesce(new.completed_at, now()) else processed_at end,
    metadata = metadata || jsonb_build_object(
      'task_status', new.status,
      'attempt_count', new.attempt_count,
      'checkpoint', new.checkpoint
    ),
    updated_at = now()
  where task_id = new.id
    and owner_id = new.owner_id;
  return new;
end;
$$;

revoke all on function public.sync_foreman_task_to_message() from public, anon, authenticated;

drop trigger if exists sync_foreman_task_to_message_trigger on public.owner_agent_tasks;
create trigger sync_foreman_task_to_message_trigger
after update of status, result, error_code, attempt_count, checkpoint, completed_at
on public.owner_agent_tasks
for each row
when (old.status is distinct from new.status
   or old.result is distinct from new.result
   or old.error_code is distinct from new.error_code)
execute function public.sync_foreman_task_to_message();

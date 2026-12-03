-- Recreate the 27 assistant-to-primary relationships seeded in production.
-- Idempotent: safe to replay on a fresh local database or during recovery.
insert into public.ai_agent_assistant_links (
  owner_id,
  assistant_agent_id,
  primary_agent_id,
  updated_at
)
select
  assistant.owner_id,
  assistant.id,
  primary_agent.id,
  now()
from public.ai_agent_registry assistant
join public.ai_agent_registry primary_agent
  on primary_agent.owner_id = assistant.owner_id
 and primary_agent.agent_key = assistant.assistant_of
where assistant.assistant_of is not null
on conflict (owner_id, assistant_agent_id)
do update set
  primary_agent_id = excluded.primary_agent_id,
  updated_at = now();
